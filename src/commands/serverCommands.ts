import * as vscode from 'vscode';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  JasperServerProfile,
  formatServerSummary,
  normalizeBaseUrl
} from '../models/jasperserver';
import { ServerManager } from '../services/serverManager';
import { JasperServerClient } from '../services/jasperServerClient';
import { RunnerCliError, RunnerService } from '../services/runnerService';
import {
  BreadcrumbSegment,
  ServerTreeItem,
  ServerTreeProvider
} from '../providers/serverTreeProvider';
import { ServerSearchController } from '../controllers/serverSearchController';
import { ServerClipboardController } from '../controllers/serverClipboardController';
import {
  ServerFormPanel,
  ServerTestResult,
  WebviewServerPayload
} from '../webviewPanels/serverFormPanel';
import {
  JasperServerSchedulerService,
  ReportJob,
  formatTriggerLabel
} from '../services/jasperServerScheduler';
import {
  SchedulerTreeItem,
  SchedulerTreeProvider
} from '../providers/schedulerTreeProvider';
import { SchedulerJobEditorPanel } from '../webviewPanels/schedulerJobEditorPanel';
import { SchedulerHistoryPanel } from '../webviewPanels/schedulerHistoryPanel';
import { resolveTargetJrxmlPath } from './reportCommands';

interface ServerQuickPickItem extends vscode.QuickPickItem {
  profile?: JasperServerProfile;
  action?: 'add';
}

function resolveServerProfileArgument(
  serverManager: ServerManager,
  arg?: ServerTreeItem | JasperServerProfile | string
): JasperServerProfile | undefined {
  if (!arg) {
    return undefined;
  }
  if (typeof arg === 'string') {
    return serverManager.getProfileById(arg);
  }
  if (arg instanceof ServerTreeItem) {
    return arg.profile;
  }
  if (typeof arg === 'object' && 'id' in arg && 'baseUrl' in arg) {
    return arg;
  }
  return undefined;
}

async function promptForServerProfile(
  serverManager: ServerManager,
  placeHolder: string,
  includeAddOption = false
): Promise<JasperServerProfile | 'add' | undefined> {
  const profiles = serverManager.getProfiles();
  const activeId = serverManager.getActiveProfileId();

  if (profiles.length === 0 && !includeAddOption) {
    const action = await vscode.window.showInformationMessage(
      vscode.l10n.t('No JasperServer has been configured.'),
      vscode.l10n.t('Add Server')
    );
    if (action === vscode.l10n.t('Add Server')) {
      await vscode.commands.executeCommand('jasper.addServer');
    }
    return undefined;
  }

  const items: ServerQuickPickItem[] = profiles.map((profile) => {
    const isActive = profile.id === activeId;
    return {
      label: `${isActive ? '$(check) ' : '$(server) '}${profile.name}`,
      description: formatServerSummary(profile),
      detail: isActive ? vscode.l10n.t('Active Server') : undefined,
      profile
    };
  });

  if (includeAddOption) {
    items.push({
      label: vscode.l10n.t('$(add) Add New JasperServer...'),
      description: vscode.l10n.t('Create a JasperServer profile'),
      alwaysShow: true,
      action: 'add'
    });
  }

  const selected = await vscode.window.showQuickPick(items, {
    placeHolder,
    matchOnDescription: true
  });

  if (!selected) {
    return undefined;
  }
  if (selected.action === 'add') {
    return 'add';
  }
  return selected.profile;
}

function sanitizeFileSegment(segment: string): string {
  return segment.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').trim() || 'item';
}

function buildLocalDownloadPath(
  profile: JasperServerProfile,
  resourceUri: string,
  resourceName: string
): string {
  const baseName = resourceName.toLowerCase().endsWith('.jrxml')
    ? resourceName
    : path.posix.basename(resourceUri).toLowerCase().endsWith('.jrxml')
    ? path.posix.basename(resourceUri)
    : `${ sanitizeFileSegment(resourceName) }.jrxml`;

  const cleanUri = resourceUri.startsWith('/') ? resourceUri.slice(1) : resourceUri;
  const folderSegments = cleanUri
    .split('/')
    .slice(0, -1)
    .filter(Boolean)
    .map(sanitizeFileSegment);

  const safeServerFolder = sanitizeFileSegment(profile.name || profile.id);
  const workspaceFolder = vscode.workspace.workspaceFolders?.[0];

  const baseDir = workspaceFolder
    ? path.join(workspaceFolder.uri.fsPath, '.jasperserver', safeServerFolder)
    : path.join(os.tmpdir(), 'jasper-reports-tools', 'jasperserver', safeServerFolder);

  return path.join(baseDir, ...folderSegments, sanitizeFileSegment(baseName));
}

export async function executeServerConnectionTest(
  serverManager: ServerManager,
  serverClient: JasperServerClient,
  profile: JasperServerProfile,
  explicitPassword?: string,
  outputChannel?: vscode.OutputChannel
): Promise<ServerTestResult> {
  const password =
    explicitPassword !== undefined && explicitPassword.length > 0
      ? explicitPassword
      : profile.id
      ? await serverManager.getPassword(profile.id)
      : undefined;

  try {
    const info = await serverClient.testConnection(profile, password);
    const editionLabel = info.edition ? ` (${info.edition})` : '';
    const message = vscode.l10n.t('Connected to JasperServer v{0}{1} — User: {2}', info.version, editionLabel, info.user);

    if (outputChannel) {
      outputChannel.appendLine(vscode.l10n.t('[JasperServer] Test "{0}": {1}', profile.name, message));
    }

    return {
      success: true,
      message,
      version: info.version,
      user: info.user
    };
  } catch (error) {
    const errMessage =
      error instanceof Error ? error.message : vscode.l10n.t('Could not connect to JasperServer.');
    if (outputChannel) {
      outputChannel.appendLine(
        vscode.l10n.t('[JasperServer] Could not test server "{0}": {1}', profile.name, errMessage)
      );
    }
    return {
      success: false,
      message: errMessage
    };
  }
}

async function resolveDeployDestination(
  serverManager: ServerManager,
  filePath: string,
  arg?: ServerTreeItem | vscode.Uri
): Promise<
  | {
      profile: JasperServerProfile;
      folderUri: string;
      preferredFileName?: string;
    }
  | undefined
> {
  if (arg instanceof ServerTreeItem) {
    const profile = arg.profile;
    if (arg.kind === 'server') {
      return { profile, folderUri: '/' };
    }
    if (arg.resource) {
      if (arg.resource.resourceType === 'folder') {
        return { profile, folderUri: arg.resource.uri };
      }
      return {
        profile,
        folderUri: arg.resource.parentFolderUri || '/',
        preferredFileName: path.posix.basename(arg.resource.uri)
      };
    }
  }

  const origin = serverManager.getDownloadedOrigin(filePath);
  if (origin) {
    const originProfile = serverManager.getProfileById(origin.serverId);
    if (originProfile) {
      return {
        profile: originProfile,
        folderUri: origin.parentFolderUri || '/',
        preferredFileName: path.posix.basename(origin.resourceUri)
      };
    }
  }

  let profile = await serverManager.getActiveProfile();
  if (!profile) {
    const picked = await promptForServerProfile(
      serverManager,
      vscode.l10n.t('Select the destination JasperServer'),
      true
    );
    if (!picked) {
      return undefined;
    }
    if (picked === 'add') {
      await vscode.commands.executeCommand('jasper.addServer');
      return undefined;
    }
    profile = picked;
  }

  const folderInput = await vscode.window.showInputBox({
    title: vscode.l10n.t('Destination Folder on JasperServer ({0})', profile.name),
    prompt: vscode.l10n.t('Enter the JasperServer repository folder URI'),
    value: '/reports',
    placeHolder: 'Ex: /reports/hospitalar'
  });

  if (!folderInput) {
    return undefined;
  }

  const normalizedFolder = folderInput.trim().startsWith('/')
    ? folderInput.trim()
    : `/${folderInput.trim()}`;

  return {
    profile,
    folderUri: normalizedFolder
  };
}

export function registerServerCommands(
  context: vscode.ExtensionContext,
  serverManager: ServerManager,
  serverClient: JasperServerClient,
  serverTreeProvider: ServerTreeProvider,
  runnerService: RunnerService,
  outputChannel: vscode.OutputChannel,
  serverTreeView?: vscode.TreeView<ServerTreeItem>,
  searchController?: ServerSearchController,
  clipboardController?: ServerClipboardController,
  schedulerService?: JasperServerSchedulerService,
  schedulerTreeProvider?: SchedulerTreeProvider
): vscode.Disposable[] {
  const testServerCallback = async (
    payload: WebviewServerPayload
  ): Promise<ServerTestResult> => {
    const tempProfile: JasperServerProfile = {
      id: payload.id || '',
      name: payload.name || vscode.l10n.t('JasperServer Test'),
      baseUrl: normalizeBaseUrl(payload.baseUrl),
      organization: payload.organization?.trim() || undefined,
      username: payload.username.trim(),
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    const result = await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: vscode.l10n.t('Jasper: Testing the connection to {0}...', tempProfile.baseUrl),
        cancellable: false
      },
      async () =>
        executeServerConnectionTest(
          serverManager,
          serverClient,
          tempProfile,
          payload.password,
          outputChannel
        )
    );

    if (result.success) {
      void vscode.window.showInformationMessage(result.message);
    } else {
      void vscode.window.showErrorMessage(vscode.l10n.t('JasperServer connection failed: {0}', result.message));
    }

    return result;
  };

  const addServerCmd = vscode.commands.registerCommand('jasper.addServer', () => {
    ServerFormPanel.createOrShow(context, serverManager, undefined, testServerCallback);
  });

  const editServerCmd = vscode.commands.registerCommand(
    'jasper.editServer',
    async (arg?: ServerTreeItem | JasperServerProfile | string) => {
      let profile = resolveServerProfileArgument(serverManager, arg);
      if (!profile) {
        const picked = await promptForServerProfile(
          serverManager,
          vscode.l10n.t('Select the JasperServer to edit')
        );
        if (!picked || picked === 'add') {
          return;
        }
        profile = picked;
      }

      ServerFormPanel.createOrShow(context, serverManager, profile, testServerCallback);
    }
  );

  const deleteServerCmd = vscode.commands.registerCommand(
    'jasper.deleteServer',
    async (arg?: ServerTreeItem | JasperServerProfile | string) => {
      // Se invocado sobre um recurso da árvore (relatório/arquivo), delega para exclusão de recurso no servidor
      if (arg instanceof ServerTreeItem && arg.kind === 'resource' && arg.resource) {
        await vscode.commands.executeCommand('jasper.deleteServerResource', arg);
        return;
      }

      let profile = resolveServerProfileArgument(serverManager, arg);
      if (!profile) {
        const picked = await promptForServerProfile(
          serverManager,
          vscode.l10n.t('Select the JasperServer to delete')
        );
        if (!picked || picked === 'add') {
          return;
        }
        profile = picked;
      }

      const confirmation = await vscode.window.showWarningMessage(
        vscode.l10n.t('Delete server "{0}"? Its password will also be removed from SecretStorage.', profile.name),
        { modal: true },
        vscode.l10n.t('Delete')
      );

      if (confirmation === vscode.l10n.t('Delete')) {
        serverClient.clearSession(profile.id);
        await serverManager.deleteProfile(profile.id);
        void vscode.window.showInformationMessage(vscode.l10n.t('Server "{0}" deleted.', profile.name));
      }
    }
  );

  const setActiveServerCmd = vscode.commands.registerCommand(
    'jasper.setActiveServer',
    async (arg?: ServerTreeItem | JasperServerProfile | string) => {
      let profile = resolveServerProfileArgument(serverManager, arg);

      if (!profile) {
        const picked = await promptForServerProfile(
          serverManager,
          vscode.l10n.t('Select the active JasperServer'),
          true
        );
        if (!picked) {
          return;
        }
        if (picked === 'add') {
          await vscode.commands.executeCommand('jasper.addServer');
          return;
        }
        profile = picked;
      }

      await serverManager.setActiveProfile(profile.id);
      void vscode.window.showInformationMessage(
        vscode.l10n.t('Active JasperServer set to: {0}', profile.name)
      );
    }
  );

  const refreshServerTreeCmd = vscode.commands.registerCommand(
    'jasper.refreshServerTree',
    async (item?: ServerTreeItem) => {
      const targetLabel =
        item?.kind === 'server'
          ? item.profile.name
          : item?.kind === 'resource' && item.resource
          ? item.resource.name
          : 'JasperServer Explorer';

      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: vscode.l10n.t('JasperServer: Reloading "{0}" from the server...', targetLabel),
          cancellable: false
        },
        async () => {
          await serverTreeProvider.reloadFromServer(item);
        }
      );

      void vscode.window.showInformationMessage(
        vscode.l10n.t('Repository "{0}" synchronized with the server.', targetLabel)
      );
    }
  );

  const downloadServerReportCmd = vscode.commands.registerCommand(
    'jasper.downloadServerReport',
    async (item?: ServerTreeItem) => {
      let profile: JasperServerProfile | undefined = item?.profile;
      let resourceUri: string | undefined = item?.resource?.uri;
      let resourceName: string | undefined = item?.resource?.name;
      let parentFolderUri: string | undefined = item?.resource?.parentFolderUri;
      let resourceType: 'reportUnit' | 'jrxml' | 'jasper' | 'other' =
        item?.resource?.resourceType === 'reportUnit' ||
        item?.resource?.resourceType === 'jrxml' ||
        item?.resource?.resourceType === 'jasper'
          ? item.resource.resourceType
          : 'jrxml';

      if (!profile) {
        profile = await serverManager.getActiveProfile();
        if (!profile) {
          const picked = await promptForServerProfile(
            serverManager,
            vscode.l10n.t('Select the JasperServer to download the report from'),
            true
          );
          if (!picked) {
            return;
          }
          if (picked === 'add') {
            await vscode.commands.executeCommand('jasper.addServer');
            return;
          }
          profile = picked;
        }
      }

      if (!resourceUri) {
        const inputUri = await vscode.window.showInputBox({
          title: vscode.l10n.t('Download Report ({0})', profile.name),
          prompt: vscode.l10n.t('Enter the full report URI on JasperServer'),
          placeHolder: 'Ex: /reports/hospitalar/Atendimento.jrxml'
        });
        if (!inputUri || !inputUri.trim()) {
          return;
        }
        resourceUri = inputUri.trim().startsWith('/')
          ? inputUri.trim()
          : `/${inputUri.trim()}`;
        resourceName = path.posix.basename(resourceUri);
        const lastSlash = resourceUri.lastIndexOf('/');
        parentFolderUri = lastSlash > 0 ? resourceUri.slice(0, lastSlash) : '/';
      }

      const targetProfile = profile;
      const targetUri = resourceUri;
      const targetName = resourceName || path.posix.basename(targetUri);
      const targetFolder = parentFolderUri || '/';

      try {
        const xmlContent = await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: vscode.l10n.t('JasperServer: Downloading "{0}" from {1}...', targetName, targetProfile.name),
            cancellable: false
          },
          async () => {
            const password = await serverManager.getPassword(targetProfile.id);
            return serverClient.downloadResource(targetUri, targetProfile, password);
          }
        );

        const localFilePath = buildLocalDownloadPath(targetProfile, targetUri, targetName);
        fs.mkdirSync(path.dirname(localFilePath), { recursive: true });
        fs.writeFileSync(localFilePath, xmlContent, 'utf8');

        await serverManager.registerDownloadedOrigin(localFilePath, {
          serverId: targetProfile.id,
          resourceUri: targetUri,
          parentFolderUri: targetFolder,
          resourceName: targetName,
          resourceType
        });

        outputChannel.appendLine(
          vscode.l10n.t('[{0}] [JasperServer] Report "{1}" downloaded to: {2}', new Date().toLocaleTimeString('pt-BR'), targetUri, localFilePath)
        );

        const document = await vscode.workspace.openTextDocument(
          vscode.Uri.file(localFilePath)
        );
        await vscode.window.showTextDocument(document, { preview: false });

        void vscode.window.showInformationMessage(
          vscode.l10n.t('Report "{0}" downloaded from "{1}".', path.basename(localFilePath), targetProfile.name)
        );
      } catch (error) {
        const errMessage =
          error instanceof Error ? error.message : vscode.l10n.t('Could not download the report from JasperServer.');
        outputChannel.appendLine(
          vscode.l10n.t('[{0}] [JasperServer] ERROR downloading "{1}": {2}', new Date().toLocaleTimeString('pt-BR'), targetUri, errMessage)
        );
        void vscode.window.showErrorMessage(
          vscode.l10n.t('Could not download "{0}": {1}', targetName, errMessage)
        );
      }
    }
  );

  const deployJasperToServerCmd = vscode.commands.registerCommand(
    'jasper.deployJasperToServer',
    async (arg?: ServerTreeItem | vscode.Uri) => {
      const uriArg = arg instanceof vscode.Uri ? arg : undefined;
      const { filePath, document } = resolveTargetJrxmlPath(uriArg);

      if (!filePath) {
        void vscode.window.showWarningMessage(
          vscode.l10n.t('No report is open. Open a .jrxml file to compile and deploy it.')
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

      const destination = await resolveDeployDestination(serverManager, filePath, arg);
      if (!destination) {
        return;
      }

      const baseReportName = path.basename(filePath, path.extname(filePath));
      const jasperFileName = `${baseReportName}.jasper`;

      try {
        await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: vscode.l10n.t('JasperServer: Compiling and uploading "{0}" to {1}...', jasperFileName, destination.profile.name),
            cancellable: false
          },
          async () => {
            const compileRes = await runnerService.compileReport(filePath);
            const compiledJasperPath =
              compileRes.outputFile ||
              path.join(path.dirname(filePath), jasperFileName);

            if (!fs.existsSync(compiledJasperPath)) {
              throw new Error(
                vscode.l10n.t('Compiled .jasper file not found at "{0}".', compiledJasperPath)
              );
            }

            const jasperBuffer = fs.readFileSync(compiledJasperPath);
            const password = await serverManager.getPassword(destination.profile.id);

            await serverClient.uploadResource(
              destination.folderUri,
              jasperFileName,
              jasperBuffer,
              'jasper',
              destination.profile,
              password
            );
          }
        );

        outputChannel.appendLine(
          vscode.l10n.t('[{0}] [JasperServer] Deployed "{1}" to "{2}:{3}".', new Date().toLocaleTimeString('pt-BR'), jasperFileName, destination.profile.name, destination.folderUri)
        );

        serverTreeProvider.refresh();
        void vscode.window.showInformationMessage(
          vscode.l10n.t('Deployed "{0}" to "{1}" ({2}).', jasperFileName, destination.profile.name, destination.folderUri)
        );
      } catch (error) {
        const errMessage =
          error instanceof Error ? error.message : vscode.l10n.t('Could not deploy the .jasper file.');
        outputChannel.appendLine(
          vscode.l10n.t('[{0}] [JasperServer] ERROR deploying "{1}": {2}', new Date().toLocaleTimeString('pt-BR'), jasperFileName, errMessage)
        );
        if (error instanceof RunnerCliError && error.stackTraceSnippet) {
          outputChannel.appendLine(error.stackTraceSnippet);
        }

        const action = await vscode.window.showErrorMessage(
          vscode.l10n.t('Could not deploy "{0}": {1}', jasperFileName, errMessage),
          vscode.l10n.t('View Log')
        );
        if (action === vscode.l10n.t('View Log')) {
          outputChannel.show(true);
        }
      }
    }
  );

  const updateJrxmlOnServerCmd = vscode.commands.registerCommand(
    'jasper.updateJrxmlOnServer',
    async (arg?: ServerTreeItem | vscode.Uri) => {
      const uriArg = arg instanceof vscode.Uri ? arg : undefined;
      const { filePath, document } = resolveTargetJrxmlPath(uriArg);

      if (!filePath) {
        void vscode.window.showWarningMessage(
          vscode.l10n.t('No report is open. Open a .jrxml file to update it on JasperServer.')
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

      const destination = await resolveDeployDestination(serverManager, filePath, arg);
      if (!destination) {
        return;
      }

      const jrxmlContent = document
        ? document.getText()
        : fs.readFileSync(filePath, 'utf8');

      const defaultFileName = path.basename(filePath);
      const targetFileName =
        destination.preferredFileName &&
        destination.preferredFileName.toLowerCase().endsWith('.jrxml')
          ? destination.preferredFileName
          : defaultFileName;

      try {
        await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: vscode.l10n.t('JasperServer: Updating "{0}" on {1}...', targetFileName, destination.profile.name),
            cancellable: false
          },
          async () => {
            const password = await serverManager.getPassword(destination.profile.id);
            await serverClient.uploadResource(
              destination.folderUri,
              targetFileName,
              jrxmlContent,
              'jrxml',
              destination.profile,
              password
            );
          }
        );

        outputChannel.appendLine(
          vscode.l10n.t('[{0}] [JasperServer] Updated file "{1}" on "{2}:{3}".', new Date().toLocaleTimeString('pt-BR'), targetFileName, destination.profile.name, destination.folderUri)
        );

        serverTreeProvider.refresh();
        void vscode.window.showInformationMessage(
          vscode.l10n.t('Updated report "{0}" on "{1}" ({2}).', targetFileName, destination.profile.name, destination.folderUri)
        );
      } catch (error) {
        const errMessage =
          error instanceof Error
            ? error.message
            : vscode.l10n.t('Could not update the .jrxml file on JasperServer.');
        outputChannel.appendLine(
          vscode.l10n.t('[{0}] [JasperServer] ERROR updating "{1}": {2}', new Date().toLocaleTimeString('pt-BR'), targetFileName, errMessage)
        );
        void vscode.window.showErrorMessage(
          vscode.l10n.t('Could not update "{0}": {1}', targetFileName, errMessage)
        );
      }
    }
  );

  const uploadNewJrxmlToServerCmd = vscode.commands.registerCommand(
    'jasper.uploadNewJrxmlToServer',
    async (arg?: ServerTreeItem) => {
      // Determine target folder and profile
      let profile: JasperServerProfile | undefined;
      let folderUri = '/';

      if (arg instanceof ServerTreeItem && arg.kind === 'resource' && arg.resource) {
        if (arg.resource.resourceType === 'folder') {
          profile = arg.profile;
          folderUri = arg.resource.uri;
        } else {
          // If it's a file, use its parent folder
          profile = arg.profile;
          folderUri = arg.resource.parentFolderUri || '/';
        }
      } else if (arg instanceof ServerTreeItem && arg.kind === 'server') {
        profile = arg.profile;
        folderUri = '/';
      }

      if (!profile) {
        profile = await serverManager.getActiveProfile();
        if (!profile) {
          const picked = await promptForServerProfile(
            serverManager,
            vscode.l10n.t('Select the destination JasperServer'),
            true
          );
          if (!picked) {
            return;
          }
          if (picked === 'add') {
            await vscode.commands.executeCommand('jasper.addServer');
            return;
          }
          profile = picked;
        }
      }

      // Pick a .jrxml file from the workspace
      const jrxmlFiles = await vscode.workspace.findFiles('**/*.jrxml');
      if (jrxmlFiles.length === 0) {
        void vscode.window.showWarningMessage(
          vscode.l10n.t('No .jrxml files found in the workspace.')
        );
        return;
      }

      const fileItems = jrxmlFiles.map((uri) => ({
        label: path.basename(uri.fsPath),
        description: vscode.workspace.asRelativePath(uri),
        uri
      }));

      const selectedFile = await vscode.window.showQuickPick(fileItems, {
        placeHolder: vscode.l10n.t('Select a .jrxml file from the workspace to upload as a new resource'),
        matchOnDescription: true
      });

      if (!selectedFile) {
        return;
      }

      // Confirm file name (allow override)
      const defaultFileName = path.basename(selectedFile.uri.fsPath);
      const targetFileName = await vscode.window.showInputBox({
        title: vscode.l10n.t('JasperServer Resource Name ({0}:{1})', profile.name, folderUri),
        prompt: vscode.l10n.t('Name of the .jrxml file to create on the server'),
        value: defaultFileName,
        validateInput: (value) => {
          if (!value || !value.trim()) {
            return vscode.l10n.t('Enter a valid name');
          }
          if (!value.toLowerCase().endsWith('.jrxml')) {
            return vscode.l10n.t('The name must end in .jrxml');
          }
          return undefined;
        }
      });

      if (!targetFileName) {
        return;
      }

      // Read file content
      let jrxmlContent: string;
      try {
        jrxmlContent = fs.readFileSync(selectedFile.uri.fsPath, 'utf8');
      } catch (error) {
        const errMessage = error instanceof Error ? error.message : vscode.l10n.t('Could not read the local file.');
        void vscode.window.showErrorMessage(vscode.l10n.t('Could not read "{0}": {1}', defaultFileName, errMessage));
        return;
      }

      try {
        await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: vscode.l10n.t('JasperServer: Uploading new resource "{0}" to {1}...', targetFileName, profile.name),
            cancellable: false
          },
          async () => {
            const password = await serverManager.getPassword(profile.id);
            await serverClient.uploadResource(
              folderUri,
              targetFileName,
              jrxmlContent,
              'jrxml',
              profile,
              password
            );
          }
        );

        outputChannel.appendLine(
          vscode.l10n.t('[{0}] [JasperServer] Created resource "{1}" on "{2}:{3}".', new Date().toLocaleTimeString('pt-BR'), targetFileName, profile.name, folderUri)
        );

        serverTreeProvider.refresh();
        void vscode.window.showInformationMessage(
          vscode.l10n.t('Created resource "{0}" on "{1}" ({2}).', targetFileName, profile.name, folderUri)
        );
      } catch (error) {
        const errMessage =
          error instanceof Error
            ? error.message
            : vscode.l10n.t('Could not create the new resource on JasperServer.');
        outputChannel.appendLine(
          vscode.l10n.t('[{0}] [JasperServer] ERROR creating "{1}": {2}', new Date().toLocaleTimeString('pt-BR'), targetFileName, errMessage)
        );
        void vscode.window.showErrorMessage(
          vscode.l10n.t('Could not create "{0}": {1}', targetFileName, errMessage)
        );
      }
    }
  );

  const deleteServerResourceCmd = vscode.commands.registerCommand(
    'jasper.deleteServerResource',
    async (item?: ServerTreeItem) => {
      if (!item || item.kind !== 'resource' || !item.resource) {
        void vscode.window.showWarningMessage(
          vscode.l10n.t('Select a resource in JasperServer Explorer to delete.')
        );
        return;
      }

      const { profile, resource } = item;
      const confirmation = await vscode.window.showWarningMessage(
        vscode.l10n.t('Delete "{0}" ({1}) from "{2}"? This action cannot be undone.', resource.name, resource.uri, profile.name),
        { modal: true },
        vscode.l10n.t('Delete on Server')
      );

      if (confirmation !== vscode.l10n.t('Delete on Server')) {
        return;
      }

      try {
        await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: vscode.l10n.t('JasperServer: Deleting "{0}" from {1}...', resource.name, profile.name),
            cancellable: false
          },
          async () => {
            const password = await serverManager.getPassword(profile.id);
            await serverClient.deleteResource(resource.uri, profile, password);
          }
        );

        outputChannel.appendLine(
          vscode.l10n.t('[{0}] [JasperServer] Deleted resource "{1}" from "{2}".', new Date().toLocaleTimeString('pt-BR'), resource.uri, profile.name)
        );

        serverTreeProvider.refresh();
        void vscode.window.showInformationMessage(
          vscode.l10n.t('Deleted resource "{0}" from server "{1}".', resource.name, profile.name)
        );
      } catch (error) {
        const errMessage =
          error instanceof Error ? error.message : vscode.l10n.t('Could not delete the resource on JasperServer.');
        outputChannel.appendLine(
          vscode.l10n.t('[{0}] [JasperServer] ERROR deleting "{1}": {2}', new Date().toLocaleTimeString('pt-BR'), resource.uri, errMessage)
        );
        void vscode.window.showErrorMessage(
          vscode.l10n.t('Could not delete "{0}": {1}', resource.name, errMessage)
        );
      }
    }
  );

  // ===========================================================================
  // Etapa 7: JasperServer UX Commands (Search, Copy/Paste, Multi-Select, Nav)
  // ===========================================================================

  const searchServerResourcesCmd = vscode.commands.registerCommand(
    'jasper.searchServerResources',
    () => {
      searchController?.openSearch();
    }
  );

  const clearServerSearchCmd = vscode.commands.registerCommand(
    'jasper.clearServerSearch',
    () => {
      searchController?.clearSearch();
    }
  );

  const copyServerResourceCmd = vscode.commands.registerCommand(
    'jasper.copyServerResource',
    async (item?: ServerTreeItem, selectedItems?: readonly ServerTreeItem[]) => {
      if (clipboardController) {
        await clipboardController.copyResources(item, selectedItems);
      }
    }
  );

  const pasteServerResourceCmd = vscode.commands.registerCommand(
    'jasper.pasteServerResource',
    async (targetUri?: vscode.Uri) => {
      if (clipboardController) {
        await clipboardController.pasteResources(targetUri);
      }
    }
  );

  const copyServerResourcePathCmd = vscode.commands.registerCommand(
    'jasper.copyServerResourcePath',
    async (item?: ServerTreeItem, selectedItems?: readonly ServerTreeItem[]) => {
      if (clipboardController) {
        await clipboardController.copyResourcePath(item, selectedItems);
      }
    }
  );

  const toggleServerSelectionModeCmd = vscode.commands.registerCommand(
    'jasper.toggleServerSelectionMode',
    () => {
      const enabled = serverTreeProvider.toggleSelectionMode();
      vscode.window.setStatusBarMessage(
        enabled
          ? vscode.l10n.t('$(check-all) JasperServer: Multiple selection enabled (use the checkboxes).')
          : vscode.l10n.t('$(close) JasperServer: Multiple selection disabled.'),
        3500
      );
    }
  );

  const downloadSelectedServerResourcesCmd = vscode.commands.registerCommand(
    'jasper.downloadSelectedServerResources',
    async () => {
      const selectedItems = serverTreeProvider
        .getCheckedResourceItems()
        .filter(
          (entry): entry is ServerTreeItem & {
            resource: NonNullable<ServerTreeItem['resource']>;
          } =>
            entry.kind === 'resource' &&
            entry.resource !== undefined &&
            entry.resource.resourceType !== 'folder'
        );

      if (selectedItems.length === 0) {
        void vscode.window.showWarningMessage(
          vscode.l10n.t('No files selected for download in JasperServer Explorer.')
        );
        return;
      }

      let firstJrxmlPath: string | undefined;
      const downloadedPaths: string[] = [];

      try {
        await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: vscode.l10n.t('JasperServer: Downloading {0} selected resource(s)...', selectedItems.length),
            cancellable: false
          },
          async (progress) => {
            for (let i = 0; i < selectedItems.length; i++) {
              const entry = selectedItems[i];
              const targetProfile = entry.profile;
              const targetResource = entry.resource;

              progress.report({
                message: `(${i + 1}/${selectedItems.length}) ${targetResource.name}`,
                increment: (1 / selectedItems.length) * 100
              });

              const password = await serverManager.getPassword(targetProfile.id);
              const content = await serverClient.downloadResource(
                targetResource.uri,
                targetProfile,
                password
              );

              const localFilePath = buildLocalDownloadPath(
                targetProfile,
                targetResource.uri,
                targetResource.name
              );
              fs.mkdirSync(path.dirname(localFilePath), { recursive: true });
              fs.writeFileSync(localFilePath, content, 'utf8');

              const resourceType: 'reportUnit' | 'jrxml' | 'jasper' | 'other' =
                targetResource.resourceType === 'reportUnit' ||
                targetResource.resourceType === 'jrxml' ||
                targetResource.resourceType === 'jasper'
                  ? targetResource.resourceType
                  : 'jrxml';

              await serverManager.registerDownloadedOrigin(localFilePath, {
                serverId: targetProfile.id,
                resourceUri: targetResource.uri,
                parentFolderUri: targetResource.parentFolderUri || '/',
                resourceName: targetResource.name,
                resourceType
              });

              downloadedPaths.push(localFilePath);
              if (!firstJrxmlPath && localFilePath.toLowerCase().endsWith('.jrxml')) {
                firstJrxmlPath = localFilePath;
              }

              outputChannel.appendLine(
                vscode.l10n.t('[{0}] [JasperServer] Resource "{1}" downloaded to: {2}', new Date().toLocaleTimeString('pt-BR'), targetResource.uri, localFilePath)
              );
            }
          }
        );

        if (firstJrxmlPath) {
          const document = await vscode.workspace.openTextDocument(
            vscode.Uri.file(firstJrxmlPath)
          );
          await vscode.window.showTextDocument(document, { preview: false });
        }

        void vscode.window.showInformationMessage(
          vscode.l10n.t('Downloaded {0} resource(s) from JasperServer.', downloadedPaths.length)
        );
      } catch (error) {
        const errMessage =
          error instanceof Error
            ? error.message
            : vscode.l10n.t('Could not download the selected resources.');
        void vscode.window.showErrorMessage(vscode.l10n.t('Batch download failed: {0}', errMessage));
      }
    }
  );

  const navigateServerBreadcrumbCmd = vscode.commands.registerCommand(
    'jasper.navigateServerBreadcrumb',
    async (item?: ServerTreeItem) => {
      const segments = serverTreeProvider.getBreadcrumbs(item);
      if (segments.length === 0) {
        void vscode.window.showInformationMessage(
          vscode.l10n.t('Select an item in JasperServer Explorer to navigate its breadcrumbs.')
        );
        return;
      }

      const pickItems: Array<vscode.QuickPickItem & { segment: BreadcrumbSegment }> =
        segments.map((seg, idx) => {
          const pathTrail = segments
            .slice(0, idx + 1)
            .map((s) => s.label)
            .join(' > ');
          const icon = seg.isServer
            ? '$(server)'
            : seg.resourceType === 'folder'
            ? '$(folder)'
            : '$(file-code)';
          return {
            label: `${icon} ${seg.label}`,
            description: seg.uri,
            detail: pathTrail,
            segment: seg
          };
        });

      const chosen = await vscode.window.showQuickPick(pickItems, {
        title: `Breadcrumbs: ${serverTreeProvider.getBreadcrumbText(item)}`,
        placeHolder: vscode.l10n.t('Click a level to navigate directly to it in the tree')
      });

      if (!chosen || !serverTreeView) {
        return;
      }

      const targetTreeItem = serverTreeProvider.findTreeItemByResource(
        chosen.segment.profileId,
        chosen.segment.uri
      );
      if (targetTreeItem) {
        serverTreeProvider.setCurrentBreadcrumbItem(targetTreeItem);
        await serverTreeView.reveal(targetTreeItem, {
          select: true,
          focus: true,
          expand: true
        });
      }
    }
  );

  const navigateServerUpCmd = vscode.commands.registerCommand(
    'jasper.navigateServerUp',
    async () => {
      if (!serverTreeView) {
        return;
      }
      const current =
        serverTreeView.selection[0] ?? serverTreeProvider.getCurrentBreadcrumbItem();
      if (!current) {
        return;
      }
      const parent = await serverTreeProvider.getParent(current);
      if (parent) {
        serverTreeProvider.setCurrentBreadcrumbItem(parent);
        await serverTreeView.reveal(parent, {
          select: true,
          focus: true,
          expand: true
        });
      }
    }
  );

  // ===========================================================================
  // Etapa 15: JasperServer Scheduler Commands (Jobs, Triggers, Executions)
  // ===========================================================================

  const effectiveSchedulerService =
    schedulerService ??
    new JasperServerSchedulerService(serverClient, serverManager, outputChannel);
  const effectiveSchedulerTreeProvider =
    schedulerTreeProvider ??
    new SchedulerTreeProvider(serverManager, effectiveSchedulerService, outputChannel);

  const resolveSchedulerTargetProfile = async (
    item?: SchedulerTreeItem
  ): Promise<JasperServerProfile | undefined> => {
    if (item?.profile) {
      return item.profile;
    }
    const active = await serverManager.getActiveProfile();
    if (active) {
      return active;
    }
    const picked = await promptForServerProfile(
      serverManager,
      vscode.l10n.t('Select the JasperServer whose schedules you want to manage'),
      true
    );
    if (!picked) {
      return undefined;
    }
    if (picked === 'add') {
      await vscode.commands.executeCommand('jasper.addServer');
      return undefined;
    }
    return picked;
  };

  const resolveTargetScheduleJob = async (
    item?: SchedulerTreeItem,
    placeHolder = vscode.l10n.t('Select the schedule (report job)')
  ): Promise<{ profile: JasperServerProfile; job: ReportJob } | undefined> => {
    const selectedFromTree =
      item ?? effectiveSchedulerTreeProvider.getTreeView()?.selection[0];
    if (selectedFromTree?.job && selectedFromTree.profile) {
      return { profile: selectedFromTree.profile, job: selectedFromTree.job };
    }

    const profile = await resolveSchedulerTargetProfile(selectedFromTree);
    if (!profile) {
      return undefined;
    }

    const jobs = await effectiveSchedulerService.listJobs({ limit: 50, offset: 0 }, profile);
    if (jobs.length === 0) {
      void vscode.window.showInformationMessage(
        vscode.l10n.t('No schedules found on "{0}".', profile.name)
      );
      return undefined;
    }

    const picked = await vscode.window.showQuickPick(
      jobs.map((job) => ({
        label: `$(tasklist) ${job.name}`,
        description: `[${job.outputFormat}] ${job.reportUnitUri}`,
        detail: job.description,
        job
      })),
      { placeHolder, matchOnDescription: true }
    );

    if (!picked) {
      return undefined;
    }
    return { profile, job: picked.job };
  };

  const openSchedulerCmd = vscode.commands.registerCommand(
    'jasper.openScheduler',
    async () => {
      await vscode.commands.executeCommand('setContext', 'jasperServerConnected', true);
      try {
        await vscode.commands.executeCommand('jasper-schedules.focus');
      } catch {
        // Caso o foco na view falhe, abre o Job Editor diretamente
        await vscode.commands.executeCommand('jasper.createScheduleJob');
      }
    }
  );

  const refreshSchedulesCmd = vscode.commands.registerCommand(
    'jasper.refreshSchedules',
    async (item?: SchedulerTreeItem) => {
      effectiveSchedulerTreeProvider.refresh(item, true);
      vscode.window.setStatusBarMessage(
        vscode.l10n.t('$(sync) JasperServer: Schedule list refreshed.'),
        3000
      );
    }
  );

  const createScheduleJobCmd = vscode.commands.registerCommand(
    'jasper.createScheduleJob',
    async (item?: SchedulerTreeItem) => {
      const profile = await resolveSchedulerTargetProfile(item);
      if (!profile) {
        return;
      }

      SchedulerJobEditorPanel.createOrShow(
        context,
        serverManager,
        serverClient,
        effectiveSchedulerService,
        effectiveSchedulerTreeProvider,
        outputChannel,
        profile,
        undefined
      );
    }
  );

  const editScheduleJobCmd = vscode.commands.registerCommand(
    'jasper.editScheduleJob',
    async (item?: SchedulerTreeItem) => {
      const resolved = await resolveTargetScheduleJob(
        item,
        vscode.l10n.t('Select the schedule to edit')
      );
      if (!resolved) {
        return;
      }

      SchedulerJobEditorPanel.createOrShow(
        context,
        serverManager,
        serverClient,
        effectiveSchedulerService,
        effectiveSchedulerTreeProvider,
        outputChannel,
        resolved.profile,
        resolved.job
      );
    }
  );

  const editTriggerCmd = vscode.commands.registerCommand(
    'jasper.editTrigger',
    async (item?: SchedulerTreeItem) => {
      const target = item ?? effectiveSchedulerTreeProvider.getTreeView()?.selection[0];
      if (!target || !target.job || !target.trigger) {
        await vscode.commands.executeCommand('jasper.editScheduleJob', item);
        return;
      }

      SchedulerJobEditorPanel.createOrShow(
        context,
        serverManager,
        serverClient,
        effectiveSchedulerService,
        effectiveSchedulerTreeProvider,
        outputChannel,
        target.profile,
        target.job,
        target.trigger.id
      );
    }
  );

  const runJobNowCmd = vscode.commands.registerCommand(
    'jasper.runJobNow',
    async (item?: SchedulerTreeItem) => {
      const resolved = await resolveTargetScheduleJob(
        item,
        vscode.l10n.t('Select the schedule to run now')
      );
      if (!resolved) {
        return;
      }

      const { profile, job } = resolved;
      try {
        const execution = await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: vscode.l10n.t('JasperServer: Running schedule "{0}"...', job.name),
            cancellable: false
          },
          async () => effectiveSchedulerService.runJobNow(job.id, undefined, profile)
        );

        effectiveSchedulerTreeProvider.refresh();
        const action = await vscode.window.showInformationMessage(
          vscode.l10n.t('Started execution for "{0}" (ID: {1}).', job.name, execution.id),
          vscode.l10n.t('View Executions')
        );
        if (action === vscode.l10n.t('View Executions')) {
          SchedulerHistoryPanel.createOrShow(
            context,
            effectiveSchedulerService,
            effectiveSchedulerTreeProvider,
            outputChannel,
            profile,
            job,
            execution.id
          );
        }
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        void vscode.window.showErrorMessage(
          vscode.l10n.t('Could not run "{0}": {1}', job.name, errMsg)
        );
      }
    }
  );

  const deleteScheduleJobCmd = vscode.commands.registerCommand(
    'jasper.deleteScheduleJob',
    async (item?: SchedulerTreeItem) => {
      const target = item ?? effectiveSchedulerTreeProvider.getTreeView()?.selection[0];
      if (target && target.kind === 'trigger' && target.trigger) {
        await vscode.commands.executeCommand('jasper.deleteTrigger', target);
        return;
      }

      const resolved = await resolveTargetScheduleJob(
        target,
        vscode.l10n.t('Select the schedule to delete')
      );
      if (!resolved) {
        return;
      }

      const { profile, job } = resolved;
      const confirm = await vscode.window.showWarningMessage(
        vscode.l10n.t('Delete schedule "{0}" and all its triggers on "{1}"?', job.name, profile.name),
        { modal: true },
        vscode.l10n.t('Delete Schedule')
      );

      if (confirm !== vscode.l10n.t('Delete Schedule')) {
        return;
      }

      try {
        await effectiveSchedulerService.deleteJob(job.id, profile);
        effectiveSchedulerTreeProvider.refresh();
        void vscode.window.showInformationMessage(
          vscode.l10n.t('Removed schedule "{0}" from "{1}".', job.name, profile.name)
        );
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        void vscode.window.showErrorMessage(
          vscode.l10n.t('Could not delete schedule "{0}": {1}', job.name, errMsg)
        );
      }
    }
  );

  const pauseAllJobTriggersCmd = vscode.commands.registerCommand(
    'jasper.pauseAllJobTriggers',
    async (item?: SchedulerTreeItem) => {
      const resolved = await resolveTargetScheduleJob(
        item,
        vscode.l10n.t('Select the schedule whose triggers you want to pause')
      );
      if (!resolved) {
        return;
      }

      const { profile, job } = resolved;
      try {
        const triggers =
          job.triggers.length > 0
            ? job.triggers
            : await effectiveSchedulerService.listTriggers(job.id, profile);

        for (const trig of triggers) {
          if (trig.state === 'NORMAL') {
            await effectiveSchedulerService.pauseTrigger(trig.id, profile);
          }
        }

        effectiveSchedulerTreeProvider.refresh();
        void vscode.window.showInformationMessage(
          vscode.l10n.t('Paused all triggers for "{0}".', job.name)
        );
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        void vscode.window.showErrorMessage(vscode.l10n.t('Could not pause triggers: {0}', errMsg));
      }
    }
  );

  const pauseTriggerCmd = vscode.commands.registerCommand(
    'jasper.pauseTrigger',
    async (item?: SchedulerTreeItem) => {
      const target = item ?? effectiveSchedulerTreeProvider.getTreeView()?.selection[0];
      if (!target?.trigger) {
        void vscode.window.showWarningMessage(vscode.l10n.t('Select a trigger in the tree to pause.'));
        return;
      }

      try {
        await effectiveSchedulerService.pauseTrigger(target.trigger.id, target.profile);
        effectiveSchedulerTreeProvider.refresh();
        void vscode.window.showInformationMessage(
          vscode.l10n.t('Trigger "{0}" paused.', formatTriggerLabel(target.trigger))
        );
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        void vscode.window.showErrorMessage(vscode.l10n.t('Could not pause the trigger: {0}', errMsg));
      }
    }
  );

  const resumeTriggerCmd = vscode.commands.registerCommand(
    'jasper.resumeTrigger',
    async (item?: SchedulerTreeItem) => {
      const target = item ?? effectiveSchedulerTreeProvider.getTreeView()?.selection[0];
      if (!target?.trigger) {
        void vscode.window.showWarningMessage(vscode.l10n.t('Select a paused trigger to resume.'));
        return;
      }

      try {
        await effectiveSchedulerService.resumeTrigger(target.trigger.id, target.profile);
        effectiveSchedulerTreeProvider.refresh();
        void vscode.window.showInformationMessage(
          `Trigger "${formatTriggerLabel(target.trigger)}" retomado.`
        );
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        void vscode.window.showErrorMessage(vscode.l10n.t('Could not resume the trigger: {0}', errMsg));
      }
    }
  );

  const deleteTriggerCmd = vscode.commands.registerCommand(
    'jasper.deleteTrigger',
    async (item?: SchedulerTreeItem) => {
      const target = item ?? effectiveSchedulerTreeProvider.getTreeView()?.selection[0];
      if (!target?.trigger) {
        void vscode.window.showWarningMessage(vscode.l10n.t('Select a trigger in the tree to delete.'));
        return;
      }

      const label = formatTriggerLabel(target.trigger);
      const confirm = await vscode.window.showWarningMessage(
        vscode.l10n.t('Delete trigger "{0}"?', label),
        { modal: true },
        'Deletar Trigger'
      );

      if (confirm !== 'Deletar Trigger') {
        return;
      }

      try {
        await effectiveSchedulerService.deleteTrigger(target.trigger.id, target.profile);
        effectiveSchedulerTreeProvider.refresh();
        void vscode.window.showInformationMessage(`Trigger "${label}" removido.`);
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        void vscode.window.showErrorMessage(vscode.l10n.t('Could not delete the trigger: {0}', errMsg));
      }
    }
  );

  const viewJobExecutionsCmd = vscode.commands.registerCommand(
    'jasper.viewJobExecutions',
    async (item?: SchedulerTreeItem) => {
      const resolved = await resolveTargetScheduleJob(
        item,
        vscode.l10n.t('Select a schedule to view its execution history')
      );
      if (!resolved) {
        return;
      }

      SchedulerHistoryPanel.createOrShow(
        context,
        effectiveSchedulerService,
        effectiveSchedulerTreeProvider,
        outputChannel,
        resolved.profile,
        resolved.job,
        item?.execution?.id
      );
    }
  );

  const downloadExecutionOutputCmd = vscode.commands.registerCommand(
    'jasper.downloadExecutionOutput',
    async (item?: SchedulerTreeItem) => {
      const target = item ?? effectiveSchedulerTreeProvider.getTreeView()?.selection[0];
      const executionId = target?.execution?.id;
      if (!executionId) {
        await vscode.commands.executeCommand('jasper.viewJobExecutions', item);
        return;
      }

      const profile = await resolveSchedulerTargetProfile(target);
      if (!profile) {
        return;
      }

      const ext = (target?.job?.outputFormat || 'PDF').toLowerCase();
      const safeName = (target?.job?.name || 'relatorio').replace(
        /[<>:"/\\|?*\x00-\x1F]/g,
        '_'
      );
      const workspaceDir = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
      const defaultUri = workspaceDir
        ? vscode.Uri.file(path.join(workspaceDir, `${safeName}_${executionId}.${ext}`))
        : undefined;

      const saveUri = await vscode.window.showSaveDialog({
        title: vscode.l10n.t('Save Output of Execution #{0}', executionId),
        defaultUri,
        filters: {
          [ext.toUpperCase()]: [ext],
          'Todos os Arquivos': ['*']
        }
      });

      if (!saveUri) {
        return;
      }

      try {
        const bytes = await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: vscode.l10n.t('JasperServer: Downloading output of execution #{0}...', executionId),
            cancellable: false
          },
          async () =>
            effectiveSchedulerService.downloadExecutionOutput(executionId, profile)
        );

        fs.writeFileSync(saveUri.fsPath, Buffer.from(bytes));
        const action = await vscode.window.showInformationMessage(
          vscode.l10n.t('Output saved to "{0}".', path.basename(saveUri.fsPath)),
          vscode.l10n.t('Open File')
        );
        if (action === vscode.l10n.t('Open File')) {
          await vscode.env.openExternal(saveUri);
        }
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        void vscode.window.showErrorMessage(vscode.l10n.t('Could not download output: {0}', errMsg));
      }
    }
  );

  const cancelExecutionCmd = vscode.commands.registerCommand(
    'jasper.cancelExecution',
    async (item?: SchedulerTreeItem) => {
      const target = item ?? effectiveSchedulerTreeProvider.getTreeView()?.selection[0];
      const executionId = target?.execution?.id;
      if (!executionId) {
        void vscode.window.showWarningMessage(
          vscode.l10n.t('Select a running execution to cancel.')
        );
        return;
      }

      const profile = await resolveSchedulerTargetProfile(target);
      try {
        await effectiveSchedulerService.cancelExecution(executionId, profile);
        effectiveSchedulerTreeProvider.refresh();
        void vscode.window.showInformationMessage(
          vscode.l10n.t('Execution #{0} canceled.', executionId)
        );
      } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        void vscode.window.showErrorMessage(vscode.l10n.t('Could not cancel execution: {0}', errMsg));
      }
    }
  );

  const searchSchedulesCmd = vscode.commands.registerCommand(
    'jasper.searchSchedules',
    () => {
      effectiveSchedulerTreeProvider.openClientSideSearch();
    }
  );

  const copyScheduleJobCmd = vscode.commands.registerCommand(
    'jasper.copyScheduleJob',
    async (item?: SchedulerTreeItem) => {
      await effectiveSchedulerTreeProvider.copyJobToClipboard(item);
    }
  );

  const pasteScheduleJobCmd = vscode.commands.registerCommand(
    'jasper.pasteScheduleJob',
    async (item?: SchedulerTreeItem) => {
      await effectiveSchedulerTreeProvider.pasteJobFromClipboard(item);
    }
  );

  return [
    addServerCmd,
    editServerCmd,
    deleteServerCmd,
    setActiveServerCmd,
    refreshServerTreeCmd,
    downloadServerReportCmd,
    deployJasperToServerCmd,
    updateJrxmlOnServerCmd,
    uploadNewJrxmlToServerCmd,
    deleteServerResourceCmd,
    searchServerResourcesCmd,
    clearServerSearchCmd,
    copyServerResourceCmd,
    pasteServerResourceCmd,
    copyServerResourcePathCmd,
    toggleServerSelectionModeCmd,
    downloadSelectedServerResourcesCmd,
    navigateServerBreadcrumbCmd,
    navigateServerUpCmd,
    openSchedulerCmd,
    refreshSchedulesCmd,
    createScheduleJobCmd,
    editScheduleJobCmd,
    editTriggerCmd,
    runJobNowCmd,
    deleteScheduleJobCmd,
    pauseAllJobTriggersCmd,
    pauseTriggerCmd,
    resumeTriggerCmd,
    deleteTriggerCmd,
    viewJobExecutionsCmd,
    downloadExecutionOutputCmd,
    cancelExecutionCmd,
    searchSchedulesCmd,
    copyScheduleJobCmd,
    pasteScheduleJobCmd
  ];
}
