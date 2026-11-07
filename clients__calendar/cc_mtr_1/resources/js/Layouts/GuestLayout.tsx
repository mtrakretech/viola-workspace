import { usePage } from '@inertiajs/react';
import { PropsWithChildren } from 'react';
import { PageProps } from '@/types';

export default function Guest({ children }: PropsWithChildren) {
    const { appSettings } = usePage<PageProps>().props;

    return (
        <div className="auth-wrapper">
            <div className="auth-background">
                <div className="auth-glow auth-glow-1"></div>
                <div className="auth-glow auth-glow-2"></div>
            </div>
            
            <div className="auth-container">
                <div className="auth-header">
                    {appSettings?.logo ? (
                        <img
                            src={appSettings.logo}
                            alt={appSettings.app_name || 'Viola'}
                            className="auth-logo-img"
                        />
                    ) : (
                        <div className="auth-logo-fallback">V</div>
                    )}
                    <h2 className="auth-title">{appSettings?.app_name || 'Viola Calendar'}</h2>
                    <p className="auth-subtitle">{appSettings?.app_tagline || 'Marketing and Technology Agency'}</p>
                </div>
                
                <div className="auth-content">
                    {children}
                </div>
            </div>
        </div>
    );
}
