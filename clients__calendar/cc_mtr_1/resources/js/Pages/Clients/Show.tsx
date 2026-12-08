import axios from 'axios';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Client, PageProps } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import ClientPrimaryLogo from '@/Components/ClientPrimaryLogo';
import React, { useEffect, useRef, useState } from 'react';
import AssetViewer, { type ViewerItem } from '@/Components/AssetViewer';
import AssetThumb from '@/Components/AssetThumb';
import { mediaKind } from '@/lib/assetMedia';

interface ClientShowProps extends PageProps {
    client: Client;
    assets: ClientAsset[];
    canDownloadAssets: boolean;
}

export default function ClientShow({ client, assets, auth, canDownloadAssets }: ClientShowProps) {
    const requestedSection = new URL(usePage().url, window.location.origin).searchParams.get('section');
    const initialSection = CLIENT_SECTIONS.find(({ name }) => name === requestedSection)?.name ?? null;
    return <ClientFolder key={`${client.id}:${initialSection}`} initialSection={initialSection} authCanDownload={canDownloadAssets} client={client} assets={assets} canEdit={auth.isSuperAdmin} canUpload={auth.isSuperAdmin || auth.permissions.includes('workspace-assets-upload')} />;
}

import Icon, { type IconName } from '@/Components/Icon';


type ClientSection = 'Brief' | 'Logos' | 'Fonts' | 'Brand Assets' | 'Video Outro' | 'Notes' | 'Links';
type ClientAsset = { id: number; category: ClientSection; name: string; relative_path: string | null; is_entry: boolean; content?: string | null };
type PendingAsset = { file: File; relativePath: string };
type UploadItem = PendingAsset & { id: string; status: 'queued' | 'uploading' | 'saved' | 'error'; progress: number; error?: string; assetId?: number };

function UploadPreview({ file, name }: { file: File; name: string }) {
    const [url, setUrl] = useState('');
    useEffect(() => {
        if (!file.type.startsWith('image/')) return;
        const next = URL.createObjectURL(file);
        setUrl(next);
        return () => URL.revokeObjectURL(next);
    }, [file]);
    return url ? <img className="client-file-preview" src={url} alt={name} /> : <div className="client-file-placeholder"><Icon name="clipboard" size={24} /><span>{file.name.split('.').pop()?.toUpperCase() || 'FILE'}</span></div>;
}

function uploadId() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

async function readDroppedEntry(entry: FileSystemEntry): Promise<PendingAsset[]> {
    if (entry.isFile) {
        const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
        const path = entry.fullPath.slice(1);
        return [{ file, relativePath: path.includes('/') ? path : '' }];
    }
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    const files: PendingAsset[] = [];
    while (true) {
        const children = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
        if (!children.length) return files;
        for (const child of children) files.push(...await readDroppedEntry(child));
    }
}
const CLIENT_SECTIONS: { name: ClientSection; description: string; icon: IconName; color: string }[] = [
    { name: 'Brief', description: 'Strategy & Directives', icon: 'clipboard', color: '#e4ce92' },
    { name: 'Logos', description: 'Vectors & Marks', icon: 'image', color: '#f2a6be' },
    { name: 'Fonts', description: 'Typography & Glyphs', icon: 'text', color: '#a8c4fb' },
    { name: 'Brand Assets', description: 'Colors & Guidelines', icon: 'layers', color: '#90dabb' },
    { name: 'Video Outro', description: 'Video end cards', icon: 'film', color: '#c8b4fd' },
    { name: 'Notes', description: 'Client notes', icon: 'note', color: '#f1ce97' },
    { name: 'Links', description: 'Saved URLs', icon: 'link', color: '#a4dbeb' },
];

function ClientFolder({ initialSection, authCanDownload, client, assets, canEdit, canUpload }: { initialSection: ClientSection | null; authCanDownload: boolean; client: Client; assets: ClientAsset[]; canEdit: boolean; canUpload: boolean }) {
    const [showPrintSettings, setShowPrintSettings] = useState(false);
    const form = useForm({ print_primary_color: client.print_primary_color || '#0F3F35', print_accent_color: client.print_accent_color || '#FFD22E', print_reel_color: client.print_reel_color || '#FF3366', print_text_color: client.print_text_color || '#FFFFFF', main_logo: null as File | null, _method: 'put' });
    const [preview, setPreview] = useState<string | null>(null);
    const closeSettings = () => { setShowPrintSettings(false); form.clearErrors(); if (preview) URL.revokeObjectURL(preview); setPreview(null); };
    const openSettings = () => { form.setData({ print_primary_color: client.print_primary_color || '#0F3F35', print_accent_color: client.print_accent_color || '#FFD22E', print_reel_color: client.print_reel_color || '#FF3366', print_text_color: client.print_text_color || '#FFFFFF', main_logo: null, _method: 'put' }); setShowPrintSettings(true); };
    const section = initialSection;
    const setSection = (next: ClientSection | null) => {
        router.get(`/clients-calendar/clients/${client.id}`, next ? { section: next } : {});
    };
    const [uploadProgress, setUploadProgress] = useState<number | null>(null);
    const [uploadError, setUploadError] = useState('');
    const [deletingAsset, setDeletingAsset] = useState<number | null>(null);
    const [deleteError, setDeleteError] = useState('');
    const deleteAsset = async (asset: ClientAsset) => {
        if (deletingAsset !== null || !window.confirm(`Delete ${asset.name}?`)) return;
        setDeletingAsset(asset.id);
        setDeleteError('');
        try {
            const { data } = await axios.get('/clients-calendar/workspace/csrf', {
                headers: { Accept: 'application/json' }, timeout: 15000,
            });
            if (typeof data.token !== 'string' || !data.token) throw new Error('Missing session token');
            router.delete(`/clients-calendar/clients/${client.id}/assets/${asset.id}`, {
                headers: { 'X-CSRF-TOKEN': data.token },
                preserveScroll: true,
                onError: () => setDeleteError('Could not delete this asset. Please try again.'),
                onFinish: () => setDeletingAsset(null),
            });
        } catch {
            setDeleteError('Could not refresh your session. Please reload and try again.');
            setDeletingAsset(null);
        }
    };
    const [pending, setPending] = useState<UploadItem[]>([]);
    const uploading = useRef(false);
    const [readingDrop, setReadingDrop] = useState(false);
    const entry = useForm({ category: section, name: '', content: '' });
    const isEntryFolder = section === 'Notes' || section === 'Links';
    const chunkSize = 1024 * 1024;

    const queueAssets = (selected: PendingAsset[]) => {
        if (selected.length) setPending(current => [...current, ...selected.map(item => ({ ...item, id: uploadId(), status: 'queued' as const, progress: 0 }))]);
        setUploadError(selected.length ? '' : 'No files found in the selection.');
    };

    const queueFiles = (files: FileList) => {
        queueAssets(Array.from(files, file => ({ file, relativePath: file.webkitRelativePath || '' })));
    };

    const queueDrop = async (event: DragEvent) => {
        event.preventDefault();
        if (!canUpload || readingDrop || !event.dataTransfer) return;
        const files = Array.from(event.dataTransfer.files);
        const entries = Array.from(event.dataTransfer.items)
            .filter(item => item.kind === 'file')
            .map(item => ({ entry: item.webkitGetAsEntry?.(), file: item.getAsFile() }));
        setReadingDrop(true);
        try {
            const groups = entries.length
                ? await Promise.allSettled(entries.map(({ entry, file }) => entry ? readDroppedEntry(entry) : Promise.resolve(file ? [{ file, relativePath: '' }] : [])))
                : [{ status: 'fulfilled' as const, value: files.map(file => ({ file, relativePath: file.webkitRelativePath || '' })) }];
            queueAssets(groups.flatMap(group => group.status === 'fulfilled' ? group.value : []));
            if (groups.some(group => group.status === 'rejected')) setUploadError('Some folders could not be read. Add those folders again to retry.');
        } catch {
            setUploadError('Some folders could not be read. Select them again to retry.');
        } finally {
            setReadingDrop(false);
        }
    };

    useEffect(() => {
        if (!section || !canUpload || uploading.current) return;
        const batch = pending.filter(item => item.status === 'queued');
        if (!batch.length) return;
        uploading.current = true;
        setUploadProgress(0);
        const update = (id: string, values: Partial<UploadItem>) => setPending(current => current.map(item => item.id === id ? { ...item, ...values } : item));
        const run = async () => {
            let savedCount = 0;
            try {
                const { data: session } = await axios.get('/clients-calendar/workspace/csrf', { headers: { Accept: 'application/json' }, timeout: 15000 });
                if (!session.token) throw new Error('Session expired. Reload this page.');
                for (const item of batch) {
                    update(item.id, { status: 'uploading', error: undefined });
                    try {
                        if (!item.file.size) throw new Error('This file is empty. Choose a file with content.');
                        let assetId: number | undefined;
                        for (let offset = 0; offset < item.file.size; offset += chunkSize) {
                            const part = new FormData();
                            Object.entries({ transfer: item.id, category: section, name: item.file.name, size: item.file.size, offset }).forEach(([key, value]) => part.append(key, String(value)));
                            if (item.relativePath) part.append('relative_path', item.relativePath);
                            part.append('file', item.file.slice(offset, offset + chunkSize), 'chunk.bin');
                            let response;
                            for (let attempt = 0; attempt < 3; attempt++) {
                                try {
                                    response = await axios.post(`/clients-calendar/clients/${client.id}/assets`, part, {
                                        headers: { Accept: 'application/json', 'X-CSRF-TOKEN': session.token }, withXSRFToken: false, timeout: 60000,
                                    });
                                    break;
                                } catch (error) {
                                    if (attempt === 2 || !axios.isAxiosError(error) || (error.response && ![408,419,429,500,502,503,504].includes(error.response.status))) throw error;
                                    if (error.response?.status === 419) session.token = (await axios.get('/clients-calendar/workspace/csrf')).data.token;
                                    await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
                                }
                            }
                            const data = response?.data;
                            if (data?.received !== Math.min(item.file.size, offset + chunkSize)) throw new Error('The server did not confirm this upload.');
                            assetId = data.asset?.id;
                            update(item.id, { progress: Math.floor(data.received / item.file.size * 100) });
                        }
                        if (!assetId) throw new Error('The server did not confirm that this file was saved.');
                        update(item.id, { status: 'saved', progress: 100, assetId });
                        savedCount++;
                    } catch (error) {
                        const details = axios.isAxiosError(error) ? error.response?.data : null;
                        const message = details?.errors ? Object.values(details.errors).flat().join(' ') : details?.message;
                        update(item.id, { status: 'error', error: message || (error instanceof Error ? error.message : 'Upload failed. Try again.') });
                    }
                }
            } catch (error) {
                const message = error instanceof Error ? error.message : 'Unable to start uploads. Try again.';
                batch.forEach(item => update(item.id, { status: 'error', error: message }));
            } finally {
                uploading.current = false;
                setUploadProgress(null);
                if (savedCount) router.reload({ only: ['assets'], onError: () => setUploadError('Files were saved. Reload this folder to refresh the gallery.') });
            }
        };
        void run();
    }, [pending, section, canUpload, client.id]);

    useEffect(() => {
        if (!section || !canUpload) return;
        const paste = (event: ClipboardEvent) => {
            if ((event.target as HTMLElement).closest?.('textarea,input:not([type=file]),[contenteditable=true]')) return;
            const files = Array.from(event.clipboardData?.items || [])
                .filter(item => item.kind === 'file').map(item => item.getAsFile()).filter((file): file is File => Boolean(file));
            const selected = files.length ? files : Array.from(event.clipboardData?.files || []);
            if (!selected.length) return;
            event.preventDefault();
            queueAssets(selected.map(file => ({ file, relativePath: '' })));
        };
        const dragOver = (event: DragEvent) => {
            if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
        };
        const drop = (event: DragEvent) => {
            if (event.dataTransfer?.types.includes('Files')) void queueDrop(event);
        };
        document.addEventListener('paste', paste);
        document.addEventListener('dragover', dragOver);
        document.addEventListener('drop', drop);
        return () => {
            document.removeEventListener('paste', paste);
            document.removeEventListener('dragover', dragOver);
            document.removeEventListener('drop', drop);
        };
    }, [section, canUpload, readingDrop]);

    const selectFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.currentTarget.files?.length) queueFiles(event.currentTarget.files);
        event.currentTarget.value = '';
    };
    const uploadPanel = canUpload && section && <div className="client-folder-content client-upload-panel">
        <label className="client-upload-picker"><span>Choose files</span><input type="file" multiple onChange={selectFiles} /></label>
        <label className="client-upload-picker"><span>Add a folder</span><input type="file" {...{ webkitdirectory: '' }} multiple onChange={selectFiles} /></label>
        {readingDrop && <p role="status">Reading folders…</p>}
        {uploadProgress !== null && <p role="status">Saving files…</p>}
        {pending.some(item => item.status === 'saved') && <p role="status">{pending.filter(item => item.status === 'saved').length} {pending.filter(item => item.status === 'saved').length === 1 ? 'file saved.' : 'files saved.'}</p>}
        {uploadError && <p role="alert">{uploadError}</p>}
        <ul className="client-file-grid client-upload-queue" aria-label="Upload gallery">
            {pending.filter(item => !assets.some(asset => asset.id === item.assetId)).map(item => <li className="client-folder-content" key={item.id}>
                <UploadPreview file={item.file} name={item.relativePath || item.file.name} />
                <span className="client-file-name">{item.relativePath || item.file.name}</span>
                <span role="status">{item.status === 'queued' ? 'Waiting…' : item.status === 'uploading' ? `Uploading ${item.progress}%` : item.status === 'saved' ? 'Saved' : 'Failed'}</span>
                {item.status === 'uploading' && <progress aria-label={`Uploading ${item.file.name}`} value={item.progress} max={100} />}
                {item.error && <p role="alert">{item.error}</p>}
                {item.status === 'error' && <button className="btn btn-secondary" type="button" onClick={() => setPending(current => current.map(row => row.id === item.id ? { ...row, status: 'queued', error: undefined } : row))}>Retry</button>}
                {item.status === 'error' && <button className="btn btn-ghost" type="button" aria-label={`Remove ${item.file.name}`} onClick={() => setPending(current => current.filter(row => row.id !== item.id))}>Remove</button>}
            </li>)}
        </ul>
    </div>;

    const [assetSearch, setAssetSearch] = useState('');
    const sectionAssets = assets.filter(asset => asset.category === section);
    const canDownload = authCanDownload;
    const saveFile = (event: React.MouseEvent<HTMLAnchorElement>, filename: string) => {
        const host = window.parent as Window & { __violaSaveUrl?: (url: string, name: string) => Promise<void> };
        if (document.referrer && new URL(document.referrer).origin !== window.location.origin) return;
        if (!host.__violaSaveUrl) return;
        event.preventDefault();
        void host.__violaSaveUrl(event.currentTarget.href, filename).catch(() => window.alert('Download failed. Please try again.'));
    };
    const visibleAssets = sectionAssets.filter(asset => !assetSearch || (asset.name + ' ' + (asset.relative_path || '')).toLowerCase().includes(assetSearch.toLowerCase().replace(/^\./, '')));
    const [viewerId, setViewerId] = useState<number | null>(null);
    const viewerItems: ViewerItem[] = canDownload ? visibleAssets.filter(asset => !asset.is_entry && mediaKind(asset.name)).map(asset => ({
        id: asset.id, name: asset.relative_path || asset.name, kind: mediaKind(asset.name)!,
        src: `/clients-calendar/clients/${client.id}/assets/${asset.id}/media`, downloadUrl: `/clients-calendar/clients/${client.id}/assets/${asset.id}`,
    })) : [];
    const viewerIndex = viewerId === null ? -1 : viewerItems.findIndex(item => item.id === viewerId);
    const fileLink = (url: string, name: string, filename: string, hideName = false) => canDownload ? (
        <a className="client-download-card" href={url} target="_top" aria-label={`Download ${name}`} onClick={event => saveFile(event, filename)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>
            <span className={hideName ? 'client-image-filename' : undefined}>{name}</span>
        </a>
    ) : <span className={hideName ? 'client-image-filename' : undefined}>{name}</span>;

    return <AuthenticatedLayout title={client.name} chrome={false}>
        <Head title={client.name} />
        <div className="client-folder-view">
            <div className="client-folder-breadcrumb">
                <Link className="viola-back" href="/clients-calendar/clients" aria-label="Back to client folders" data-ui-aria-label="copy-e77cce15b727"><Icon name="chevron-left" size={20} strokeWidth={1.75} /></Link>
                <Link href="/clients-calendar/clients">Clients</Link><span data-ui-copy="copy-34fe6b0fe94c">›</span>
                {section ? <><button type="button" onClick={() => setSection(null)}>{client.name}</button><span data-ui-copy="copy-34fe6b0fe94c">›</span><strong>{section}</strong></> : <strong>{client.name}</strong>}
            </div>
            {section ? <section className="client-folder-section" tabIndex={0}>
                <header className="client-assets-heading"><div><h1>{section}</h1><p>{sectionAssets.length} {isEntryFolder ? (sectionAssets.length === 1 ? 'item' : 'items') : (sectionAssets.length === 1 ? 'file' : 'files')}</p></div></header>
                {deleteError && <p role="alert">{deleteError}</p>}
                {section === 'Logos' && client.main_logo_url ? <div className="client-folder-content"><img className="client-folder-saved-logo" src={client.main_logo_url} alt={`${client.name} logo`} />{fileLink(`/clients-calendar/clients/${client.id}/assets/original-logo`, `${client.name} main logo`, client.main_logo_path?.split('/').pop() || `${client.name} logo`)}</div>
                    : section === 'Brief' && client.description ? <div className="client-folder-content"><p className="client-folder-description">{client.description}</p></div>
                    : !assets.some(asset => asset.category === section) && <div className="client-folder-empty">{isEntryFolder ? `No ${section.toLowerCase()} yet.` : 'No files added yet.'}</div>}
                <label className="client-asset-search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" /></svg><input type="search" aria-label="Search files by name or extension" placeholder="Search files · png, pdf…" value={assetSearch} onChange={event => setAssetSearch(event.target.value)} /></label>
                <ul className={`client-file-grid${isEntryFolder ? ' client-entry-grid' : ''}`}>{visibleAssets.map(asset => {
                    const url = `/clients-calendar/clients/${client.id}/assets/${asset.id}`;
                    const kind = mediaKind(asset.name);
                    const image = kind === 'image';
                    return <li className="client-folder-content" key={asset.id}>
                        {asset.is_entry ? <div className="client-saved-entry">
                            {section === 'Links' && asset.content
                                ? <a href={asset.content} target="_blank" rel="noopener noreferrer">{asset.name}</a>
                                : <strong>{asset.name}</strong>}
                            {section === 'Notes' && asset.content && <p>{asset.content}</p>}
                        </div> : <>
                            {kind && canDownload ? <button type="button" className="client-asset-open" aria-label={`Preview ${asset.relative_path || asset.name}`} onClick={() => setViewerId(asset.id)}><AssetThumb kind={kind} src={`${url}/media`} name={asset.name} /></button> : <div className="client-file-placeholder" aria-hidden="true"><Icon name="clipboard" size={32} /><span>{asset.name.split('.').pop()?.toUpperCase()}</span></div>}
                            {!image && <span className="client-document-name">{asset.relative_path || asset.name}</span>}
                        </>}
                        <div className="client-asset-actions">
                        {!asset.is_entry && fileLink(url, asset.relative_path || asset.name, asset.name, true)}
                        {canEdit && <button aria-label={`Delete ${asset.name}`} title="Delete" className="btn btn-ghost client-asset-delete" type="button" disabled={deletingAsset !== null} onClick={() => void deleteAsset(asset)}><Icon name="trash" size={18} /></button>}
                        </div>
                    </li>;
                })}</ul>
                {canUpload && isEntryFolder && <form className="client-folder-content client-entry-form" onSubmit={event => {
                    event.preventDefault();
                    entry.post(`/clients-calendar/clients/${client.id}/assets/entries`, { preserveScroll: true, onSuccess: () => entry.reset('name', 'content') });
                }}>
                    <label>{section === 'Links' ? 'Note (optional)' : 'Title'}<input className="form-input" value={entry.data.name} onChange={event => entry.setData('name', event.target.value)} maxLength={255} required={section !== 'Links'} /></label>
                    {section === 'Notes'
                        ? <label>Note<textarea className="form-input" rows={4} value={entry.data.content} onChange={event => entry.setData('content', event.target.value)} maxLength={10000} required /></label>
                        : <label>URL<input className="form-input" type="url" value={entry.data.content} onChange={event => entry.setData('content', event.target.value)} maxLength={2048} required /></label>}
                    {Object.values(entry.errors).map((message, index) => <p key={index} role="alert">{message}</p>)}
                    <button type="submit" className="btn btn-primary" disabled={entry.processing}>{section === 'Notes' ? 'Add note' : 'Add link'}</button>
                </form>}
                {uploadPanel}
            </section> : <>
                <div className="client-folder-overview">
                    <ClientPrimaryLogo client={client} className="client-folder-overview-logo" />
                    <div><h1>{client.name}</h1><p>{client.is_active ? <span data-ui-copy="copy-8a8ff03698b8">{"Active client"}</span> : <span data-ui-copy="copy-17ec1e48b8a2">{"Inactive client"}</span>}</p></div>{canEdit && <button type="button" className="client-print-settings-open" onClick={openSettings} aria-label="Print settings" title="Print settings"><Icon name="printer" size={20} /></button>}
                </div>
                <div className="client-subfolder-grid">
                    {CLIENT_SECTIONS.map(item => <div className="client-subfolder-item" key={item.name}><button type="button" className="client-subfolder" aria-label={item.name} title={item.name} onClick={() => setSection(item.name)}>
                        <svg className="client-folder-shape" viewBox="0 0 320 224" aria-hidden="true" preserveAspectRatio="xMidYMid meet"><path d="M 18 54 C 18 42 27 32 40 32 L 108 32 C 117 32 123 36 129 43 L 140 55 C 144 60 149 62 156 62 L 280 62 C 293 62 302 71 302 84 L 302 188 C 302 201 293 210 280 210 L 40 210 C 27 210 18 201 18 188 Z" /></svg><span className="client-subfolder-icon" style={{ color: item.color }}><Icon name={item.icon} size={20} /></span>

                    </button><span className="client-subfolder-name">{item.name}</span></div>)}
                </div>
            </>}
        </div>
        {viewerIndex >= 0 && <AssetViewer items={viewerItems} index={viewerIndex} onChange={next => setViewerId(viewerItems[next].id)} onClose={() => setViewerId(null)} onDownload={(event, item) => saveFile(event, item.name.split("/").pop() || item.name)} />}
        {showPrintSettings && <div className="modal-backdrop" onClick={closeSettings}><div className="modal client-profile-print-modal" role="dialog" aria-modal="true" aria-labelledby="client-print-title" onClick={event => event.stopPropagation()}>
            <header className="client-print-modal-heading"><span><Icon name="printer" size={20} /></span><div><h2 id="client-print-title" data-ui-copy="copy-7bc60f8b96eb">Print settings</h2><p>Portrait calendar</p></div><button type="button" className="client-editor-close" aria-label="Close print settings" onClick={closeSettings}><Icon name="close" size={17} /></button></header>
            <form onSubmit={event => { event.preventDefault(); form.post(`/clients-calendar/clients/${client.id}`, { forceFormData: true, preserveScroll: true, onSuccess: closeSettings }); }}>
                <div className="client-print-profile-logo">{(preview || client.main_logo_url) && <img src={preview || client.main_logo_url || ''} alt="Client logo preview" />}<div><strong data-ui-copy="copy-792a0b48e826">Main client logo</strong><small data-ui-copy="copy-7463e54b4ae4">Used in the portrait print header.</small><input type="file" aria-label="Main client logo" accept="image/jpeg,image/png,image/gif,image/svg+xml,image/webp" onChange={event => { const file = event.target.files?.[0] || null; if (preview) URL.revokeObjectURL(preview); setPreview(file ? URL.createObjectURL(file) : null); form.setData('main_logo', file); }} data-ui-aria-label="copy-69e8d5a8e2b1" /></div></div>
                <div className="client-print-color-grid">{([{ key: 'print_primary_color', label: 'Main dark color' }, { key: 'print_accent_color', label: 'Month and post color' }, { key: 'print_reel_color', label: 'Reel marker color' }, { key: 'print_text_color', label: 'Text color' }] as const).map(({ key, label }) => <label className="client-print-color-field" key={key}><span className="client-print-color-label">{label}</span><span className="client-print-color-control"><input type="color" aria-label={`${label} picker`} value={/^#[0-9a-f]{6}$/i.test(form.data[key]) ? form.data[key] : '#000000'} onChange={event => form.setData(key, event.target.value.toUpperCase())} /><input className="form-input" aria-label={label} value={form.data[key]} maxLength={7} pattern="#[0-9A-Fa-f]{6}" required onChange={event => form.setData(key, event.target.value.toUpperCase())} /></span>{form.errors[key] && <span className="form-error">{form.errors[key]}</span>}</label>)}</div>
                {Object.values(form.errors).length > 0 && <div className="form-error" role="alert">{Object.values(form.errors).map((error, index) => <p key={index}>{error}</p>)}</div>}
                <div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={closeSettings} disabled={form.processing} data-ui-copy="copy-bbd6cebeb81e">Cancel</button><button className="btn btn-primary" type="submit" disabled={form.processing}>{form.processing ? <span data-ui-copy="copy-e705f2eb28f1">{"Saving..."}</span> : <span data-ui-copy="copy-a8b5ff2d3ccf">{"Save changes"}</span>}</button></div>
            </form>
        </div></div>}
    </AuthenticatedLayout>;
}
