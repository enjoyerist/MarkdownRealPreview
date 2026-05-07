import * as vscode from 'vscode';
import * as path from 'path';

/**
 * 基于 Vditor 引擎的 Typora 风格 WYSIWYG Markdown 编辑器
 */

export class MdEditorProvider implements vscode.CustomTextEditorProvider {

    public static register(context: vscode.ExtensionContext): vscode.Disposable {
        return vscode.window.registerCustomEditorProvider(
            'MarkdownRealPreview.editor',
            new MdEditorProvider(context),
            {
                webviewOptions: { retainContextWhenHidden: true },
                supportsMultipleEditorsPerDocument: false,
            }
        );
    }

    constructor(private ctx: vscode.ExtensionContext) { }
    async resolveCustomTextEditor(
        document: vscode.TextDocument,
        webviewPanel: vscode.WebviewPanel,
        _token: vscode.CancellationToken
    ): Promise<void> {
        webviewPanel.webview.options = {
            enableScripts: true,
            localResourceRoots: [
                vscode.Uri.joinPath(this.ctx.extensionUri, 'media'),
                // ĺ…č®¸ĺŠ č˝˝ć–‡ćˇŁć‰€ĺś¨ç›®ĺ˝•çš„ĺ›ľç‰‡
                vscode.Uri.file(path.dirname(document.uri.fsPath)),
            ],
        };

        const wv = webviewPanel.webview;
        const extUri = this.ctx.extensionUri;

        // Vditor čµ„ćş
        const vditorCss  = wv.asWebviewUri(vscode.Uri.joinPath(extUri, 'media', 'vditor', 'index.css'));
        const vditorJs   = wv.asWebviewUri(vscode.Uri.joinPath(extUri, 'media', 'vditor', 'index.min.js'));
        const hlJs       = wv.asWebviewUri(vscode.Uri.joinPath(extUri, 'media', 'vditor', 'js', 'highlight.js', 'highlight.min.js'));
        const editorJs   = wv.asWebviewUri(vscode.Uri.joinPath(extUri, 'media', 'editor.js'));
        const editorCss  = wv.asWebviewUri(vscode.Uri.joinPath(extUri, 'media', 'editor.css'));
        const mdmdtCss   = wv.asWebviewUri(vscode.Uri.joinPath(extUri, 'media', 'mdmdt-dark.css'));

        // ć–‡ćˇŁć‰€ĺś¨ç›®ĺ˝•çš„ webview URIďĽç”¨äşŽĺ›ľç‰‡ç›¸ĺŻąč·Żĺľ„ďĽ‰
        const docDir = wv.asWebviewUri(vscode.Uri.file(path.dirname(document.uri.fsPath))).toString();

        webviewPanel.webview.html = this.getHtml(
            vditorCss, vditorJs, hlJs, editorCss, editorJs,
            mdmdtCss, docDir, document.getText()
        );

        // ===== ĺŹŚĺ‘ĺŚć­Ą =====
        const norm = (s: string) => s.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

        let applyingEdit = false;
        let lastSentText = norm(document.getText());

        // TextDocument ĺŹĺŚ– â†’ Webview
        const changeSub = vscode.workspace.onDidChangeTextDocument(e => {
            if (e.document.uri.toString() !== document.uri.toString()) return;
            if (applyingEdit) return;
            const text = e.document.getText();
            if (norm(text) === norm(lastSentText)) return;
            lastSentText = text;
            webviewPanel.webview.postMessage({ type: 'update', content: text });
        });

        // Webview çĽ–čľ‘ â†’ TextDocument
        let syncTimer: ReturnType<typeof setTimeout> | null = null;
        let pending: string | null = null;
        let lastAppliedText = norm(document.getText());

        webviewPanel.webview.onDidReceiveMessage(msg => {
            switch (msg.type) {
                case 'edit': {
                    pending = msg.content;
                    if (syncTimer) clearTimeout(syncTimer);
                    syncTimer = setTimeout(async () => {
                        if (pending == null) return;
                        const content = pending;
                        pending = null;
                        if (norm(content) === norm(lastAppliedText)) return;
                        lastAppliedText = content;
                        lastSentText = content;
                        applyingEdit = true;
                        const edit = new vscode.WorkspaceEdit();
                        const fullRange = new vscode.Range(
                            document.positionAt(0),
                            document.positionAt(document.getText().length)
                        );
                        edit.replace(document.uri, fullRange, content);
                        await vscode.workspace.applyEdit(edit);
                        applyingEdit = false;
                    }, 300);
                    break;
                }

                case 'ready':
                    lastSentText = norm(document.getText());
                    webviewPanel.webview.postMessage({
                        type: 'update',
                        content: lastSentText,
                    });
                    break;

            }
        });

        webviewPanel.onDidDispose(() => {
            changeSub.dispose();
            if (syncTimer) clearTimeout(syncTimer);
        });
    }

    private getHtml(
        vditorCss: vscode.Uri, vditorJs: vscode.Uri, hlJs: vscode.Uri,
        editorCss: vscode.Uri, editorJs: vscode.Uri,
        mdmdtCss: vscode.Uri, docDir: string, initialContent: string
    ): string {
        return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="stylesheet" href="${vditorCss}">
    <link rel="stylesheet" href="${mdmdtCss}">
    <link rel="stylesheet" href="${editorCss}">
</head>
<body>
    <div id="vditor"></div>

    <script src="${hlJs}"></script>
    <script src="${vditorJs}"></script>
    <script>
        window.__INITIAL_CONTENT__ = ${JSON.stringify(initialContent)};
        window.__DOC_DIR__ = ${JSON.stringify(docDir)};
        </script>
    <script src="${editorJs}"></script>
</body>
</html>`;
    }
}

