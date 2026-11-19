import React from 'react';
import { createRoot } from 'react-dom/client';
import { SatisfyingDeleteModal } from '../src/components/common/SatisfyingDeleteModal';
import './workspace-dialog-bridge.css';

type Options = { title: string; description: string; itemName?: string; confirmLabel?: string; onConfirm: () => Promise<void> };
let activeDialog: Promise<boolean> | null = null;
export function showWorkspaceDelete(options: Options): Promise<boolean> {
  if (activeDialog) return Promise.resolve(false);
  const result = new Promise<boolean>(resolve => {
    const mount = document.createElement('div');
    mount.className = 'report-workspace-delete';
    document.body.append(mount);
    const root = createRoot(mount);
    let confirmed = false, closed = false;
    const close = () => { if (closed) return; closed = true; root.unmount(); mount.remove(); resolve(confirmed); };
    root.render(<SatisfyingDeleteModal isOpen title={options.title} description={options.description} itemName={options.itemName} confirmLabel={options.confirmLabel} onClose={close} onConfirmDelete={async () => { await options.onConfirm(); confirmed = true; }} />);
  });
  activeDialog = result;
  void result.finally(() => { if (activeDialog === result) activeDialog = null; });
  return result;
}
Object.assign(window, { showWorkspaceDelete });
