import { useOverlayArrival } from './useOverlayArrival';
import React from 'react';
import { DeviceAlerts } from './DeviceAlerts';
import { ViolaNotification } from '../../types';
import { 
  X, 
  Bell, 
  MessageSquare, 
  CalendarDays, 
  Megaphone, 
  CheckCheck,
} from 'lucide-react';

interface NotificationCenterModalProps {
  notifications: ViolaNotification[];
  unreadCount: number;
  error?: string;
  onClose: () => void;
  onMarkAllRead: () => void;
  onSelectNotification: (notif: ViolaNotification) => void;
}

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({
  notifications,
  unreadCount,
  error,
  onClose,
  onMarkAllRead,
  onSelectNotification,
}) => {
  const { root, close } = useOverlayArrival(onClose);
  const getIcon = (kind: ViolaNotification['kind']) => {
    switch (kind) {
      case 'message':
        return <MessageSquare size={16} className="text-indigo-400" />;
      case 'calendar':
        return <CalendarDays size={16} className="text-amber-400" />;
      case 'approval':
        return <CheckCheck size={16} className="text-emerald-400" />;
      default:
        return <Megaphone size={16} className="text-rose-400" />;
    }
  };

  return (
    <div ref={root} data-appearance-shell="notifications" role="dialog" aria-modal="true" aria-label="Agency notices" className="fixed inset-0 bg-black/80 backdrop-blur-md z-[1200] flex items-start justify-center pt-12 sm:pt-20 px-4">
      <div data-motion-panel className="bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] border border-zinc-200 dark:border-zinc-800 rounded-3xl w-full max-w-md max-h-[min(80dvh,calc(100dvh-4rem))] flex flex-col overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200 text-zinc-900 dark:text-white transition-colors">
        {/* Header */}
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between bg-zinc-50/50 dark:bg-transparent">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[var(--workspace-primary,#f4e8be)]/30 dark:bg-[var(--workspace-primary,#f4e8be)]/20 text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)]">
              <Bell size={18} />
            </div>
            <div>
              <h3 className="font-display font-black text-base text-zinc-900 dark:text-white" data-ui-copy="copy-e060d8bee774">Agency Notices</h3>
              <p className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                {unreadCount > 0 ? `${unreadCount} UNREAD ALERTS` : <span data-ui-copy="copy-70deb4213938">{"ALL CLEAR"}</span>}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                onClick={onMarkAllRead}
                className="px-2.5 py-1 rounded-lg bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 text-xs font-bold transition-colors cursor-pointer shadow-xs"
               data-ui-copy="copy-a67e58c59313">
                Mark all
              </button>
            )}
            <button
              type="button" aria-label="Close notifications" data-workspace-back onClick={close}
              className="min-w-11 min-h-11 flex items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#efe7bc] cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Notices List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          <div data-motion-record><DeviceAlerts /></div>
          {error && <p role="alert" className="text-xs text-rose-600 dark:text-rose-300">{error}</p>}
          {notifications.length === 0 ? (
            <div className="py-16 text-center text-zinc-400 dark:text-zinc-500 text-xs" data-ui-copy="copy-a46dff6471cf">
              No recent notifications.
            </div>
          ) : (
            notifications.map((n) => {
              const isRead = !!n.readAt;

              return (
                <button type="button"
                  data-motion-record key={n.id}
                  onClick={() => onSelectNotification(n)}
                  className={`w-full text-left p-3.5 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 ${
                    isRead 
                      ? 'bg-zinc-50 dark:bg-zinc-900/40 border-zinc-200/70 dark:border-zinc-800/80 opacity-75' 
                      : 'bg-white dark:bg-zinc-900 border-[var(--workspace-primary,#f4e8be)]/60 dark:border-[var(--workspace-primary,#f4e8be)]/40 shadow-sm'
                  }`}
                >
                  <div className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 shrink-0 mt-0.5">
                    {getIcon(n.kind)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <h4 className="min-w-0 flex-1 font-bold text-xs text-zinc-900 dark:text-white break-words">{n.title}</h4>
                      {!isRead && (
                        <span className="w-2 h-2 rounded-full bg-[var(--workspace-primary,#f4e8be)] shrink-0 ring-1 ring-amber-400" />
                      )}
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed whitespace-pre-wrap break-words">{n.body}</p>
                    <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 mt-1.5 block">
                      {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
