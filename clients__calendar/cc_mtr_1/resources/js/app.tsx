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
import './bootstrap';

import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) =>
        resolvePageComponent(
            `./Pages/${name}.tsx`,
            import.meta.glob('./Pages/**/*.tsx'),
        ),
    async setup({ el, App, props }) {
        await Promise.race([Promise.all([400,700,900].map(weight => document.fonts.load(weight + ' 16px ViolaEng'))), new Promise(resolve => setTimeout(resolve, 1500))]);
        const root = createRoot(el);

        root.render(<App {...props} />);
    },
    progress: {
        color: '#4B5563',
    },
});
