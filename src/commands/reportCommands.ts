import * as vscode from 'vscode';
import * as path from 'path';
import { ConnectionManager } from '../services/connectionManager';
import {
  BatchFormat,
  BatchOptions,
  BatchResult,
  RunnerCliError,
  RunnerService
} from '../services/runnerService';
import { collectJrxmlFiles } from '../services/batchProcessor';
import { jrxmlParser } from '../services/jrxmlParser';
import {
  ParameterValidator,
  parameterValidator as defaultParameterValidator
} from '../services/parameterValidator';
import { ServerManager } from '../services/serverManager';
import { JasperServerClient } from '../services/jasperServerClient';
import { ServerTreeItem, ServerTreeProvider } from '../providers/serverTreeProvider';
import { DiffOptions } from '../services/reportDiffEngine';
import { PreviewPanel } from '../webviewPanels/previewPanel';
import { FieldViewerPanel } from '../webviewPanels/fieldViewerPanel';
import { DiffSessionInput, DiffViewerPanel } from '../webviewPanels/diffViewerPanel';
import { ExpressionEditorPanel } from '../webviewPanels/expressionEditorPanel';

export interface BatchCommandInvocationOptions {
  inputPaths?: string[];
  dir?: string;
  format?: BatchFormat;
  outputDir?: string;
  recursive?: boolean;
  maxConcurrent?: number;
  params?: Record<string, any>;
  writeReportFile?: boolean;
}

export function resolveTargetJrxmlPath(uriArg?: vscode.Uri): {
  filePath?: string;
  document?: vscode.TextDocument;
} {
  if (uriArg && uriArg.fsPath) {
    const openDoc = vscode.workspace.textDocuments.find(
      (doc) => doc.uri.fsPath.toLowerCase() === uriArg.fsPath.toLowerCase()
    );
    return {
      filePath: uriArg.fsPath,
      document: openDoc
    };
  }

  const activeEditor = vscode.window.activeTextEditor;
  if (activeEditor && activeEditor.document) {
    return {
      filePath: activeEditor.document.uri.fsPath,
      document: activeEditor.document
    };
  }

  return {};
}

export function resolveTargetJasperPath(uriArg?: vscode.Uri): string | undefined {
  if (uriArg && uriArg.fsPath) {
    return uriArg.fsPath;
  }

  const activeEditor = vscode.window.activeTextEditor;
  if (
    activeEditor &&
    activeEditor.document &&
    path.extname(activeEditor.document.uri.fsPath).toLowerCase() === '.jasper'
  ) {
    return activeEditor.document.uri.fsPath;
  }

  const activeTab = vscode.window.tabGroups?.activeTabGroup?.activeTab;
  const tabInput = activeTab?.input as { uri?: vscode.Uri } | undefined;
  if (tabInput?.uri?.fsPath) {
    return tabInput.uri.fsPath;
  }

  if (activeEditor && activeEditor.document) {
    return activeEditor.document.uri.fsPath;
  }

  return undefined;
}

export function registerReportCommands(
  context: vscode.ExtensionContext,
  connectionManager: ConnectionManager,
  runnerService: RunnerService,
  outputChannel: vscode.OutputChannel,
  parameterValidator: ParameterValidator = defaultParameterValidator,
  serverManager?: ServerManager,
  serverClient?: JasperServerClient,
  serverTreeProvider?: ServerTreeProvider
): vscode.Disposable[] {
  const compileCurrentReportCmd = vscode.commands.registerCommand(
    'jasper.compileCurrentReport',
    async (uriArg?: vscode.Uri) => {
      const { filePath, document } = resolveTargetJrxmlPath(uriArg);

      if (!filePath) {
        void vscode.window.showWarningMessage(
          vscode.l10n.t('No file is open. Open a .jrxml report to compile it.')
        );
        return;
      }

      if (path.extname(filePath).toLowerCase() !== '.jrxml') {
        void vscode.window.showWarningMessage(
          vscode.l10n.t('File "{0}" does not have a .jrxml extension.', path.basename(filePath))
        );
        return;
      }

      if (document && document.isDirty) {
        await document.save();
      }

      const fileName = path.basename(filePath);
      const timestamp = new Date().toLocaleTimeString('pt-BR');
      outputChannel.appendLine(vscode.l10n.t('[{0}] Compiling: {1}', timestamp, filePath));

      try {
        const metadata = document
          ? jrxmlParser.getMetadata(document)
          : jrxmlParser.parseFile(filePath);
        outputChannel.appendLine(
          vscode.l10n.t('[{0}] JRXML metadata: {1} user parameter(s), {2} field(s).', timestamp, metadata.parameters.length, metadata.fields.length)
        );
      } catch {
        // Segue para compilação pelo motor Java mesmo se o XML tiver erro sintático
      }

      try {
        const response = await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: `Jasper: Compilando "${fileName}"...`,
            cancellable: false
          },
          async () => runnerService.compileReport(filePath)
        );

        const outFile =
          response.outputFile ||
          path.join(path.dirname(filePath), `${path.basename(filePath, '.jrxml')}.jasper`);

        outputChannel.appendLine(
          vscode.l10n.t('[{0}] Compilation succeeded in {1}ms -> {2}', new Date().toLocaleTimeString('pt-BR'), response.executionTimeMs, outFile)
        );

        void vscode.window.showInformationMessage(
          vscode.l10n.t('Report compiled successfully! ({0}ms) → {1}', response.executionTimeMs, path.basename(outFile))
        );
      } catch (error) {
        const errMessage =
          error instanceof Error ? error.message : vscode.l10n.t('Could not compile the .jrxml report.');
        outputChannel.appendLine(
          vscode.l10n.t('[{0}] ERROR compiling "{1}": {2}', new Date().toLocaleTimeString('pt-BR'), fileName, errMessage)
        );
        if (error instanceof RunnerCliError && error.stackTraceSnippet) {
          outputChannel.appendLine(error.stackTraceSnippet);
        }

        const action = await vscode.window.showErrorMessage(
          vscode.l10n.t('Could not compile "{0}": {1}', fileName, errMessage),
          vscode.l10n.t('View Log')
        );
        if (action === vscode.l10n.t('View Log')) {
          outputChannel.show(true);
        }
      }
    }
  );

  const openPreviewCmd = vscode.commands.registerCommand(
    'jasper.openPreview',
    async (uriArg?: vscode.Uri) => {
      const { filePath, document } = resolveTargetJrxmlPath(uriArg);

      if (!filePath) {
        void vscode.window.showWarningMessage(
          vscode.l10n.t('No file is open. Open a .jrxml report to preview it.')
        );
        return;
      }

      if (path.extname(filePath).toLowerCase() !== '.jrxml') {
        void vscode.window.showWarningMessage(
          vscode.l10n.t('File "{0}" does not have a .jrxml extension.', path.basename(filePath))
        );
        return;
      }

      if (document && document.isDirty) {
        await document.save();
      }

      PreviewPanel.createOrShow(
        context,
        connectionManager,
        runnerService,
        outputChannel,
        filePath,
        parameterValidator
      );
    }
  );

  const openFieldViewerCmd = vscode.commands.registerCommand(
    'jasper.openFieldViewer',
    async (uriArg?: vscode.Uri) => {
      const { filePath, document } = resolveTargetJrxmlPath(uriArg);

      if (!filePath) {
        void vscode.window.showWarningMessage(
          vscode.l10n.t('No file is open. Open a .jrxml report to view its fields.')
        );
        return;
      }

      if (path.extname(filePath).toLowerCase() !== '.jrxml') {
        void vscode.window.showWarningMessage(
          vscode.l10n.t('File "{0}" does not have a .jrxml extension.', path.basename(filePath))
        );
        return;
      }

      if (document && document.isDirty) {
        await document.save();
      }

      FieldViewerPanel.createOrShow(
        context,
        connectionManager,
        runnerService,
        outputChannel,
        filePath,
        parameterValidator
      );
    }
  );

  const decompileJasperCmd = vscode.commands.registerCommand(
    'jasper.decompileJasper',
    async (uriArg?: vscode.Uri) => {
      const filePath = resolveTargetJasperPath(uriArg);

      if (!filePath) {
        void vscode.window.showWarningMessage(
          vscode.l10n.t('No .jasper file selected. Select or open a .jasper report to decompile it.')
        );
        return;
      }

      if (path.extname(filePath).toLowerCase() !== '.jasper') {
        void vscode.window.showWarningMessage(
          vscode.l10n.t('File "{0}" does not have a .jasper extension.', path.basename(filePath))
        );
        return;
      }

      const defaultJrxmlPath = filePath.replace(/\.jasper$/i, '.jrxml');
      const output = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(defaultJrxmlPath),
        filters: { JRXML: ['jrxml'] }
      });

      if (!output) {
        return;
      }

      const fileName = path.basename(filePath);
      const timestamp = new Date().toLocaleTimeString('pt-BR');
      outputChannel.appendLine(
        vscode.l10n.t('[{0}] Decompiling: {1} -> {2}', timestamp, filePath, output.fsPath)
      );

      try {
        const response = await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: `Jasper: Descompilando "${fileName}"...`,
            cancellable: false
          },
          async () => runnerService.decompileReport(filePath, output.fsPath)
        );

        const outFile = response.outputFile || output.fsPath;
        outputChannel.appendLine(
          vscode.l10n.t('[{0}] Decompilation succeeded in {1}ms -> {2}', new Date().toLocaleTimeString('pt-BR'), response.executionTimeMs, outFile)
        );

        const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(outFile));
        await vscode.window.showTextDocument(doc);

        void vscode.window.showInformationMessage(
          vscode.l10n.t('Report decompiled successfully! ({0}ms) → {1}', response.executionTimeMs, path.basename(outFile))
        );
      } catch (error) {
        const errMessage =
          error instanceof Error ? error.message : vscode.l10n.t('Could not decompile the .jasper report.');
        outputChannel.appendLine(
          vscode.l10n.t('[{0}] ERROR decompiling "{1}": {2}', new Date().toLocaleTimeString('pt-BR'), fileName, errMessage)
        );
        if (error instanceof RunnerCliError && error.stackTraceSnippet) {
          outputChannel.appendLine(error.stackTraceSnippet);
        }

        const action = await vscode.window.showErrorMessage(
          vscode.l10n.t('Could not decompile "{0}": {1}', fileName, errMessage),
          vscode.l10n.t('View Log')
        );
        if (action === vscode.l10n.t('View Log')) {
          outputChannel.show(true);
        }
      }
    }
  );

  const batchCompileCmd = vscode.commands.registerCommand(
    'jasper.batchCompile',
    async (
      uriOrOptions?: vscode.Uri | BatchCommandInvocationOptions,
      selectedUris?: vscode.Uri[],
      extraOptions?: BatchCommandInvocationOptions
    ): Promise<BatchResult | undefined> => {
      return executeBatchCommand({
        mode: 'compile',
        uriOrOptions,
        selectedUris,
        extraOptions,
        connectionManager,
        runnerService,
        outputChannel
      });
    }
  );

  const batchExportCmd = vscode.commands.registerCommand(
    'jasper.batchExport',
    async (
      uriOrOptions?: vscode.Uri | BatchCommandInvocationOptions,
      selectedUris?: vscode.Uri[],
      extraOptions?: BatchCommandInvocationOptions
    ): Promise<BatchResult | undefined> => {
      return executeBatchCommand({
        mode: 'export',
        uriOrOptions,
        selectedUris,
        extraOptions,
        connectionManager,
        runnerService,
        outputChannel
      });
    }
  );

  const compareReportsCmd = vscode.commands.registerCommand(
    'jasper.compareReports',
    async (
      firstArg?: vscode.Uri | string,
      secondArg?: vscode.Uri[] | vscode.Uri | string,
      options?: DiffOptions
    ) => {
      await executeCompareReportsCommand(
        context,
        runnerService,
        outputChannel,
        firstArg,
        secondArg,
        options
      );
    }
  );

  const compareWithServerCmd = vscode.commands.registerCommand(
    'jasper.compareWithServer',
    async (
      arg?: ServerTreeItem | vscode.Uri | string,
      secondArg?: ServerTreeItem | vscode.Uri | string,
      options?: DiffOptions
    ) => {
      await executeCompareWithServerCommand(
        context,
        runnerService,
        outputChannel,
        serverManager,
        serverClient,
        serverTreeProvider,
        arg,
        secondArg,
        options
      );
    }
  );

  const openDiffViewerCmd = vscode.commands.registerCommand(
    'jasper.openDiffViewer',
    async (
      sessionOrLeft?: DiffSessionInput | vscode.Uri | string,
      rightArg?: vscode.Uri | string,
      options?: DiffOptions
    ) => {
      if (
        sessionOrLeft &&
        typeof sessionOrLeft === 'object' &&
        'left' in sessionOrLeft &&
        'right' in sessionOrLeft
      ) {
        return DiffViewerPanel.createOrShow(
          context,
          runnerService,
          outputChannel,
          sessionOrLeft as DiffSessionInput
        );
      }

      await executeCompareReportsCommand(
        context,
        runnerService,
        outputChannel,
        sessionOrLeft as vscode.Uri | string | undefined,
        rightArg,
        options
      );
      return DiffViewerPanel.currentPanel;
    }
  );

  const openExpressionEditorCmd = vscode.commands.registerCommand(
    'jasper.openExpressionEditor',
    async (
      uriOrString?: vscode.Uri | string,
      expressionId?: string,
      lineZeroBased?: number
    ) => {
      let documentUri: vscode.Uri | undefined;
      if (isVscodeUri(uriOrString)) {
        documentUri = uriOrString;
      } else if (typeof uriOrString === 'string' && uriOrString.trim().length > 0) {
        documentUri = uriOrString.startsWith('file:')
          ? vscode.Uri.parse(uriOrString)
          : vscode.Uri.file(uriOrString);
      }

      return ExpressionEditorPanel.createOrShow(context, jrxmlParser, outputChannel, {
        documentUri,
        expressionId: typeof expressionId === 'string' ? expressionId : undefined,
        lineZeroBased: typeof lineZeroBased === 'number' ? lineZeroBased : undefined
      });
    }
  );

  return [
    compileCurrentReportCmd,
    decompileJasperCmd,
    openPreviewCmd,
    openFieldViewerCmd,
    batchCompileCmd,
    batchExportCmd,
    compareReportsCmd,
    compareWithServerCmd,
    openDiffViewerCmd,
    openExpressionEditorCmd
  ];
}

function isVscodeUri(value: unknown): value is vscode.Uri {
  return Boolean(value && typeof value === 'object' && 'fsPath' in (value as Record<string, unknown>));
}

async function promptInputSourcePaths(): Promise<{
  inputPaths: string[];
  recursive: boolean;
} | undefined> {
  const workspaceFolders = vscode.workspace.workspaceFolders || [];
  const activeEditor = vscode.window.activeTextEditor;
  const activeJrxmlPath =
    activeEditor &&
    activeEditor.document &&
    path.extname(activeEditor.document.uri.fsPath).toLowerCase() === '.jrxml'
      ? activeEditor.document.uri.fsPath
      : undefined;

  interface SourcePickItem extends vscode.QuickPickItem {
    id: 'workspace' | 'folder' | 'files' | 'active';
  }

  const items: SourcePickItem[] = [];
  if (workspaceFolders.length > 0) {
    items.push({
      id: 'workspace',
      label: vscode.l10n.t('$(folder-library) Workspace Folder (Recursive)'),
      description: workspaceFolders.map((f) => f.name).join(', '),
      detail: vscode.l10n.t('Process all .jrxml files in the workspace recursively')
    });
  }
  items.push(
    {
      id: 'folder',
      label: vscode.l10n.t('$(folder-opened) Select Folder...'),
      description: vscode.l10n.t('Choose a directory on this computer'),
      detail: vscode.l10n.t('Process all .jrxml files in the selected folder')
    },
    {
      id: 'files',
      label: '$(files) Selecionar Arquivos .jrxml...',
      description: vscode.l10n.t('Select Multiple Files'),
      detail: vscode.l10n.t('Choose specific .jrxml reports')
    }
  );
  if (activeJrxmlPath) {
    items.push({
      id: 'active',
      label: vscode.l10n.t('$(file-code) Active Editor File ({0})', path.basename(activeJrxmlPath)),
      description: activeJrxmlPath,
      detail: vscode.l10n.t('Process only the currently open .jrxml report')
    });
  }

  const picked = await vscode.window.showQuickPick(items, {
    title: vscode.l10n.t('Jasper: Report Source (.jrxml)'),
    placeHolder: vscode.l10n.t('Choose a folder or .jrxml files for batch processing')
  });

  if (!picked) {
    return undefined;
  }

  if (picked.id === 'active' && activeJrxmlPath) {
    return { inputPaths: [activeJrxmlPath], recursive: false };
  }

  if (picked.id === 'workspace') {
    if (workspaceFolders.length === 1) {
      return { inputPaths: [workspaceFolders[0].uri.fsPath], recursive: true };
    }
    const chosenFolder = await vscode.window.showWorkspaceFolderPick({
      placeHolder: vscode.l10n.t('Select a workspace folder for batch processing')
    });
    if (!chosenFolder) {
      return undefined;
    }
    return { inputPaths: [chosenFolder.uri.fsPath], recursive: true };
  }

  if (picked.id === 'folder') {
    const folderUris = await vscode.window.showOpenDialog({
      canSelectFiles: false,
      canSelectFolders: true,
      canSelectMany: false,
      openLabel: vscode.l10n.t('Select Folder Containing .jrxml Files')
    });
    if (!folderUris || folderUris.length === 0) {
      return undefined;
    }

    const recursivePick = await vscode.window.showQuickPick(
      [
        {
          label: vscode.l10n.t('$(check) Yes — Include subfolders recursively (Default)'),
          value: true
        },
        {
          label: vscode.l10n.t('$(dash) No — Only files at the root of the selected folder'),
          value: false
        }
      ],
      {
        title: 'Jasper: Processamento Recursivo (--recursive)',
        placeHolder: 'Deseja processar subpastas recursivamente?'
      }
    );
    if (!recursivePick) {
      return undefined;
    }

    return {
      inputPaths: [folderUris[0].fsPath],
      recursive: recursivePick.value
    };
  }

  const fileUris = await vscode.window.showOpenDialog({
    canSelectFiles: true,
    canSelectFolders: false,
    canSelectMany: true,
    openLabel: vscode.l10n.t('Select .jrxml Reports'),
    filters: { 'JasperReports JRXML': ['jrxml'] }
  });
  if (!fileUris || fileUris.length === 0) {
    return undefined;
  }

  return {
    inputPaths: fileUris.map((u) => u.fsPath),
    recursive: false
  };
}

async function promptBatchExportOptions(
  askFormat: boolean
): Promise<{
  format: BatchFormat;
  outputDir?: string;
  maxConcurrent: number;
  writeReportFile: boolean;
} | undefined> {
  let format: BatchFormat = 'jasper';

  if (askFormat) {
    const formatPick = await vscode.window.showQuickPick(
      [
        {
          label: '$(file-pdf) PDF (.pdf)',
          description: vscode.l10n.t('Default (--format pdf)'),
          detail: vscode.l10n.t('Compile, fill using the active connection, and export to PDF'),
          format: 'pdf' as BatchFormat
        },
        {
          label: '$(package) Jasper Compilado (.jasper)',
          description: '--format jasper',
          detail: vscode.l10n.t('Compile .jrxml reports into .jasper files'),
          format: 'jasper' as BatchFormat
        },
        {
          label: '$(file-binary) JasperPrint (.jrprint)',
          description: '--format jrprint',
          detail: 'Compila e preenche gerando arquivos serializados .jrprint',
          format: 'jrprint' as BatchFormat
        }
      ],
      {
        title: vscode.l10n.t('Jasper Batch Export: Output Format (--format)'),
        placeHolder: vscode.l10n.t('Select the batch export format')
      }
    );

    if (!formatPick) {
      return undefined;
    }
    format = formatPick.format;
  }

  const outputDirPick = await vscode.window.showQuickPick(
    [
      {
        id: 'same' as const,
        label: vscode.l10n.t('$(folder) Same folder as each source file (Default)'),
        description: vscode.l10n.t('Save the generated file next to the original .jrxml'),
        writeReportFile: false
      },
      {
        id: 'custom' as const,
        label: vscode.l10n.t('$(folder-opened) Choose output directory (--output-dir)...'),
        description: vscode.l10n.t('Put all generated files in a specific folder'),
        writeReportFile: false
      },
      {
        id: 'custom_with_report' as const,
        label: vscode.l10n.t('$(json) Choose output directory and save batch-report-<timestamp>.json...'),
        description: vscode.l10n.t('Save generated files and the detailed JSON report in the selected folder'),
        writeReportFile: true
      }
    ],
    {
      title: vscode.l10n.t('Jasper Batch: Output Directory (--output-dir)'),
      placeHolder: vscode.l10n.t('Where would you like to save the generated files?')
    }
  );

  if (!outputDirPick) {
    return undefined;
  }

  let outputDir: string | undefined;
  if (outputDirPick.id === 'custom' || outputDirPick.id === 'custom_with_report') {
    const chosenDir = await vscode.window.showOpenDialog({
      canSelectFiles: false,
      canSelectFolders: true,
      canSelectMany: false,
      openLabel: vscode.l10n.t('Select Output Directory')
    });
    if (!chosenDir || chosenDir.length === 0) {
      return undefined;
    }
    outputDir = chosenDir[0].fsPath;
  }

  const concurrencyPick = await vscode.window.showQuickPick(
    [
      {
        label: vscode.l10n.t('$(pulse) 3 concurrent processes (Default)'),
        description: '--max-concurrent 3',
        value: 3
      },
      {
        label: vscode.l10n.t('$(debug-step-over) 1 process at a time (Sequential)'),
        description: '--max-concurrent 1',
        value: 1
      },
      {
        label: vscode.l10n.t('$(pulse) 2 concurrent processes'),
        description: '--max-concurrent 2',
        value: 2
      },
      {
        label: vscode.l10n.t('$(rocket) 5 concurrent processes'),
        description: '--max-concurrent 5',
        value: 5
      },
      {
        label: '$(settings-gear) Definir paralelismo personalizado...',
        description: vscode.l10n.t('Enter the number of concurrent processes'),
        value: -1
      }
    ],
    {
      title: 'Jasper Batch: Paralelismo (--max-concurrent)',
      placeHolder: vscode.l10n.t('Select the maximum number of concurrent Java processes')
    }
  );

  if (!concurrencyPick) {
    return undefined;
  }

  let maxConcurrent = concurrencyPick.value;
  if (maxConcurrent === -1) {
    const customInput = await vscode.window.showInputBox({
      title: vscode.l10n.t('Jasper Batch: Maximum Concurrency (--max-concurrent)'),
      prompt: vscode.l10n.t('Enter the maximum number of concurrent processes (1 to 16)'),
      value: '3',
      validateInput: (val) => {
        const num = Number(val);
        if (!Number.isInteger(num) || num < 1 || num > 16) {
          return vscode.l10n.t('Enter an integer between 1 and 16.');
        }
        return undefined;
      }
    });
    if (!customInput) {
      return undefined;
    }
    maxConcurrent = parseInt(customInput, 10);
  }

  return {
    format,
    outputDir,
    maxConcurrent,
    writeReportFile: outputDirPick.writeReportFile
  };
}

async function executeBatchCommand(params: {
  mode: 'compile' | 'export';
  uriOrOptions?: vscode.Uri | BatchCommandInvocationOptions;
  selectedUris?: vscode.Uri[];
  extraOptions?: BatchCommandInvocationOptions;
  connectionManager: ConnectionManager;
  runnerService: RunnerService;
  outputChannel: vscode.OutputChannel;
}): Promise<BatchResult | undefined> {
  const { mode, uriOrOptions, selectedUris, extraOptions, connectionManager, runnerService, outputChannel } =
    params;

  const isProgrammaticOptions = Boolean(
    uriOrOptions && !isVscodeUri(uriOrOptions) && typeof uriOrOptions === 'object'
  );
  const directOptions: BatchCommandInvocationOptions | undefined = isProgrammaticOptions
    ? (uriOrOptions as BatchCommandInvocationOptions)
    : extraOptions;

  let inputPaths: string[] = [];
  let recursive = directOptions?.recursive ?? true;

  if (directOptions?.inputPaths && directOptions.inputPaths.length > 0) {
    inputPaths = directOptions.inputPaths;
  } else if (directOptions?.dir) {
    inputPaths = [directOptions.dir];
  } else if (selectedUris && Array.isArray(selectedUris) && selectedUris.length > 0) {
    inputPaths = selectedUris.filter(isVscodeUri).map((u) => u.fsPath);
  } else if (isVscodeUri(uriOrOptions) && uriOrOptions.fsPath) {
    inputPaths = [uriOrOptions.fsPath];
  } else {
    const pickedSource = await promptInputSourcePaths();
    if (!pickedSource) {
      return undefined;
    }
    inputPaths = pickedSource.inputPaths;
    recursive = pickedSource.recursive;
  }

  let format: BatchFormat = mode === 'compile' ? 'jasper' : directOptions?.format || 'pdf';
  let outputDir: string | undefined = directOptions?.outputDir;
  let maxConcurrent: number = directOptions?.maxConcurrent ?? 3;
  let writeReportFile: boolean = directOptions?.writeReportFile ?? false;

  // Quando batchExport é invocado interativamente (sem opções diretas de formato), solicita opções ao usuário
  if (mode === 'export' && !directOptions?.format && !isProgrammaticOptions) {
    const chosenExportOpts = await promptBatchExportOptions(true);
    if (!chosenExportOpts) {
      return undefined;
    }
    format = chosenExportOpts.format;
    outputDir = chosenExportOpts.outputDir;
    maxConcurrent = chosenExportOpts.maxConcurrent;
    writeReportFile = chosenExportOpts.writeReportFile;
  }

  const files = collectJrxmlFiles(inputPaths, recursive);
  if (files.length === 0) {
    void vscode.window.showWarningMessage(
      vscode.l10n.t('No .jrxml files found in the selection or directory.')
    );
    return undefined;
  }

  // Salva documentos .jrxml abertos e modificados antes de compilar/exportar
  const fileSetLower = new Set(files.map((f) => f.toLowerCase()));
  for (const openDoc of vscode.workspace.textDocuments) {
    if (openDoc.isDirty && fileSetLower.has(openDoc.uri.fsPath.toLowerCase())) {
      await openDoc.save();
    }
  }

  const activeProfile =
    format !== 'jasper' ? await connectionManager.getActiveProfile() : undefined;
  const password = activeProfile
    ? await connectionManager.getPassword(activeProfile.id)
    : undefined;

  const operationLabel = mode === 'compile' ? 'Batch Compile' : 'Batch Export';
  const startTimestamp = new Date().toLocaleTimeString('pt-BR');

  outputChannel.appendLine(
    '================================================================================'
  );
  outputChannel.appendLine(
    vscode.l10n.t('[{0}] Starting {1} | Files: {2} | Format: {3} | Concurrency: {4} | Recursive: {5}{6}{7}', startTimestamp, operationLabel, files.length, format, maxConcurrent, recursive ? 'sim' : vscode.l10n.t('no'), outputDir ? ` | Output Dir: ${outputDir}` : '', activeProfile ? vscode.l10n.t(' | Connection: {0}', activeProfile.name) : '')
  );

  let wasCancelled = false;

  const result = await vscode.window.withProgress<BatchResult>(
    {
      location: vscode.ProgressLocation.Notification,
      title:
        mode === 'compile'
          ? vscode.l10n.t('Jasper: Batch Compiling')
          : vscode.l10n.t('Jasper: Batch Exporting ({0})', format.toUpperCase()),
      cancellable: true
    },
    async (progress, token) => {
      token.onCancellationRequested(() => {
        wasCancelled = true;
        outputChannel.appendLine(
          vscode.l10n.t('[{0}] Cancellation requested. Waiting for running processes to finish...', new Date().toLocaleTimeString('pt-BR'))
        );
      });

      progress.report({
        message: `(0/${files.length}) Preparando lote...`,
        increment: 0
      });

      const incrementStep = 100 / files.length;

      const batchOptions: BatchOptions = {
        inputPaths: files,
        format,
        outputDir,
        recursive,
        maxConcurrent,
        dbProfile: activeProfile,
        password,
        params: directOptions?.params,
        writeReportFile,
        cancellationToken: token,
        onItemStart: (currentIndex, total, currentFile) => {
          progress.report({
            message: `(${currentIndex}/${total}) ${path.basename(currentFile)}`
          });
        },
        onProgress: (completed, total, currentFile, itemResult) => {
          const fileName = path.basename(currentFile);
          progress.report({
            message: `(${completed}/${total}) ${fileName}`,
            increment: incrementStep
          });

          const ts = new Date().toLocaleTimeString('pt-BR');
          if (itemResult.success) {
            outputChannel.appendLine(
              vscode.l10n.t('[{0}] [SUCCESS] ({1}/{2}) {3} -> {4} ({5}ms)', ts, completed, total, fileName, itemResult.outputPath ? path.basename(itemResult.outputPath) : '', itemResult.executionTimeMs)
            );
          } else {
            outputChannel.appendLine(
              vscode.l10n.t('[{0}] [FAILURE] ({1}/{2}) {3} ({4}ms) -> {5}', ts, completed, total, fileName, itemResult.executionTimeMs, String(itemResult.error))
            );
          }
        }
      };

      return mode === 'compile'
        ? runnerService.batchCompile(batchOptions)
        : runnerService.batchExport(batchOptions);
    }
  );

  const endTimestamp = new Date().toLocaleTimeString('pt-BR');
  const durationSec = (result.totalTimeMs / 1000).toFixed(1);

  outputChannel.appendLine(
    `[${endTimestamp}] ${operationLabel} ${
      wasCancelled ? vscode.l10n.t('cancelled') : vscode.l10n.t('completed')
    } -> Sucessos: ${result.succeeded}, Falhas: ${result.failed}${
      result.cancelled ? `, Cancelados: ${result.cancelled}` : ''
    }, Tempo: ${result.totalTimeMs}ms (${durationSec}s)`
  );
  if (result.reportFilePath) {
    outputChannel.appendLine(
      vscode.l10n.t('[{0}] JSON report saved to: {1}', endTimestamp, result.reportFilePath)
    );
  }
  outputChannel.appendLine(
    '================================================================================'
  );

  const toastMessage = vscode.l10n.t('{0} {1}: {2} {3}, {4} {5} in {6}s (Succeeded: {7}, Failed: {8}, Time: {9}ms)', operationLabel, wasCancelled ? vscode.l10n.t('cancelled') : vscode.l10n.t('completed'), result.succeeded, result.succeeded === 1 ? vscode.l10n.t('succeeded') : vscode.l10n.t('successes'), result.failed, result.failed === 1 ? vscode.l10n.t('failed') : vscode.l10n.t('failures'), durationSec, result.succeeded, result.failed, result.totalTimeMs);

  if (result.failed > 0 || wasCancelled) {
    void vscode.window.showWarningMessage(toastMessage, vscode.l10n.t('View Log')).then((action) => {
      if (action === vscode.l10n.t('View Log')) {
        outputChannel.show(true);
      }
    });
  } else {
    void vscode.window.showInformationMessage(toastMessage, vscode.l10n.t('View Log')).then((action) => {
      if (action === vscode.l10n.t('View Log')) {
        outputChannel.show(true);
      }
    });
  }

  return result;
}

function isReportFileExtension(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return ext === '.jrxml' || ext === '.jasper';
}

function getActiveReportFilePath(): string | undefined {
  const activeEditor = vscode.window.activeTextEditor;
  if (
    activeEditor &&
    activeEditor.document &&
    isReportFileExtension(activeEditor.document.uri.fsPath)
  ) {
    return activeEditor.document.uri.fsPath;
  }

  const activeTab = vscode.window.tabGroups?.activeTabGroup?.activeTab;
  const tabInput = activeTab?.input as { uri?: vscode.Uri } | undefined;
  if (tabInput?.uri?.fsPath && isReportFileExtension(tabInput.uri.fsPath)) {
    return tabInput.uri.fsPath;
  }

  return undefined;
}

async function promptForLocalReportFile(
  title: string,
  excludePath?: string
): Promise<string | undefined> {
  const foundFiles = await vscode.workspace.findFiles('**/*.{jrxml,jasper}');
  const excludeLower = excludePath ? path.resolve(excludePath).toLowerCase() : undefined;

  interface ReportQuickPickItem extends vscode.QuickPickItem {
    filePath?: string;
    browseDisk?: boolean;
  }

  const items: ReportQuickPickItem[] = foundFiles
    .map((uri) => uri.fsPath)
    .filter((fsPath) => !excludeLower || path.resolve(fsPath).toLowerCase() !== excludeLower)
    .sort((a, b) => path.basename(a).localeCompare(path.basename(b), 'pt-BR'))
    .map((fsPath) => ({
      label: `$(file-code) ${path.basename(fsPath)}`,
      description: vscode.workspace.asRelativePath(fsPath),
      filePath: fsPath
    }));

  items.push({
    label: vscode.l10n.t('$(folder-opened) Select another file (.jrxml / .jasper)...'),
    description: vscode.l10n.t('Open the system file picker'),
    alwaysShow: true,
    browseDisk: true
  });

  const picked = await vscode.window.showQuickPick(items, {
    title,
    placeHolder: vscode.l10n.t('Select a .jrxml or .jasper report'),
    matchOnDescription: true
  });

  if (!picked) {
    return undefined;
  }

  if (picked.browseDisk) {
    const dialogUris = await vscode.window.showOpenDialog({
      canSelectFiles: true,
      canSelectFolders: false,
      canSelectMany: false,
      openLabel: vscode.l10n.t('Select Report'),
      filters: {
        'Relatórios JasperReports (.jrxml, .jasper)': ['jrxml', 'jasper']
      }
    });
    return dialogUris?.[0]?.fsPath;
  }

  return picked.filePath;
}

async function executeCompareReportsCommand(
  context: vscode.ExtensionContext,
  runnerService: RunnerService,
  outputChannel: vscode.OutputChannel,
  firstArg?: vscode.Uri | string,
  secondArg?: vscode.Uri[] | vscode.Uri | string,
  options?: DiffOptions
): Promise<void> {
  let fileA: string | undefined;
  let fileB: string | undefined;

  // Caso 1: Multi-select no Explorer (secondArg é vscode.Uri[] com >= 2 itens)
  if (Array.isArray(secondArg) && secondArg.length >= 2) {
    const validUris = secondArg.filter(
      (u) => isVscodeUri(u) && isReportFileExtension(u.fsPath)
    );
    if (validUris.length >= 2) {
      fileA = validUris[0].fsPath;
      fileB = validUris[1].fsPath;
    }
  }

  // Caso 2: Chamada programática com dois caminhos/URIs explícitos
  if (!fileA || !fileB) {
    if (typeof firstArg === 'string' && typeof secondArg === 'string') {
      fileA = firstArg;
      fileB = secondArg;
    } else if (isVscodeUri(firstArg) && isVscodeUri(secondArg)) {
      fileA = firstArg.fsPath;
      fileB = secondArg.fsPath;
    }
  }

  // Caso 3: Um arquivo passado no Explorer + Arquivo ativo diferente no Editor
  if (!fileA || !fileB) {
    const clickedPath =
      typeof firstArg === 'string'
        ? firstArg
        : isVscodeUri(firstArg)
        ? firstArg.fsPath
        : undefined;
    const activePath = getActiveReportFilePath();

    if (
      clickedPath &&
      activePath &&
      path.resolve(clickedPath).toLowerCase() !== path.resolve(activePath).toLowerCase()
    ) {
      fileA = activePath;
      fileB = clickedPath;
    } else {
      fileA = clickedPath || activePath;
    }
  }

  if (!fileA) {
    fileA = await promptForLocalReportFile(vscode.l10n.t('Jasper Diff: Select Report A (Source)'));
    if (!fileA) {
      return;
    }
  }

  if (!fileB) {
    fileB = await promptForLocalReportFile(
      vscode.l10n.t('Jasper Diff: Compare "{0}" with...', path.basename(fileA)),
      fileA
    );
    if (!fileB) {
      return;
    }
  }

  // Salva documentos caso estejam abertos e modificados
  for (const openDoc of vscode.workspace.textDocuments) {
    const docPath = path.resolve(openDoc.uri.fsPath).toLowerCase();
    if (
      openDoc.isDirty &&
      (docPath === path.resolve(fileA).toLowerCase() ||
        docPath === path.resolve(fileB).toLowerCase())
    ) {
      await openDoc.save();
    }
  }

  DiffViewerPanel.createOrShow(context, runnerService, outputChannel, {
    left: {
      filePath: fileA,
      label: path.basename(fileA),
      subtitle: fileA,
      origin: 'local'
    },
    right: {
      filePath: fileB,
      label: path.basename(fileB),
      subtitle: fileB,
      origin: 'local'
    },
    options
  });
}

async function executeCompareWithServerCommand(
  context: vscode.ExtensionContext,
  runnerService: RunnerService,
  outputChannel: vscode.OutputChannel,
  serverManager?: ServerManager,
  serverClient?: JasperServerClient,
  serverTreeProvider?: ServerTreeProvider,
  arg?: ServerTreeItem | vscode.Uri | string,
  secondArg?: ServerTreeItem | vscode.Uri | string,
  options?: DiffOptions
): Promise<void> {
  if (!serverManager || !serverClient) {
    void vscode.window.showErrorMessage(
      vscode.l10n.t('JasperServer is unavailable for comparison.')
    );
    return;
  }

  let serverItem: ServerTreeItem | undefined;
  let localFilePath: string | undefined;

  if (arg instanceof ServerTreeItem) {
    serverItem = arg;
  } else if (secondArg instanceof ServerTreeItem) {
    serverItem = secondArg;
  }

  if (typeof arg === 'string') {
    localFilePath = arg;
  } else if (isVscodeUri(arg)) {
    localFilePath = arg.fsPath;
  } else if (typeof secondArg === 'string') {
    localFilePath = secondArg;
  } else if (isVscodeUri(secondArg)) {
    localFilePath = secondArg.fsPath;
  }

  if (!localFilePath) {
    localFilePath = getActiveReportFilePath();
  }

  if (!localFilePath) {
    localFilePath = await promptForLocalReportFile(
      vscode.l10n.t('Jasper Diff: Select a local report to compare with JasperServer')
    );
    if (!localFilePath) {
      return;
    }
  }

  let profile = serverItem?.profile;
  let resourceUri = serverItem?.resource?.uri;
  let resourceName = serverItem?.resource?.name;

  // Verifica se o arquivo local já possui origem mapeada no JasperServer
  if (!resourceUri) {
    const mappedOrigin = serverManager.getDownloadedOrigin(localFilePath);
    if (mappedOrigin) {
      const originProfile = serverManager.getProfileById(mappedOrigin.serverId);
      if (originProfile) {
        const useOriginPick = await vscode.window.showQuickPick(
          [
            {
              id: 'mapped' as const,
              label: `$(cloud) ${mappedOrigin.resourceName} (${originProfile.name})`,
              description: mappedOrigin.resourceUri,
              detail: vscode.l10n.t('Original resource linked to this local file')
            },
            {
              id: 'choose' as const,
              label: vscode.l10n.t('$(search) Choose another resource on JasperServer...'),
              description: vscode.l10n.t('Select another report in the repository')
            }
          ],
          {
            title: vscode.l10n.t('Compare with JasperServer'),
            placeHolder: vscode.l10n.t('Select the server resource to compare')
          }
        );

        if (!useOriginPick) {
          return;
        }

        if (useOriginPick.id === 'mapped') {
          profile = originProfile;
          resourceUri = mappedOrigin.resourceUri;
          resourceName = mappedOrigin.resourceName;
        }
      }
    }
  }

  if (!profile) {
    profile = await serverManager.getActiveProfile();
    if (!profile) {
      const profiles = serverManager.getProfiles();
      if (profiles.length === 0) {
        void vscode.window.showWarningMessage(
          vscode.l10n.t('No JasperServer is configured. Add a server first.')
        );
        return;
      }
      const pickedProfile = await vscode.window.showQuickPick(
        profiles.map((p) => ({
          label: `$(server) ${p.name}`,
          description: p.baseUrl,
          profile: p
        })),
        {
          title: vscode.l10n.t('Select JasperServer'),
          placeHolder: vscode.l10n.t('Select the server to search for the report')
        }
      );
      if (!pickedProfile) {
        return;
      }
      profile = pickedProfile.profile;
    }
  }

  if (!resourceUri) {
    const cachedResources =
      serverTreeProvider
        ?.getAllResourcesFlat(profile.id)
        .filter(
          (r) =>
            r.resourceType === 'reportUnit' ||
            r.resourceType === 'jrxml' ||
            r.resourceType === 'jasper'
        ) ?? [];

    interface ServerResourcePickItem extends vscode.QuickPickItem {
      uri?: string;
      name?: string;
      manualInput?: boolean;
    }

    const pickItems: ServerResourcePickItem[] = cachedResources.map((res) => ({
      label: `$(file-code) ${res.name}`,
      description: res.uri,
      uri: res.uri,
      name: res.name
    }));

    pickItems.push({
      label: vscode.l10n.t('$(edit) Enter the report URI manually...'),
      description: `Ex: /reports/${path.basename(localFilePath)}`,
      alwaysShow: true,
      manualInput: true
    });

    const chosenResource = await vscode.window.showQuickPick(pickItems, {
      title: vscode.l10n.t('Compare with JasperServer ({0})', profile.name),
      placeHolder: vscode.l10n.t('Select a server report or enter its URI'),
      matchOnDescription: true
    });

    if (!chosenResource) {
      return;
    }

    if (chosenResource.manualInput) {
      const manualUri = await vscode.window.showInputBox({
        title: vscode.l10n.t('JasperServer Report URI ({0})', profile.name),
        prompt: vscode.l10n.t('Enter the full report URI on JasperServer'),
        value: `/reports/${path.basename(localFilePath)}`,
        placeHolder: 'Ex: /reports/hospitalar/Atendimento.jrxml'
      });
      if (!manualUri || !manualUri.trim()) {
        return;
      }
      resourceUri = manualUri.trim().startsWith('/')
        ? manualUri.trim()
        : `/${manualUri.trim()}`;
      resourceName = path.posix.basename(resourceUri);
    } else {
      resourceUri = chosenResource.uri;
      resourceName = chosenResource.name;
    }
  }

  if (!resourceUri || !profile) {
    return;
  }

  const targetProfile = profile;
  const targetUri = resourceUri;
  const targetName = resourceName || path.posix.basename(targetUri);

  try {
    const serverXmlContent = await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: vscode.l10n.t('JasperServer: Downloading "{0}" from {1} for comparison...', targetName, targetProfile.name),
        cancellable: false
      },
      async () => {
        const password = await serverManager.getPassword(targetProfile.id);
        return serverClient.downloadResource(targetUri, targetProfile, password);
      }
    );

    DiffViewerPanel.createOrShow(context, runnerService, outputChannel, {
      left: {
        filePath: localFilePath,
        label: `${path.basename(localFilePath)} (Local)`,
        subtitle: localFilePath,
        origin: 'local'
      },
      right: {
        content: serverXmlContent,
        label: `${targetName} (${targetProfile.name})`,
        subtitle: `${targetProfile.name}:${targetUri}`,
        origin: 'server'
      },
      options
    });
  } catch (error) {
    const errMessage =
      error instanceof Error
        ? error.message
        : vscode.l10n.t('Could not retrieve the JasperServer report for comparison.');
    outputChannel.appendLine(
      vscode.l10n.t('[{0}] [ReportDiff] ERROR downloading "{1}": {2}', new Date().toLocaleTimeString('pt-BR'), targetUri, errMessage)
    );
    void vscode.window.showErrorMessage(
      vscode.l10n.t('Could not compare with server "{0}": {1}', targetProfile.name, errMessage)
    );
  }
}
