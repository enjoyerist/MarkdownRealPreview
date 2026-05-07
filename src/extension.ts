import * as vscode from 'vscode';
import { MdEditorProvider } from './MdEditorProvider';

export function activate(context: vscode.ExtensionContext) {
    context.subscriptions.push(
        MdEditorProvider.register(context)
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('MarkdownRealPreview.openPreview', async (uri?: vscode.Uri) => {
            if (!uri) {
                const editor = vscode.window.activeTextEditor;
                if (editor && editor.document.languageId === 'markdown') {
                    uri = editor.document.uri;
                }
            }
            if (uri) {
                await vscode.commands.executeCommand('vscode.openWith', uri, 'MarkdownRealPreview.editor');
            } else {
                vscode.window.showWarningMessage('请先打开一个 .md 文件');
            }
        })
    );
}

export function deactivate() {}
