import { getClientPrimaryLogoUrl } from '@/lib/clientLogos';
import { Client } from '@/types';

export default function ClientPrimaryLogo({
    client,
    size = 'md',
    className = '',
}: {
    client?: Client | null;
    size?: 'sm' | 'md' | 'lg';
    className?: string;
}) {
    const logoUrl = getClientPrimaryLogoUrl(client);
    const fallback = client?.name?.trim().charAt(0).toUpperCase() || 'C';

    return (
        <div className={['client-primary-logo', `client-primary-logo-${size}`, className].filter(Boolean).join(' ')}>
            {logoUrl ? (
                <img
                    src={logoUrl}
                    alt={client?.name || 'Client'}
                    className="client-primary-logo-image"
                    loading="lazy"
                    decoding="async"
                />
            ) : (
                <span className="client-primary-logo-fallback">{fallback}</span>
            )}
        </div>
    );
}
