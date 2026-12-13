import React, { useState } from 'react';
import { useOptionalSessionNavigation } from '../../hooks/useSessionNavigation';
import { ViolaClient, ClientFile } from '../../types';
import { ClientFolderCard } from './ClientFolderCard';
import { ClientDetailView } from './ClientDetailView';
import { FolderFilesView } from './FolderFilesView';
import { ClientInfoModal } from './ClientInfoModal';
import { FileDetailDrawer } from './FileDetailDrawer';
import { Search, Upload, Sparkles, X, FolderOpen, UserRoundPlus } from 'lucide-react';
import { VIOLA_CLIENTS } from '../../data/mockData';

import { BackIcon } from '../common/BackIcon';
interface UDriveViewProps {
  clients?: ViolaClient[];
  files: ClientFile[];
  onClose?: () => void;
  onUploadFile?: (newFile: ClientFile) => void;
  onUploadNewVersion?: (fileId: string, note: string) => void;
  onToggleArchive?: (fileId: string) => void;
  initialClientId?: string;
  initialFolderName?: string;
  onAddClient?: (client: ViolaClient) => void;
}

export const UDriveView: React.FC<UDriveViewProps> = ({
  clients = VIOLA_CLIENTS,
  files,
  onClose,
  onUploadFile,
  onUploadNewVersion,
  onToggleArchive,
  onAddClient,
  initialClientId,
  initialFolderName,
}) => {
  const [selectedClientId, setSelectedClientId] = useOptionalSessionNavigation('viola_udrive_client', initialClientId || null, clients.map(client => client.id));
  const [selectedFolderName, setSelectedFolderName] = useOptionalSessionNavigation('viola_udrive_folder', initialFolderName || null);
  const [selectedFile, setSelectedFile] = useState<ClientFile | null>(null);
  const [infoClient, setInfoClient] = useState<ViolaClient | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [targetUploadFolder, setTargetUploadFolder] = useState<string>('Brand Assets');
  const [showAddClientModal, setShowAddClientModal] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientIndustry, setNewClientIndustry] = useState('');

  // Selected client object
  const currentClient = clients.find((c) => c.id === selectedClientId) || null;

  // Filtered clients list
  const filteredClients = clients.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.industry.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAddClient = (event: React.FormEvent) => {
    event.preventDefault();
    const name = newClientName.trim();
    const industry = newClientIndustry.trim();
    if (!name || !industry) return;
    const newClient: ViolaClient = {
      id: `client_${Date.now()}`,
      name: name.toUpperCase(),
      industry,
      avatar: 'https://images.unsplash.com/photo-1557683316-973673baf926?auto=format&fit=crop&w=240&h=240&q=80',
      status: 'Onboarding',
      color: '#D4AF37',
      package: { summary: 'No deliverables yet', month: 'New Client' },
      metrics: { assetsCount: 0, activeDeliverables: 0 },
    };
    onAddClient?.(newClient);
    setNewClientName('');
    setNewClientIndustry('');
    setShowAddClientModal(false);
  };

  // Quick file upload handler
  const handleCreateMockUpload = (folder: string) => {
    if (!currentClient) return;
    const newFile: ClientFile = {
      id: `file_${Date.now()}`,
      clientId: currentClient.id,
      clientName: currentClient.name,
      folderName: folder,
      name: `Asset_${folder.replace(/\s+/g, '_')}_${Date.now().toString().slice(-4)}.png`,
      size: '4.8 MB',
      format: 'PNG',
      updatedAt: 'Just now',
      updatedBy: 'Alexandre Rivière',
      downloadUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
      thumbnailUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80',
      version: 'v1.0',
    };
    onUploadFile?.(newFile);
    setUploadModalOpen(false);
  };

  // 1. If currently inside a specific subfolder (e.g. "Posts", "Brand Assets")
  if (currentClient && selectedFolderName) {
    const clientFolderFiles = files.filter(
      (f) => f.clientId === currentClient.id && f.folderName.toLowerCase() === selectedFolderName.toLowerCase()
    );

    return (
      <div className="flex-1 h-full flex flex-col bg-zinc-50 dark:bg-[var(--ui-color-0345b83006,#0A0A0B)] overflow-hidden">
        <FolderFilesView
          client={currentClient}
          folderName={selectedFolderName}
          files={clientFolderFiles}
          onBack={() => setSelectedFolderName(null)}
          onSelectFile={(f) => setSelectedFile(f)}
          onOpenUpload={(folder) => {
            setTargetUploadFolder(folder);
            setUploadModalOpen(true);
          }}
          onToggleArchive={(id) => onToggleArchive?.(id)}
        />

        {selectedFile && (
          <FileDetailDrawer
            file={selectedFile}
            onClose={() => setSelectedFile(null)}
            onUploadNewVersion={(fileId, note) => {
              onUploadNewVersion?.(fileId, note);
              setSelectedFile(null);
            }}
            onToggleArchive={(fileId) => {
              onToggleArchive?.(fileId);
              setSelectedFile(null);
            }}
          />
        )}

        {uploadModalOpen && (
          <UploadSimpleModal
            folder={targetUploadFolder}
            clientName={currentClient.name}
            onClose={() => setUploadModalOpen(false)}
            onConfirm={() => handleCreateMockUpload(targetUploadFolder)}
          />
        )}
      </div>
    );
  }

  // 2. If currently viewing a specific client's root UDrive directory
  if (currentClient) {
    const clientFiles = files.filter((f) => f.clientId === currentClient.id);

    return (
      <div className="flex-1 h-full flex flex-col bg-zinc-50 dark:bg-[var(--ui-color-0345b83006,#0A0A0B)] overflow-hidden">
        <ClientDetailView
          client={currentClient}
          files={clientFiles}
          onBack={() => setSelectedClientId(null)}
          onOpenFolder={(folder) => setSelectedFolderName(folder)}
          onOpenInfo={() => setInfoClient(currentClient)}
          onOpenBrief={() => setSelectedFolderName('Brief')}
          onOpenUpload={(folder) => {
            setTargetUploadFolder(folder || 'Brand Assets');
            setUploadModalOpen(true);
          }}
        />

        {infoClient && (
          <ClientInfoModal
            client={infoClient}
            onClose={() => setInfoClient(null)}
          />
        )}

        {uploadModalOpen && (
          <UploadSimpleModal
            folder={targetUploadFolder}
            clientName={currentClient.name}
            onClose={() => setUploadModalOpen(false)}
            onConfirm={() => handleCreateMockUpload(targetUploadFolder)}
          />
        )}
      </div>
    );
  }

  // 3. Root directory: all client folders overview
  return (
    <div className="flex-1 h-full flex flex-col bg-zinc-50 dark:bg-[var(--ui-color-0345b83006,#0A0A0B)] overflow-hidden text-zinc-900 dark:text-white">
      {/* Top Bar */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-zinc-200 dark:border-white/10 bg-white/80 dark:bg-[var(--ui-color-544dcf9a77,#151515)]/90 backdrop-blur-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-300 hover:text-white hover:bg-violet-600 transition-all cursor-pointer"
              title="Close UDrive" data-ui-title="copy-428a1abfd8f4"
            >
              <BackIcon size={18} />
            </button>
          )}
        </div>

        {/* Search stays with the client controls and moves below the title on narrow screens. */}
        <div className="relative w-full sm:max-w-sm sm:flex-1 sm:mx-4">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search clients, industries, packages..."
            aria-label="Search clients"
            className="w-full pl-9 pr-9 py-2 rounded-xl bg-zinc-100 dark:bg-[var(--ui-color-a618fa4370,#1c1c1c)] border border-zinc-200 dark:border-white/10 text-xs text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-violet-500" data-ui-aria-label="copy-1b6b3365e76e" data-ui-placeholder="copy-7531cff4aa8c"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear client search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white text-xs"
             data-ui-copy="copy-1176354bfa1f" data-ui-aria-label="copy-4ee517a97872">
              ✕
            </button>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            onClick={() => setShowAddClientModal(true)}
            className="px-3.5 py-2 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-[var(--workspace-primary,#f4e8be)]/20 cursor-pointer whitespace-nowrap"
          >
            <UserRoundPlus size={14} />
            <span data-ui-copy="copy-a3c376a1e39b">Add New Client</span>
          </button>
        </div>
      </div>

      {/* Main Client Folders Grid - Responsive Web Grid (2 cols mobile, 3 cols tablet, 4 cols desktop) */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-28">
        <div className="max-w-7xl mx-auto w-full">
          {filteredClients.length === 0 ? (
            <div className="text-center py-16 text-zinc-400">
              <FolderOpen size={40} className="mx-auto mb-3 text-zinc-600" />
              <p className="font-semibold text-sm" data-ui-copy="copy-294ab5042529">No client folders found</p>
              <p className="text-xs text-zinc-500 mt-1" data-ui-copy="copy-8149f7a69c26">Try another search or select "All Clients"</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-4 lg:gap-6">
              {filteredClients.map((client) => {
                const count = files.filter((f) => f.clientId === client.id).length;
                return (
                  <ClientFolderCard
                    key={client.id}
                    client={client}
                    fileCount={count}
                    onOpen={() => setSelectedClientId(client.id)}
                    onOpenInfo={() => setInfoClient(client)}
                    onUpload={() => {
                      setSelectedClientId(client.id);
                      setTargetUploadFolder('Brand Assets');
                      setUploadModalOpen(true);
                    }}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {infoClient && (
        <ClientInfoModal
          client={infoClient}
          onClose={() => setInfoClient(null)}
        />
      )}
      {showAddClientModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setShowAddClientModal(false)}>
          <form onSubmit={handleAddClient} onClick={(event) => event.stopPropagation()} className="w-full max-w-md rounded-3xl border border-white/10 bg-[var(--ui-color-46b7ce0f65,#181818)] p-6 text-white shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold" data-ui-copy="copy-a3c376a1e39b">Add New Client</h2>
              <button type="button" onClick={() => setShowAddClientModal(false)} aria-label="Close" className="rounded-full p-2 text-zinc-400 hover:bg-white/10 hover:text-white" data-ui-aria-label="copy-7c918698a225"><X size={18} /></button>
            </div>
            <label className="mb-4 block text-xs font-semibold text-zinc-300"><span data-ui-copy="copy-b9355471caa3">Client name
              </span><input autoFocus value={newClientName} onChange={(event) => setNewClientName(event.target.value)} required className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-sm text-white outline-none focus:border-[var(--workspace-primary,#f4e8be)]/50" placeholder="e.g. North Star Studio" data-ui-placeholder="copy-f3a6aed4502c" />
            </label>
            <label className="block text-xs font-semibold text-zinc-300"><span data-ui-copy="copy-6df6aac5b4a3">Industry
              </span><input value={newClientIndustry} onChange={(event) => setNewClientIndustry(event.target.value)} required className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-sm text-white outline-none focus:border-[var(--workspace-primary,#f4e8be)]/50" placeholder="e.g. Hospitality" data-ui-placeholder="copy-80120d484e25" />
            </label>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddClientModal(false)} className="rounded-xl px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/5" data-ui-copy="copy-b97e4fa8b501">Cancel</button>
              <button type="submit" className="rounded-xl bg-[var(--workspace-primary,#f4e8be)] px-4 py-2 text-xs font-bold text-zinc-950" data-ui-copy="copy-ea821de410d7">Create client</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

// Internal upload modal helper
interface UploadSimpleModalProps {
  folder: string;
  clientName: string;
  onClose: () => void;
  onConfirm: () => void;
}

const UploadSimpleModal: React.FC<UploadSimpleModalProps> = ({
  folder,
  clientName,
  onClose,
  onConfirm,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-zinc-900 border border-white/15 rounded-3xl p-6 shadow-2xl text-white">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Upload size={20} className="text-violet-400" />
            <h3 className="text-lg font-bold"><span data-ui-copy="copy-83623cffa9c8">Upload to </span>{folder}</h3>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white p-1">
            <X size={18} />
          </button>
        </div>

        <p className="text-sm text-zinc-400 mb-5"><span data-ui-copy="copy-66bd2353b957">Attach creative vectors, high-res masters, or review documents to </span><span className="text-white font-medium">{clientName}</span>.
        </p>

        <div className="border-2 border-dashed border-white/20 hover:border-violet-400/60 rounded-2xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-colors bg-white/[0.02]">
          <Upload size={32} className="text-zinc-400 mb-2" />
          <p className="text-sm font-semibold text-zinc-200" data-ui-copy="copy-15dad9571bbf">Drag & drop files here</p>
          <p className="text-xs text-zinc-500 mt-1" data-ui-copy="copy-e577653a0159">PNG, JPG, SVG, MP4, PDF up to 500MB</p>
        </div>

        <div className="flex items-center justify-end gap-3 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-zinc-400 hover:text-white"
           data-ui-copy="copy-b97e4fa8b501">
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-violet-600 hover:bg-violet-500 text-white shadow-lg shadow-violet-600/30 transition-all cursor-pointer"
           data-ui-copy="copy-83524b808ff8">
            Confirm Upload
          </button>
        </div>
      </div>
    </div>
  );
};
