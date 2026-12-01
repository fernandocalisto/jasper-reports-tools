import * as vscode from 'vscode';

export function webviewLocalizationRoot(context: vscode.ExtensionContext): vscode.Uri {
  return vscode.Uri.joinPath(context.extensionUri, 'webviews', 'shared');
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function localizeWebview(
  html: string,
  webview: vscode.Webview,
  context: vscode.ExtensionContext
): string {
  const script = vscode.Uri.joinPath(webviewLocalizationRoot(context), 'localize.js');
  const bundle = vscode.l10n.bundle;
  return html
    .replace('{{uiLanguage}}', () => escapeHtml(bundle ? vscode.env.language : 'en'))
    .replace('{{l10nUri}}', () => escapeHtml(webview.asWebviewUri(script).toString()))
    .replace(/\{\{l10n:([^\r\n]*?)\}\}/g, (_, message: string) => escapeHtml(vscode.l10n.t(message)))
    .replace('{{l10nData}}', () => escapeHtml(JSON.stringify(bundle ?? {})));
}
