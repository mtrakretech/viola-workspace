import { getClientPrimaryLogoUrl } from '@/lib/clientLogos';
import { Client } from '@/types';

export default function ClientLogoSet({
    client,
    size = 'md',
    className = '',
}: {
    client?: Client | null;
    size?: 'sm' | 'md' | 'lg';
    className?: string;
}) {
    const logoUrl = getClientPrimaryLogoUrl(client);
    return <div className={['client-logo-set', `client-logo-set-${size}`, className].filter(Boolean).join(' ')}>
        <div className="client-logo-set-item" title="Main client logo">
            {logoUrl ? <img src={logoUrl} alt={`${client?.name || 'Client'} logo`} className="client-logo-set-image" /> : <span className="client-logo-set-fallback">{client?.name?.slice(0, 2).toUpperCase() || 'CL'}</span>}
        </div>
    </div>;
}
