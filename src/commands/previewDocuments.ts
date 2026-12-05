import * as vscode from "vscode";

// Content-provider documents are read-only, so previews never appear as unsaved editors.
const SCHEME = "agent-gateway-preview";
const contents = new Map<string, string>();
let registration: vscode.Disposable | undefined;
let next = 0;

/** A read-only document URI with the given text; `name` sets the language by extension. */
export function previewUri(name: string, content: string): vscode.Uri {
  registration ??= vscode.Disposable.from(
    vscode.workspace.registerTextDocumentContentProvider(SCHEME, {
      provideTextDocumentContent: (uri) => contents.get(uri.toString()) ?? "",
    }),
    vscode.workspace.onDidCloseTextDocument((doc) => {
      if (doc.uri.scheme === SCHEME) {
        contents.delete(doc.uri.toString());
      }
    }),
  );
  next += 1;
  const uri = vscode.Uri.from({ scheme: SCHEME, path: `/${next}/${name}` });
  contents.set(uri.toString(), content);
  return uri;
}

/** Text of a preview document; used by tests. */
export function previewText(uri: vscode.Uri): string | undefined {
  return contents.get(uri.toString());
}
