import React from 'react';
import { createRoot } from 'react-dom/client';
import { SatisfyingDeleteModal } from '../src/components/common/SatisfyingDeleteModal';

/** Mount the Workspace confirmation inside the standalone report application. */
export function confirmReportDeletion(options: { itemName: string; description: string; onDelete: () => Promise<void> }): Promise<boolean> {
  return new Promise(resolve => {
    const mount = document.createElement('div');
    mount.className = 'report-workspace-delete';
    document.body.append(mount);
    const root = createRoot(mount);
    let confirmed = false;
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      root.unmount();
      mount.remove();
      resolve(confirmed);
    };
    root.render(<SatisfyingDeleteModal isOpen title="Delete client?" itemName={options.itemName} description={options.description} onClose={close} onConfirmDelete={async () => { await options.onDelete(); confirmed = true; }} />);
  });
}
