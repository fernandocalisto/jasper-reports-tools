import * as vscode from 'vscode';
import {
  DatabaseProfile,
  formatConnectionSummary,
  getDefaultPort
} from '../models/database';
import { ConnectionManager } from '../services/connectionManager';
import { RunnerCliError, RunnerService } from '../services/runnerService';
import { DatabaseTreeItem } from '../providers/databaseTreeProvider';
import {
  ConnectionTestResult,
  DatabaseFormPanel,
  WebviewConnectionPayload
} from '../webviewPanels/databaseFormPanel';

interface ProfileQuickPickItem extends vscode.QuickPickItem {
  profile?: DatabaseProfile;
  action?: 'add';
}

function resolveProfileArgument(
  connectionManager: ConnectionManager,
  arg?: DatabaseTreeItem | DatabaseProfile | string
): DatabaseProfile | undefined {
  if (!arg) {
    return undefined;
  }
  if (typeof arg === 'string') {
    return connectionManager.getProfileById(arg);
  }
  if (arg instanceof DatabaseTreeItem) {
    return arg.profile;
  }
  if (typeof arg === 'object' && 'id' in arg && 'driver' in arg) {
    return arg;
  }
  return undefined;
}

async function promptForProfile(
  connectionManager: ConnectionManager,
  placeHolder: string,
  includeAddOption = false
): Promise<DatabaseProfile | 'add' | undefined> {
  const profiles = connectionManager.getProfiles();
  const activeId = connectionManager.getActiveProfileId();

  if (profiles.length === 0 && !includeAddOption) {
    const action = await vscode.window.showInformationMessage(
      vscode.l10n.t('No database connections have been configured.'),
      vscode.l10n.t('Add Connection')
    );
    if (action === vscode.l10n.t('Add Connection')) {
      await vscode.commands.executeCommand('jasper.addConnection');
    }
    return undefined;
  }

  const items: ProfileQuickPickItem[] = profiles.map((profile) => {
    const isActive = profile.id === activeId;
    return {
      label: `${isActive ? '$(check) ' : '$(database) '}${profile.name}`,
      description: formatConnectionSummary(profile),
      detail: isActive ? vscode.l10n.t('Active Connection') : undefined,
      profile
    };
  });

  if (includeAddOption) {
    items.push({
      label: vscode.l10n.t('$(add) Add New Connection...'),
      description: vscode.l10n.t('Create a database profile'),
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

export async function executeConnectionTest(
  context: vscode.ExtensionContext,
  connectionManager: ConnectionManager,
  profile: DatabaseProfile,
  explicitPassword?: string,
  runnerService?: RunnerService,
  outputChannel?: vscode.OutputChannel
): Promise<ConnectionTestResult> {
  const password =
    explicitPassword !== undefined && explicitPassword.length > 0
      ? explicitPassword
      : profile.id
      ? await connectionManager.getPassword(profile.id)
      : undefined;

  const runner = runnerService ?? new RunnerService(context);

  try {
    const response = await runner.testConnection(profile, password);
    const ms =
      typeof response.metadata?.latencyMs === 'number'
        ? response.metadata.latencyMs
        : response.executionTimeMs;
    const dbProduct = response.metadata?.databaseProductName
      ? ` - ${response.metadata.databaseProductName}`
      : '';

    if (outputChannel) {
      outputChannel.appendLine(
        vscode.l10n.t('[Jasper] Connection test for "{0}" succeeded ({1}ms){2}.', profile.name, ms, dbProduct)
      );
    }

    return {
      success: true,
      message: vscode.l10n.t('Connection established successfully! ({0}ms)', ms)
    };
  } catch (error) {
    const errMessage =
      error instanceof Error ? error.message : vscode.l10n.t('Could not connect to the database.');
    if (outputChannel) {
      outputChannel.appendLine(vscode.l10n.t('[Jasper] Could not test connection "{0}": {1}', profile.name, errMessage));
      if (error instanceof RunnerCliError && error.stackTraceSnippet) {
        outputChannel.appendLine(error.stackTraceSnippet);
      }
    }
    return {
      success: false,
      message: errMessage
    };
  }
}

export function registerConnectionCommands(
  context: vscode.ExtensionContext,
  connectionManager: ConnectionManager,
  runnerService?: RunnerService,
  outputChannel?: vscode.OutputChannel
): vscode.Disposable[] {
  const runner = runnerService ?? new RunnerService(context);

  const testCallback = async (payload: WebviewConnectionPayload): Promise<ConnectionTestResult> => {
    const tempProfile: DatabaseProfile = {
      id: payload.id || '',
      name: payload.name || vscode.l10n.t('Test'),
      driver: payload.driver,
      host: payload.host,
      port: payload.port ?? getDefaultPort(payload.driver),
      database: payload.database,
      user: payload.user,
      customDriverPath: payload.customDriverPath,
      customDriverClass: payload.customDriverClass,
      jdbcUrl: payload.jdbcUrl,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    const result = await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: vscode.l10n.t('Jasper: Testing connection to {0}...', tempProfile.host || tempProfile.name),
        cancellable: false
      },
      async () =>
        executeConnectionTest(
          context,
          connectionManager,
          tempProfile,
          payload.password,
          runner,
          outputChannel
        )
    );

    if (result.success) {
      void vscode.window.showInformationMessage(result.message);
    } else {
      void vscode.window.showErrorMessage(vscode.l10n.t('Connection failed: {0}', result.message));
    }

    return result;
  };

  const addConnectionCmd = vscode.commands.registerCommand('jasper.addConnection', () => {
    DatabaseFormPanel.createOrShow(context, connectionManager, undefined, testCallback);
  });

  const editConnectionCmd = vscode.commands.registerCommand(
    'jasper.editConnection',
    async (arg?: DatabaseTreeItem | DatabaseProfile | string) => {
      let profile = resolveProfileArgument(connectionManager, arg);
      if (!profile) {
        const picked = await promptForProfile(
          connectionManager,
          vscode.l10n.t('Select the connection to edit')
        );
        if (!picked || picked === 'add') {
          return;
        }
        profile = picked;
      }

      DatabaseFormPanel.createOrShow(context, connectionManager, profile, testCallback);
    }
  );

  const deleteConnectionCmd = vscode.commands.registerCommand(
    'jasper.deleteConnection',
    async (arg?: DatabaseTreeItem | DatabaseProfile | string) => {
      let profile = resolveProfileArgument(connectionManager, arg);
      if (!profile) {
        const picked = await promptForProfile(
          connectionManager,
          vscode.l10n.t('Select the connection to delete')
        );
        if (!picked || picked === 'add') {
          return;
        }
        profile = picked;
      }

      const confirmation = await vscode.window.showWarningMessage(
        vscode.l10n.t('Delete connection "{0}"? Its password will also be removed from SecretStorage.', profile.name),
        { modal: true },
        vscode.l10n.t('Delete')
      );

      if (confirmation === vscode.l10n.t('Delete')) {
        await connectionManager.deleteProfile(profile.id);
        void vscode.window.showInformationMessage(vscode.l10n.t('Connection "{0}" deleted.', profile.name));
      }
    }
  );

  const setActiveConnectionCmd = vscode.commands.registerCommand(
    'jasper.setActiveConnection',
    async (arg?: DatabaseTreeItem | DatabaseProfile | string) => {
      let profile = resolveProfileArgument(connectionManager, arg);

      if (!profile) {
        const picked = await promptForProfile(
          connectionManager,
          vscode.l10n.t('Select the active database connection for Jasper reports'),
          true
        );
        if (!picked) {
          return;
        }
        if (picked === 'add') {
          await vscode.commands.executeCommand('jasper.addConnection');
          return;
        }
        profile = picked;
      }

      await connectionManager.setActiveProfile(profile.id);
      void vscode.window.showInformationMessage(
        vscode.l10n.t('Active connection set to: {0}', profile.name)
      );
    }
  );

  const testConnectionCmd = vscode.commands.registerCommand(
    'jasper.testConnection',
    async (arg?: DatabaseTreeItem | DatabaseProfile | string) => {
      let profile = resolveProfileArgument(connectionManager, arg);
      if (!profile) {
        const picked = await promptForProfile(
          connectionManager,
          vscode.l10n.t('Select the connection to test')
        );
        if (!picked || picked === 'add') {
          return;
        }
        profile = picked;
      }

      const targetProfile = profile;
      const result = await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: vscode.l10n.t('Jasper: Testing connection "{0}"...', targetProfile.name),
          cancellable: false
        },
        async () =>
          executeConnectionTest(
            context,
            connectionManager,
            targetProfile,
            undefined,
            runner,
            outputChannel
          )
      );

      if (result.success) {
        void vscode.window.showInformationMessage(
          `[${targetProfile.name}] ${result.message}`
        );
      } else {
        void vscode.window.showErrorMessage(
          vscode.l10n.t('[{0}] Connection failed: {1}', targetProfile.name, result.message)
        );
      }
    }
  );

  return [
    addConnectionCmd,
    editConnectionCmd,
    deleteConnectionCmd,
    setActiveConnectionCmd,
    testConnectionCmd
  ];
}
