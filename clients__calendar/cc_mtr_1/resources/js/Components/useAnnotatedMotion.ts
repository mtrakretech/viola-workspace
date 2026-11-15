import { useEffect } from 'react';
import { observeArrival } from '../../../../../src/lib/observeArrival';
import '../../css/annotated-motion.css';
import '../../css/calendar-overlays.css';

const cards = '.workspace-dashboard .stat-card, .workspace-dashboard .dashboard-columns .task-card, .production-page-header, .production-client-header, .production-needs-editing-heading, .production-needs-editing-item, .production-client-card, .production-client-xam-item, .production-entry, .spaces-grid > .spaces-client-card, .task-workspace-heading, .task-filter-grid > label, .tasks-workspace-table tbody > tr, .task-mobile-list > article, .reports-hero, .reports-stat-card, .report-workspace-header, .production-report-filters, .production-report-metrics > div, .production-report-section > h2, .production-report-section tbody > tr, .production-report-client, .production-report-detail, .batch-task-modal .batch-task-shared > .form-group, .batch-task-modal .batch-task-row, .task-editor-modal .form-group, .date-popover';
export function useAnnotatedMotion(enabled: boolean, key: string) {
    useEffect(() => {
        if (!enabled) return;
        document.body.classList.add('annotated-motion', 'calendar-overlay-motion');
        const stop = observeArrival(document.body, cards + (key.split('?')[0] === '/clients-calendar/clients' ? ', .workspace-client-folder' : '') + (key.split('?')[0] === '/clients-calendar/users' ? ', .users-section-title, .users-empty, .users-approval-card, .users-directory-controls, .management-table-desktop tbody > tr, .management-mobile-card' : '') + (key.split('?')[0] === '/clients-calendar/roles' ? ', .management-page-header, .role-card' : ''));
        return () => { stop(); document.body.classList.remove('annotated-motion', 'calendar-overlay-motion'); };
    }, [enabled, key]);
}
