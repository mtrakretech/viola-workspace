import './escapeCancel';
import '../css/app.css';
import '../css/production-team.css';
import '../css/client-filters.css';
import '../css/auth-refresh.css';
import '../css/mobile-layouts.css';
import '../css/workspaces.css';
import '../css/responsive-refresh.css';
import '../css/calendar-toolbar.css';
import '../css/telegram-settings.css';
import '../css/workspace-dashboard.css';
import '../css/workspace-clients.css';
import '../css/workspace-controls.css';
import '../css/workspace-refinements.css';
import '../css/workspace-motion.css';
import './bootstrap';

import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';
const pages = import.meta.glob('./Pages/**/*.tsx');

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) =>
        resolvePageComponent(
            `./Pages/${name}.tsx`,
            pages,
        ),
    async setup({ el, App, props }) {
        void Promise.all([400, 600, 700, 800, 900].map(weight => document.fonts.load(`${weight} 16px "Viola Eng"`))).catch(() => {});
        const root = createRoot(el);

        root.render(<App {...props} />);
        if (props.initialPage.component !== 'ProductionTeam/Index') {
            const preloadProduction = () => { void pages['./Pages/ProductionTeam/Index.tsx']?.().catch(() => {}); };
            if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(preloadProduction, { timeout: 5000 });
            else setTimeout(preloadProduction, 1000);
        }
    },
    progress: {
        color: '#575757',
    },
});
