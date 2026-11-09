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
                        <div className="auth-logo-fallback" data-ui-copy="copy-5a686929ad3f">V</div>
                    )}
                    <h2 className="auth-title">{appSettings?.app_name || <span data-ui-copy="copy-25205dc729a2">{"Viola Calendar"}</span>}</h2>
                    <p className="auth-subtitle">{appSettings?.app_tagline || <span data-ui-copy="copy-40337dcaaf3a">{"Marketing and Technology Agency"}</span>}</p>
                </div>
                
                <div className="auth-content">
                    {children}
                </div>
            </div>
        </div>
    );
}
