import { getClientPrimaryLogoUrl } from '@/lib/clientLogos';
import { Client } from '@/types';

export default function ClientPrimaryLogo({
    client,
    size = 'md',
    className = '',
    loading,
}: {
    client?: Client | null;
    size?: 'sm' | 'md' | 'lg';
    className?: string;
    loading?: 'eager' | 'lazy';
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
                    decoding="async"
                    loading={loading}
                />
            ) : (
                <span className="client-primary-logo-fallback">{fallback}</span>
            )}
        </div>
    );
}
