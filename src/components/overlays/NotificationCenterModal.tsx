import { useOverlayArrival } from './useOverlayArrival';
import React, { useEffect, useState } from 'react';
import { DeviceAlerts, type useDeviceAlerts } from './DeviceAlerts';
import { ViolaNotification } from '../../types';
import { 
  Bell, 
  MessageSquare, 
  CalendarDays, 
  CheckCheck,
  X,
} from 'lucide-react';

const PAGE_SIZE = 5;

interface NotificationCenterModalProps {
  footer?: React.ReactNode;
  deviceAlerts: ReturnType<typeof useDeviceAlerts>;
  notifications: ViolaNotification[];
  unreadCount: number;
  error?: string;
  onClose: () => void;
  onMarkAllRead: () => void;
  onSelectNotification: (notif: ViolaNotification) => void;
}

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({
  footer,
  deviceAlerts,
  notifications,
  unreadCount,
  error,
  onClose,
  onMarkAllRead,
  onSelectNotification,
}) => {
  const { root, close } = useOverlayArrival(onClose);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [onClose]);
  const [permissionIntro, setPermissionIntro] = useState(() => !deviceAlerts.enabled && !deviceAlerts.optedOut && deviceAlerts.permission === 'default' && sessionStorage.getItem('viola_alerts_intro') !== '1');
  const dismissIntro = () => { sessionStorage.setItem('viola_alerts_intro', '1'); setPermissionIntro(false); };
  const getIcon = (kind: ViolaNotification['kind']) => {
    switch (kind) {
      case 'message':
        return <MessageSquare size={16} className="text-sky-300" />;
      case 'calendar':
        return <CalendarDays size={16} className="text-[#f4e8be]" />;
      case 'approval':
        return <CheckCheck size={16} className="text-rose-300" />;
      default:
        return <Bell size={16} className="text-[#f4e8be]" />;
    }
  };

  return (
    <div ref={root} data-appearance-shell="notifications" role="dialog" aria-modal="true" aria-label="Agency notices" className="fixed inset-0 z-[1200] flex items-center justify-center px-4 py-6">
      <button type="button" aria-label="Dismiss agency notices" tabIndex={-1} onClick={close} className="workspace-overlay-backdrop absolute inset-0" />
      <div data-motion-panel className="notification-center-panel relative z-10 w-full max-w-md max-h-[min(80dvh,calc(100dvh-4rem))] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 text-white">
        <div className="flex shrink-0 items-center justify-end gap-3 px-4 pt-2">
          {unreadCount > 0 && <button type="button" onClick={onMarkAllRead} className="text-xs text-[#f4e8be]">Mark all read</button>}
          <button type="button" onClick={close} aria-label="Close agency notices" className="grid size-11 place-items-center rounded-xl hover:bg-white/10">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="notification-list flex-1 overflow-y-auto p-4 space-y-2.5">
          {!deviceAlerts.busy && !deviceAlerts.enabled && <div data-motion-record><DeviceAlerts device={deviceAlerts} /></div>}
          {footer}
          {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
          {notifications.length === 0 ? (
            <div className="py-12 text-center text-zinc-300 text-xs" data-ui-copy="copy-a46dff6471cf">
              You’re all caught up.
            </div>
          ) : (
            notifications.slice(0, visibleCount).map((n) => {
              const isRead = !!n.readAt;

              return (
                <button type="button"
                  data-motion-record key={n.id}
                  onClick={() => onSelectNotification(n)}
                  className={`w-full text-left p-3.5 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 ${
                    isRead 
                      ? 'border-white/15'
                      : 'border-[var(--workspace-primary,#f4e8be)]/60'
                  }`}
                >
                  <div className="p-2 rounded-xl bg-zinc-800/80 shrink-0 mt-0.5">
                    {getIcon(n.kind)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <h4 className="min-w-0 flex-1 font-bold text-xs text-white break-words">{n.title}</h4>
                      {!isRead && (
                        <span className="w-2 h-2 rounded-full bg-[var(--workspace-primary,#f4e8be)] shrink-0 ring-1 ring-amber-400" />
                      )}
                    </div>
                    <p className="text-xs text-zinc-200 leading-relaxed whitespace-pre-wrap break-words">{n.body}</p>
                    <span className="text-[10px] font-mono text-zinc-300 mt-1.5 block">
                      {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </button>
              );
            })
          )}
          {visibleCount < notifications.length && <button type="button" onClick={() => setVisibleCount(count => count + PAGE_SIZE)} className="block mx-auto rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10">Show more</button>}
        </div>
        {permissionIntro && !deviceAlerts.enabled && !deviceAlerts.busy && <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="Enable notifications">
          <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-zinc-900 p-6 text-white shadow-2xl">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f4e8be]/15 text-[#f4e8be]"><Bell size={22} /></span>
            <h3 className="mt-4 text-lg font-bold">Stay in the loop</h3>
            <p className="mt-2 text-sm text-zinc-300">Enable device alerts to receive Workspace notifications even when you’re away.</p>
            <div className="mt-5 flex flex-wrap gap-2"><button type="button" onClick={() => { if (!deviceAlerts.needsInstall && deviceAlerts.registration && deviceAlerts.publicKey && deviceAlerts.permission !== 'denied') void deviceAlerts.change('enable'); dismissIntro(); }} className="rounded-xl bg-[#f4e8be] px-4 py-2.5 text-sm font-bold text-zinc-950">{deviceAlerts.needsInstall ? 'Show setup steps' : 'Enable notifications'}</button><button type="button" onClick={dismissIntro} className="rounded-xl border border-white/15 px-4 py-2.5 text-sm">Not now</button></div>
          </div>
        </div>}
      </div>
    </div>
  );
};