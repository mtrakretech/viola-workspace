import { router } from '@inertiajs/react';
import FolderFloat from './react-bits/FolderFloat.jsx';
import ClientPrimaryLogo from './ClientPrimaryLogo';
import type { Client } from '@/types';

const categories = ['Brief', 'Logos', 'Fonts', 'Brand Assets', 'Video Outro', 'Notes', 'Links'] as const;
type Category = typeof categories[number];

export default function ClientFolderFloat({ client, assets, canDownload, open, onOpenChange }: {
    client: Client;
    assets: { id: number; category: string; name: string }[];
    canDownload: boolean;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const available = categories.filter(category => assets.some(asset => asset.category === category) ||
        (category === 'Brief' && client.description) || (category === 'Logos' && canDownload && client.main_logo_url));
    return <div className="client-registry-folder" data-open={open}>
        <FolderFloat label={client.name} sublabel={available.length ? `${available.length} categories` : 'No files available'}
            items={available} trigger="click" closeOnSelect physics={false}
            drift={0.5} controlledOpen={open} onOpenChange={onOpenChange} onSelect={(value: Category) => router.get(`/clients-calendar/clients/${client.id}`, { section: value })}
            folderColor="var(--client-folder-color)" frontColor="color-mix(in srgb,var(--client-folder-color) 45%,#202127)"
            paperColor="#f5f5f5" itemColor="#f5f5f5" itemTextColor="#18181b" labelColor="#f5f5f5"
            defaultOpen={false} className="client-registry-motion"
            width={200} height={148} radius={14} spread={100} lift={26} tilt={8} flapAngle={34}
            restAngle={16} openDuration={520} stagger={45} bounce={0.3} />
        <ClientPrimaryLogo client={client} className="client-registry-logo" loading="lazy" />
    </div>;
}
