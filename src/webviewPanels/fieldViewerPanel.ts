import * as vscode from 'vscode';
import { localizeWebview, webviewLocalizationRoot } from './webviewLocalization';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { ConnectionManager } from '../services/connectionManager';
import { AnalyzedField, FieldAnalysisResult, FieldAnalyzer } from '../services/fieldAnalyzer';
import { JrxmlField, jrxmlParser } from '../services/jrxmlParser';
import {
  ParameterValidator,
  parameterValidator as defaultParameterValidator
} from '../services/parameterValidator';
import { RunnerCliError, RunnerService } from '../services/runnerService';

export class FieldViewerPanel implements vscode.Disposable {
  public static currentPanel: FieldViewerPanel | undefined;
  private static readonly viewType = 'jasper.fieldViewer';

  private readonly panel: vscode.WebviewPanel;
  private readonly disposables: vscode.Disposable[] = [];
  private readonly fieldAnalyzer: FieldAnalyzer;
  private readonly parameterValidator: ParameterValidator;
  private jrxmlPath: string;
  private isInspecting = false;

  private constructor(
    panel: vscode.WebviewPanel,
    private readonly context: vscode.ExtensionContext,
    private readonly connectionManager: ConnectionManager,
    private readonly runnerService: RunnerService,
    private readonly outputChannel: vscode.OutputChannel,
    jrxmlPath: string,
    parameterValidator: ParameterValidator = defaultParameterValidator
  ) {
    this.panel = panel;
    this.jrxmlPath = jrxmlPath;
    this.parameterValidator = parameterValidator;
    this.fieldAnalyzer = new FieldAnalyzer(
      runnerService,
      connectionManager,
      jrxmlParser,
      parameterValidator
    );

    this.panel.webview.html = this.getHtmlForWebview(this.panel.webview);

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);

    this.panel.webview.onDidReceiveMessage(
      async (message) => {
        await this.handleMessage(message);
      },
      null,
      this.disposables
    );

    const connSub = this.connectionManager.onDidChangeConnections(async () => {
      const activeProfile = await this.connectionManager.getActiveProfile();
      await this.panel.webview.postMessage({
        command: 'updateConnectionStatus',
        connectionName: activeProfile?.name ?? null
      });
    });
    this.disposables.push(connSub);
  }

  public static createOrShow(
    context: vscode.ExtensionContext,
    connectionManager: ConnectionManager,
    runnerService: RunnerService,
    outputChannel: vscode.OutputChannel,
    jrxmlPath: string,
    parameterValidator: ParameterValidator = defaultParameterValidator
  ): FieldViewerPanel {
    const normalizedPath = path.resolve(jrxmlPath);
    const title = `Fields: ${path.basename(normalizedPath)}`;

    if (FieldViewerPanel.currentPanel) {
      const existing = FieldViewerPanel.currentPanel;
      existing.jrxmlPath = normalizedPath;
      existing.panel.title = title;
      existing.panel.reveal(vscode.ViewColumn.Beside, true);
      void existing.loadStaticFields();
      return existing;
    }

    const webviewRoot = vscode.Uri.file(
      path.join(context.extensionPath, 'webviews', 'field-viewer')
    );

    const panel = vscode.window.createWebviewPanel(
      FieldViewerPanel.viewType,
      title,
      {
        viewColumn: vscode.ViewColumn.Beside,
        preserveFocus: true
      },
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [webviewRoot, webviewLocalizationRoot(context)]
      }
    );

    FieldViewerPanel.currentPanel = new FieldViewerPanel(
      panel,
      context,
      connectionManager,
      runnerService,
      outputChannel,
      normalizedPath,
      parameterValidator
    );

    return FieldViewerPanel.currentPanel;
  }

  public static handleDidSaveTextDocument(document: vscode.TextDocument): void {
    if (!FieldViewerPanel.currentPanel) {
      return;
    }
    const savedPath = path.resolve(document.uri.fsPath);
    if (savedPath.toLowerCase() === FieldViewerPanel.currentPanel.jrxmlPath.toLowerCase()) {
      FieldViewerPanel.currentPanel.parameterValidator.invalidateCache(savedPath);
      void FieldViewerPanel.currentPanel.loadStaticFields(document);
    }
  }

  public static handleConfigurationChanged(): void {
    if (!FieldViewerPanel.currentPanel) {
      return;
    }
    void FieldViewerPanel.currentPanel.loadStaticFields();
  }

  private findOpenDocument(): vscode.TextDocument | undefined {
    const targetLower = this.jrxmlPath.toLowerCase();
    return vscode.workspace.textDocuments.find(
      (doc) => path.resolve(doc.uri.fsPath).toLowerCase() === targetLower
    );
  }

  private isValidationEnabled(): boolean {
    const config = vscode.workspace.getConfiguration('jasper.validation');
    return config.get<boolean>('enabled', true);
  }

  /**
   * Adiciona metadados da coluna "Validação" fazendo cross-reference entre os
   * `<field>` do relatório e os `<parameter>` esperados.
   */
  private renderFieldsWithValidation(
    fields: JrxmlField[] | AnalyzedField[],
    params: Record<string, any> = {}
  ): AnalyzedField[] {
    const openDoc = this.findOpenDocument();
    const metadata = this.parameterValidator.getCachedMetadata(this.jrxmlPath, openDoc);
    const analyzedList: AnalyzedField[] = fields.map((f: any) => ({
      name: f.name,
      javaClass: f.javaClass || f.className || 'java.lang.String',
      jdbcType: f.jdbcType || '-',
      nullable: f.nullable || '-',
      description: f.description,
      source: f.source || 'jrxml',
      xmlDeclaredClass: f.xmlDeclaredClass || f.className || f.javaClass,
      jdbcSuggestedClass: f.jdbcSuggestedClass,
      expression: f.expression || `$F{${f.name}}`
    }));

    if (!this.isValidationEnabled()) {
      return analyzedList;
    }

    return this.fieldAnalyzer.enrichFieldsWithValidation(
      analyzedList,
      metadata.parameters,
      params
    );
  }

  public async loadStaticFields(
    document?: vscode.TextDocument,
    params: Record<string, any> = {}
  ): Promise<void> {
    try {
      const targetDoc = document ?? this.findOpenDocument();
      const result = await this.fieldAnalyzer.analyzeStatic(
        this.jrxmlPath,
        targetDoc,
        params
      );
      const validatedFields = this.renderFieldsWithValidation(result.fields, params);
      const payload: FieldAnalysisResult & { validationEnabled: boolean } = {
        ...result,
        fields: validatedFields,
        validationEnabled: this.isValidationEnabled()
      };
      await this.panel.webview.postMessage({
        command: 'renderFields',
        data: payload
      });
    } catch (error) {
      const errMessage = error instanceof Error ? error.message : String(error);
      this.log(vscode.l10n.t('Could not analyze fields from "{0}": {1}', path.basename(this.jrxmlPath), errMessage));
      await this.panel.webview.postMessage({
        command: 'showError',
        message: errMessage
      });
    }
  }

  private async inspectQueryInDatabase(): Promise<void> {
    if (this.isInspecting) {
      return;
    }
    this.isInspecting = true;

    const fileName = path.basename(this.jrxmlPath);
    await this.panel.webview.postMessage({
      command: 'setLoading',
      loading: true,
      message: vscode.l10n.t('Reading JDBC metadata from the database...')
    });

    try {
      const openDoc = this.findOpenDocument();
      if (openDoc && openDoc.isDirty) {
        await openDoc.save();
      }

      this.log(vscode.l10n.t('Inspecting JDBC metadata for the query in "{0}"...', fileName));
      const result = await this.fieldAnalyzer.analyzeDatabase(this.jrxmlPath, openDoc);
      const validatedFields = this.renderFieldsWithValidation(result.fields, {});

      this.log(
        vscode.l10n.t('JDBC inspection completed in {0}ms ({1} field(s) mapped).', result.executionTimeMs ?? 0, result.fields.length)
      );

      await this.panel.webview.postMessage({
        command: 'renderFields',
        data: {
          ...result,
          fields: validatedFields,
          validationEnabled: this.isValidationEnabled()
        }
      });
    } catch (error) {
      const errMessage =
        error instanceof Error
          ? error.message
          : vscode.l10n.t('Could not inspect query types in the database.');
      this.log(vscode.l10n.t('ERROR inspecting "{0}": {1}', fileName, errMessage));
      if (error instanceof RunnerCliError && error.stackTraceSnippet) {
        this.outputChannel.appendLine(error.stackTraceSnippet);
      }

      await this.panel.webview.postMessage({
        command: 'showError',
        message: errMessage
      });
    } finally {
      this.isInspecting = false;
      await this.panel.webview.postMessage({
        command: 'setLoading',
        loading: false
      });
    }
  }

  private async handleMessage(message: any): Promise<void> {
    if (!message || typeof message.command !== 'string') {
      return;
    }

    switch (message.command) {
      case 'ready':
      case 'refreshStatic': {
        await this.loadStaticFields();
        break;
      }

      case 'inspectDatabase': {
        await this.inspectQueryInDatabase();
        break;
      }

      case 'copyExpression': {
        const fieldName = typeof message.fieldName === 'string' ? message.fieldName.trim() : '';
        if (!fieldName) {
          return;
        }
        const expression = `$F{${fieldName}}`;
        await vscode.env.clipboard.writeText(expression);
        await this.panel.webview.postMessage({
          command: 'copiedToast',
          text: expression
        });
        void vscode.window.setStatusBarMessage(`Jasper: Copiado ${expression}`, 3000);
        break;
      }

      case 'copyFieldXml': {
        const fieldName = typeof message.fieldName === 'string' ? message.fieldName.trim() : '';
        const javaClass =
          typeof message.javaClass === 'string' && message.javaClass.trim()
            ? message.javaClass.trim()
            : 'java.lang.String';
        if (!fieldName) {
          return;
        }
        const xmlSnippet = `<field name="${fieldName}" class="${javaClass}"/>`;
        await vscode.env.clipboard.writeText(xmlSnippet);
        await this.panel.webview.postMessage({
          command: 'copiedToast',
          text: xmlSnippet
        });
        void vscode.window.setStatusBarMessage(`Jasper: Tag <field> copiada (${fieldName})`, 3000);
        break;
      }

      case 'selectConnection': {
        await vscode.commands.executeCommand('jasper.setActiveConnection');
        break;
      }

      case 'openLog': {
        this.outputChannel.show(true);
        break;
      }
    }
  }

  private getHtmlForWebview(webview: vscode.Webview): string {
    const htmlPath = path.join(
      this.context.extensionPath,
      'webviews',
      'field-viewer',
      'index.html'
    );
    const styleUri = webview.asWebviewUri(
      vscode.Uri.file(
        path.join(this.context.extensionPath, 'webviews', 'field-viewer', 'styles.css')
      )
    );
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.file(
        path.join(this.context.extensionPath, 'webviews', 'field-viewer', 'main.js')
      )
    );

    const nonce = crypto.randomBytes(16).toString('base64');
    let html = fs.readFileSync(htmlPath, 'utf8');

    html = html
      .replace(/\{\{cspSource\}\}/g, webview.cspSource)
      .replace(/\{\{nonce\}\}/g, nonce)
      .replace(/\{\{styleUri\}\}/g, styleUri.toString())
      .replace(/\{\{scriptUri\}\}/g, scriptUri.toString());

    return localizeWebview(html, webview, this.context);
  }

  private log(message: string): void {
    const timestamp = new Date().toLocaleTimeString('pt-BR');
    this.outputChannel.appendLine(`[${timestamp}] ${message}`);
  }

  public dispose(): void {
    FieldViewerPanel.currentPanel = undefined;
    this.panel.dispose();

    while (this.disposables.length) {
      const disposable = this.disposables.pop();
      if (disposable) {
        disposable.dispose();
      }
    }
  }
}
