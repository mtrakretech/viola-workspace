import { useOverlayArrival } from './useOverlayArrival';
import React, { useEffect, useState } from 'react';
import { ViolaNotification } from '../../types';
import { 
  Bell, 
  MessageSquare, 
  CalendarDays, 
  CheckCheck,
} from 'lucide-react';

const PAGE_SIZE = 5;
function NotificationIcon({ notification, fallback }: { notification: ViolaNotification; fallback: React.ReactNode }) {
  const [failed, setFailed] = useState(false);
  const logo = notification.clientLogoUrl;
  return logo && !failed ? <img src={logo} alt="Client logo" onError={() => setFailed(true)} className="h-8 w-8 object-contain" /> : <>{fallback}</>;
}

interface NotificationCenterModalProps {
  footer?: React.ReactNode;
  notifications: ViolaNotification[];
  unreadCount: number;
  error?: string;
  onClose: () => void;
  onSelectNotification: (notif: ViolaNotification) => void;
}

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({
  footer,
  notifications,
  unreadCount,
  error,
  onClose,
  onSelectNotification,
}) => {
  const { root, close } = useOverlayArrival(onClose);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [onClose]);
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
        <div className="notification-list flex-1 overflow-y-auto p-4 space-y-2.5">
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
                  data-motion-record data-read={isRead} key={n.id}
                  onClick={() => onSelectNotification(n)}
                  className={`w-full text-left p-3.5 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 ${
                    isRead 
                      ? 'border-white/15'
                      : 'border-[var(--workspace-primary,#f4e8be)]/60'
                  }`}
                >
                  <div className="p-2 rounded-xl bg-zinc-800/80 shrink-0 mt-0.5">
                    <NotificationIcon notification={n} fallback={getIcon(n.kind)} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <h4 className={`min-w-0 flex-1 font-bold text-xs break-words ${isRead ? 'text-slate-200' : 'text-white'}`}>{n.title}</h4>
                      <span className="notification-read-label shrink-0 text-[10px] font-semibold">{isRead ? 'Read' : 'New'}</span>
                    </div>
                    <p className={`text-xs leading-relaxed whitespace-pre-wrap break-words ${isRead ? 'text-slate-200' : 'text-zinc-200'}`}>{n.body}</p>
                    <span className={`text-[10px] font-mono mt-1.5 block ${isRead ? 'text-slate-300' : 'text-zinc-400'}`}>
                      {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </button>
              );
            })
          )}
          {visibleCount < notifications.length && <button type="button" onClick={() => setVisibleCount(count => count + PAGE_SIZE)} className="block mx-auto rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10">Show more</button>}
        </div>

      </div>
    </div>
  );
};
