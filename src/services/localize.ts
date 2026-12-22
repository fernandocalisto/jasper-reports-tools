import type * as vscode from 'vscode';

// The runner also supports plain Node.js callers outside an extension host.
let l10n: typeof vscode.l10n | undefined;
try {
  l10n = (require('vscode') as typeof vscode).l10n;
} catch {
  // VS Code provides this module only in the extension host.
}

export function localize(message: string, ...args: (string | number | boolean)[]): string {
  return l10n
    ? l10n.t(message, ...args)
    : message.replace(/\{(\d+)\}/g, (token, index) => String(args[Number(index)] ?? token));
}
