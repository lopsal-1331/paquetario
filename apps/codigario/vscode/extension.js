const vscode = require('vscode');
const { spawn } = require('child_process');

exports.activate = (context) => {
  context.subscriptions.push(vscode.commands.registerCommand('codigario.open', async (uri) => {
    uri = uri?.fsPath ? uri : vscode.window.activeTextEditor?.document.uri || vscode.window.activeNotebookEditor?.notebook.uri;
    if (!uri || uri.scheme !== 'file') return vscode.window.showWarningMessage('Codigario: save the file first.');
    const doc = [...vscode.workspace.textDocuments, ...vscode.workspace.notebookDocuments].find((d) => d.uri.toString() === uri.toString());
    if (doc?.isDirty) await doc.save();
    const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; // VS Code sets it, and Codigario would start without a window
    const p = spawn(vscode.workspace.getConfiguration('codigario').get('command'), [uri.fsPath], { detached: true, stdio: 'ignore', env });
    p.on('error', (e) => vscode.window.showErrorMessage(`Codigario: ${e.message}`));
    p.unref();
  }));
};
