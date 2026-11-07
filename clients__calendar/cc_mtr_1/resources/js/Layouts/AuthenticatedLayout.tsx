import { Link, router, usePage } from '@inertiajs/react';
import { PropsWithChildren, ReactNode, useState, useEffect } from 'react';
import { PageProps } from '@/types';
import Icon from '@/Components/Icon';

interface Props extends PropsWithChildren {
    header?: ReactNode;
    title?: string;
}

export default function AuthenticatedLayout({ children, header, title }: Props) {
    const { auth, appSettings, flash } = usePage<PageProps>().props;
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

    const mainNav: { name: string; href: string; icon: ReactNode; permission: string | null }[] = auth.isProductionOnly ? [] : [
        { name: 'Dashboard', href: '/clients-calendar/dashboard', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>, permission: null },
        { name: 'Calendar', href: '/clients-calendar/calendar', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>, permission: null },
        ...(!auth.isClient ? [{
            name: 'Tasks',
            href: '/clients-calendar/tasks',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 11 12 14 22 4"></polyline><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>,
            permission: null,
        }] : []),
    ];

    if (!auth.isClient && (auth.isSuperAdmin || auth.permissions.includes('view-production-team'))) {
        mainNav.push({ name: 'Production Team', href: '/clients-calendar/production-team', icon: <img className="sidebar-flaticon" src="/clients-calendar/icons/cam-recorder-flaticon.png" alt="" />, permission: 'view-production-team' });
    }

    const adminNav = auth.isClient || auth.isProductionOnly ? [] : [
        ...(auth.isSuperAdmin ? [{
            name: 'Reports',
            href: '/clients-calendar/reports',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18"></path><path d="M18 17V9"></path><path d="M13 17V5"></path><path d="M8 17v-3"></path></svg>,
            permission: null,
        }] : []),
        ...(auth.isSuperAdmin ? [{
            name: 'Activity Log',
            href: '/clients-calendar/activity-logs',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>,
            permission: null,
        }] : []),
        ...(auth.isSuperAdmin ? [{ name: 'Telegram', href: '/clients-calendar/settings/telegram', icon: <Icon name="send" />, permission: null }] : []),
        { name: 'Clients', href: '/clients-calendar/clients', icon: <img className="sidebar-flaticon" src="/clients-calendar/icons/briefcase-flaticon.png" alt="" />, permission: 'view-clients' },
        { name: 'Users', href: '/clients-calendar/users', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>, permission: 'view-users' },
        { name: 'Roles', href: '/clients-calendar/roles', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>, permission: 'view-roles' },
        { name: 'Settings', href: '/clients-calendar/settings', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>, permission: 'view-settings' },
    ];

    const hasPermission = (permission: string | null) => {
        if (!permission) return true;
        if (auth.isSuperAdmin) return true;
        return auth.permissions.includes(permission);
    };

    const userInitials = auth.user.name
        .split(' ')
        .map((n: string) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);

    const isActive = (href: string) =>
        currentPath === href || (currentPath.startsWith(href + '/') && !(href === '/clients-calendar/settings' && currentPath.startsWith('/clients-calendar/settings/telegram')));

    const filteredAdminNav = adminNav.filter(item => hasPermission(item.permission));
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
        <div className={`app-layout ${isCalendarRoute ? 'app-layout-calendar-focus' : ''}`}>
            {/* Mobile overlay */}
            <div
                className={`mobile-overlay ${sidebarOpen ? 'show' : ''}`}
                onClick={() => setSidebarOpen(false)}
            />

            {/* Sidebar */}
            <aside className={`sidebar ${sidebarOpen ? 'open' : ''} ${sidebarCollapsed ? 'collapsed' : ''} ${isCalendarRoute ? 'sidebar-calendar-focus' : ''}`}>
                <div className="sidebar-header">
                    {appSettings?.logo ? (
                        <img
                            src={appSettings.logo}
                            alt={appSettings.app_name || 'Viola'}
                            className="sidebar-logo"
                        />
                    ) : (
                        <div className="sidebar-logo-placeholder">V</div>
                    )}
                    <div className="sidebar-brand">
                        <h1>{appSettings?.app_name || 'Viola Calendar'}</h1>
                        <p>{appSettings?.app_tagline || 'Agency Calendar'}</p>
                    </div>
                </div>

                <nav className="sidebar-nav">
                    <div className="sidebar-section-label">Menu</div>
                    {mainNav.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`sidebar-nav-item ${isActive(item.href) ? 'active' : ''}`}
                            title={sidebarCollapsed ? item.name : undefined}
                        >
                            <span className="icon">{item.icon}</span>
                            <span className="sidebar-nav-text">{item.name}</span>
                        </Link>
                    ))}

                    {filteredAdminNav.length > 0 && (
                        <>
                            <div className="sidebar-section-label">Management</div>
                            {filteredAdminNav.map((item) => (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`sidebar-nav-item ${isActive(item.href) ? 'active' : ''}`}
                                    title={sidebarCollapsed ? item.name : undefined}
                                >
                                    <span className="icon">{item.icon}</span>
                                    <span className="sidebar-nav-text">{item.name}</span>
                                </Link>
                            ))}
                        </>
                    )}
                </nav>

                <div className="sidebar-footer">
                    <Link href="/clients-calendar/profile" className="sidebar-user">
                        <div className="sidebar-user-avatar">
                            {auth.user.avatar_url ? <img src={auth.user.avatar_url} alt={`${auth.user.name} profile`} /> : userInitials}
                        </div>
                        <div className="sidebar-user-info">
                            <div className="sidebar-user-name">{auth.user.name}</div>
                            <div className="sidebar-user-email">{auth.user.email}</div>
                        </div>
                    </Link>
                </div>
            </aside>

            {/* Main content */}
            <div className={`main-content ${sidebarCollapsed ? 'sidebar-collapsed' : ''} ${isCalendarRoute ? 'main-content-calendar-focus' : ''}`}>
                <header className={`topbar ${isCalendarRoute ? 'topbar-calendar-focus' : ''}`}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        <button
                            className="sidebar-toggle"
                            onClick={toggleSidebar}
                            aria-label="Toggle menu"
                        >
                            <Icon name={isMobileViewport ? (sidebarOpen ? 'close' : 'menu') : (sidebarCollapsed ? 'menu' : 'collapse')} />
                        </button>
                        <h2 className="topbar-title">{title || header}</h2>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <button type="button" onClick={signOut} disabled={signingOut} className="btn btn-ghost btn-sm"
                            style={{ color: 'var(--color-text-muted)' }}>
                            {signingOut ? 'Signing Out…' : 'Sign Out'}
                        </button>
                    </div>
                </header>

                <main className={`page-content ${isCalendarRoute ? 'page-content-calendar-focus' : ''}`}>
                    {children}
                </main>

                <footer className={`app-footer ${isCalendarRoute ? 'app-footer-calendar-focus' : ''}`}>
                    {footerText}
                </footer>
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
