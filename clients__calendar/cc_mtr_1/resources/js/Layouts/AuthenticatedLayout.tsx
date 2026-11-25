import { Link, router, usePage } from '@inertiajs/react';
import { PropsWithChildren, ReactNode, useState, useEffect } from 'react';
import { PageProps } from '@/types';
import Icon from '@/Components/Icon';
import { useAnnotatedMotion } from '@/Components/useAnnotatedMotion';

interface Props extends PropsWithChildren {
    header?: ReactNode;
    title?: string;
    chrome?: boolean;
}

export default function AuthenticatedLayout({ children, header, title, chrome = true }: Props) {
    useEffect(() => {
        const positions = new WeakMap<EventTarget, number>();
        const scroll = (event: Event) => {
            const target = event.target as Document | Element;
            const element = target.nodeType === 9 ? (target as Document).scrollingElement : target as Element;
            if (!element) return;
            const y = element.scrollTop;
            const previous = positions.get(target) || 0;
            if (Math.abs(y - previous) < 4) return;
            positions.set(target, y);
            window.parent.postMessage({ type: 'viola:header-scroll', hidden: y > 16 && y > previous }, window.location.origin);
        };
        document.addEventListener('scroll', scroll, true);
        return () => document.removeEventListener('scroll', scroll, true);
    }, []);
    useEffect(() => {
        const notify = () => window.parent.postMessage({ type: 'viola:account-editor', open: Boolean(document.querySelector('.workspace-user-modal')) }, window.location.origin);
        const observer = new MutationObserver(notify);
        observer.observe(document.body, { childList: true, subtree: true });
        notify();
        return () => { observer.disconnect(); window.parent.postMessage({ type: 'viola:account-editor', open: false }, window.location.origin); };
    }, []);
    const { auth, appSettings, flash } = usePage<PageProps>().props;
    const workspaceUrl = usePage().url;
    useAnnotatedMotion(/^\/clients-calendar\/(clients(?:\?|$)|users(?:\?|$)|roles(?:\?|$)|dashboard(?:\?|$)|production-team(?:\/|\?|$)|tasks(?:\?|$)|reports(?:\/|\?|$)|spaces(?:\?|$)|calendar(?:\?|$))/.test(workspaceUrl), workspaceUrl);
    useEffect(() => {
        const path = new URL(workspaceUrl, window.location.origin);
        if (!path.pathname.startsWith('/clients-calendar/')) return;
        try { sessionStorage.setItem('viola_calendar_current_path', path.pathname + path.search + path.hash); } catch {}
    }, [workspaceUrl]);

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [signingOut, setSigningOut] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
        if (typeof window === 'undefined') {
            return false;
        }

        const savedState = window.localStorage.getItem('sidebar-collapsed') === 'true';
        const isCalendar = window.location.pathname.startsWith('/clients-calendar/calendar');

        if (isCalendar) {
            return window.innerWidth > 1024;
        }

        return savedState;
    });
    const [showToast, setShowToast] = useState(false);
    const [toastMessage, setToastMessage] = useState('');
    const [toastType, setToastType] = useState<'success' | 'error'>('success');

    const currentPath = window.location.pathname;
    const isCalendarRoute = currentPath.startsWith('/clients-calendar/calendar');
    const isEmbeddedDashboard = currentPath === '/clients-calendar/dashboard' && window.self !== window.top;
    const isEmbeddedActivityLog = (currentPath === '/clients-calendar/activity-logs' || currentPath === '/clients-calendar/settings/telegram' || currentPath === '/clients-calendar/users' || currentPath === '/clients-calendar/roles' || currentPath === '/clients-calendar/settings') && window.self !== window.top;
    const isEmbeddedClients = /^\/clients-calendar\/clients(?:\/|$)/.test(currentPath) && window.self !== window.top;
    const currentYear = new Date().getFullYear();
    const footerText = resolveFooterText(appSettings?.footer_text, currentYear);

    useEffect(() => {
        if (flash?.success) {
            setToastMessage(flash.success);
            setToastType('success');
            setShowToast(true);
            setTimeout(() => setShowToast(false), 3000);
        }
        if (flash?.error) {
            setToastMessage(flash.error);
            setToastType('error');
            setShowToast(true);
            setTimeout(() => setShowToast(false), 4000);
        }
    }, [flash]);

    // Close sidebar on navigation
    useEffect(() => {
        setSidebarOpen(false);
    }, [currentPath]);

    useEffect(() => {
        const savedState = window.localStorage.getItem('sidebar-collapsed') === 'true';

        if (isCalendarRoute) {
            setSidebarCollapsed(window.innerWidth > 1024);
            return;
        }

        setSidebarCollapsed(savedState);
    }, [isCalendarRoute, currentPath]);

    useEffect(() => {
        if (!isCalendarRoute) {
            window.localStorage.setItem('sidebar-collapsed', sidebarCollapsed ? 'true' : 'false');
        }
    }, [sidebarCollapsed, isCalendarRoute]);

    useEffect(() => {
        const handleResize = () => {
            if (isCalendarRoute) {
                setSidebarCollapsed(window.innerWidth > 1024);
            }
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [isCalendarRoute]);

    const userInitials = auth.user.name
        .split(' ')
        .map((n: string) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);

    const isMobileViewport = typeof window !== 'undefined' && window.innerWidth <= 1024;

    const toggleSidebar = () => {
        if (window.innerWidth <= 1024) {
            setSidebarOpen(value => !value);
            return;
        }

        setSidebarCollapsed(value => !value);
    };

    const signOut = () => {
        if (signingOut) return;
        setSigningOut(true);
        if (window.parent !== window) {
            window.parent.postMessage({ type: 'viola:signout' }, window.location.origin);
            return;
        }
        router.post('/clients-calendar/logout', {}, { onFinish: () => setSigningOut(false) });
    };

    return (
        <div className={`app-layout ${isCalendarRoute ? 'app-layout-calendar-focus' : ''} ${window.self !== window.top ? 'workspace-embedded-layout' : ''} ${window.self !== window.top && /^\/clients-calendar\/(calendar|production-team|tasks|reports)(\/|$)/.test(currentPath) ? 'embedded-work-area' : ''} ${isEmbeddedDashboard ? 'embedded-dashboard-layout' : ''} ${isEmbeddedClients ? 'embedded-clients-layout' : ''} ${isEmbeddedActivityLog ? 'embedded-activity-layout' : ''}`}>
            {/* Mobile overlay */}
            {chrome && <div
                className={`mobile-overlay ${sidebarOpen ? 'show' : ''}`}
                onClick={() => setSidebarOpen(false)}
            />}

            {/* Sidebar */}
            {chrome && <aside className={`sidebar ${sidebarOpen ? 'open' : ''} ${sidebarCollapsed ? 'collapsed' : ''} ${isCalendarRoute ? 'sidebar-calendar-focus' : ''}`}>
                <div className="sidebar-header">
                    {appSettings?.logo ? (
                        <img
                            src={appSettings.logo}
                            alt={appSettings.app_name || 'Viola'}
                            className="sidebar-logo"
                        />
                    ) : (
                        <div className="sidebar-logo-placeholder" data-ui-copy="copy-5187baef3e12">V</div>
                    )}
                    <div className="sidebar-brand">
                        <h1>{appSettings?.app_name || <span data-ui-copy="copy-f357a3099880">{"Viola Calendar"}</span>}</h1>
                        <p>{appSettings?.app_tagline || <span data-ui-copy="copy-7345c85323f2">{"Agency Calendar"}</span>}</p>
                    </div>
                </div>

                <div className="sidebar-footer">
                    <div className="sidebar-user">
                        <div className="sidebar-user-avatar">
                            {auth.user.avatar_url ? <img src={auth.user.avatar_url} alt={`${auth.user.name} profile`} /> : userInitials}
                        </div>
                        <div className="sidebar-user-info">
                            <div className="sidebar-user-name">{auth.user.name}</div>
                            <div className="sidebar-user-email">{auth.user.email}</div>
                        </div>
                    </div>
                </div>
            </aside>}

            {/* Main content */}
            <div style={chrome ? undefined : { marginLeft: 0, width: "100%", minWidth: 0 }} className={`main-content ${sidebarCollapsed ? 'sidebar-collapsed' : ''} ${isCalendarRoute ? 'main-content-calendar-focus' : ''}`}>
                {chrome && <header className={`topbar ${isCalendarRoute ? 'topbar-calendar-focus' : ''}`}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        <button
                            className="sidebar-toggle"
                            onClick={toggleSidebar}
                            aria-label="Toggle menu" data-ui-aria-label="copy-2544b1f456e5"
                        >
                            <Icon name={isMobileViewport ? (sidebarOpen ? 'close' : 'menu') : (sidebarCollapsed ? 'menu' : 'collapse')} />
                        </button>
                        <h2 className="topbar-title">{title || header}</h2>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {title !== 'Spaces' && <button type="button" onClick={signOut} disabled={signingOut} className="btn btn-ghost btn-sm"
                            style={{ color: 'var(--color-text-muted)' }}>
                            {signingOut ? <span data-ui-copy="copy-737521a8b49c">{"Signing Out…"}</span> : <span data-ui-copy="copy-a65788214c8a">{"Sign Out"}</span>}
                        </button>}
                    </div>
                </header>}

                <main className={`page-content ${isCalendarRoute ? 'page-content-calendar-focus' : ''}`}>
                    {children}
                </main>

                {chrome && !currentPath.startsWith('/clients-calendar/spaces') && <footer className={`app-footer ${isCalendarRoute ? 'app-footer-calendar-focus' : ''}`}>
                    {footerText}
                </footer>}
            </div>

            {/* Toast */}
            {showToast && (
                <div className={`toast ${toastType === 'success' ? 'toast-success' : 'toast-error'}`}>
                    <Icon name={toastType === 'success' ? 'check' : 'close'} /> {toastMessage}
                </div>
            )}
        </div>
    );
}

function resolveFooterText(value: string | undefined, currentYear: number) {
    const template = value || '© {year} Viola Marketing and Technology Agency. All rights reserved.';

    return template
        .replace(/\{year\}/gi, String(currentYear))
        .replace(/\b2026\b/g, String(currentYear));
}
