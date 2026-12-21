import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, Bell, CalendarDays, CheckCheck, ChevronDown, AlarmClock, FileText, Inbox, MessageSquare, X } from 'lucide-react';
import type { ViolaNotification } from '../../types';
import { useOverlayArrival } from './useOverlayArrival';

import { BackIcon } from '../common/BackIcon';
const PAGE_SIZE = 6;
const notificationTypes = {
  system: { icon: Bell, label: 'Announcement' },
  message: { icon: MessageSquare, label: 'Message' },
  calendar: { icon: CalendarDays, label: 'Calendar' },
  approval: { icon: CheckCheck, label: 'Approval' },
  file: { icon: FileText, label: 'File' },
};

function NotificationIcon({ notification }: { notification: ViolaNotification }) {
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  const logo = notification.clientLogoUrl;
  const Icon = notification.isReminder ? AlarmClock : notificationTypes[notification.kind].icon;
  return <span className="notification-kind-icon" data-kind={notification.kind} aria-hidden="true">
    {logo && failedLogo !== logo ? <img src={logo} alt="" onError={() => setFailedLogo(logo)} /> : <Icon size={17} />}
  </span>;
}

function NotificationTime({ value, full = false }: { value: string; full?: boolean }) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const today = date.toDateString() === new Date().toDateString();
  const label = full ? date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
    : today ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return <time dateTime={date.toISOString()}>{label}</time>;
}

interface NotificationCenterModalProps {
  footer?: ReactNode;
  notifications: ViolaNotification[];
  unreadCount: number;
  error?: string;
  onClose: () => void;
  onSelectNotification: (notification: ViolaNotification) => void;
  onMarkAllRead: () => Promise<void>;
}

export function NotificationCenterModal({
  footer, notifications, unreadCount, error, onClose, onSelectNotification, onMarkAllRead,
}: NotificationCenterModalProps) {
  const { root, close } = useOverlayArrival(onClose);
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const lastRow = useRef<HTMLButtonElement>(null);
  const listScroll = useRef(0);
  const loadMore = useRef<HTMLButtonElement>(null);
  const previousScroll = useRef(0);
  const list = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState<ViolaNotification | null>(null);
  const [category, setCategory] = useState<'notifications' | 'reminders'>('notifications');
  const filtered = notifications.filter(item => category === 'reminders' ? item.isReminder || item.kind === 'calendar' : !item.isReminder && item.kind !== 'calendar');
  const [marking, setMarking] = useState(false);
  useEffect(() => {
    const containers = [document.documentElement, document.body,
      ...Array.from(document.querySelectorAll<HTMLElement>('.workspace-page-canvas, .profile-view'))];
    const saved = containers.map(element => ({ element, overflow: element.style.overflow }));
    saved.forEach(({ element }) => { element.style.overflow = 'hidden'; });
    // A class instead of a :has() rule: :has() made the browser re-check the whole page on open.
    document.documentElement.classList.add('notifications-open');
    // Freeze background controls and embedded tools as well as page scrolling.
    const background: {element: HTMLElement; inert: boolean}[] = [];
    let layer: HTMLElement | null = root.current;
    while (layer && layer !== document.body) {
      for (const sibling of Array.from(layer.parentElement?.children ?? [])) {
        if (sibling !== layer && sibling instanceof HTMLElement) {
          background.push({element:sibling,inert:sibling.inert});
          sibling.inert = true;
        }
      }
      layer = layer.parentElement;
    }
    let touchY = 0;
    const start = (event: TouchEvent) => { touchY = event.touches[0]?.clientY ?? 0; };
    const guard = (event: WheelEvent | TouchEvent) => {
      if (('touches' in event && event.touches.length > 1) || ('ctrlKey' in event && event.ctrlKey)) {
        if (event.cancelable) event.preventDefault();
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      const area = target?.closest<HTMLElement>('.notification-list, .notification-detail');
      if (!area || !panel.current?.contains(area)) {
        if (event.cancelable) event.preventDefault();
        return;
      }
      const currentY = 'touches' in event ? event.touches[0]?.clientY ?? touchY : touchY;
      const delta = 'deltaY' in event ? event.deltaY : touchY - currentY;
      touchY = currentY;
      const atTop = area.scrollTop <= 0;
      const atBottom = area.scrollTop + area.clientHeight >= area.scrollHeight - 1;
      if (area.scrollHeight <= area.clientHeight || (delta < 0 && atTop) || (delta > 0 && atBottom)) {
        if (event.cancelable) event.preventDefault();
      }
    };
    document.addEventListener('touchstart', start, { passive: true, capture: true });
    document.addEventListener('touchmove', guard, { passive: false, capture: true });
    document.addEventListener('wheel', guard, { passive: false, capture: true });
    return () => {
      background.forEach(({element,inert}) => {element.inert = inert;});
      saved.forEach(({ element, overflow }) => { element.style.overflow = overflow; });
      document.documentElement.classList.remove('notifications-open');
      document.removeEventListener('touchstart', start, true);
      document.removeEventListener('touchmove', guard, true);
      document.removeEventListener('wheel', guard, true);
    };
  }, []);




  useEffect(() => {
    const previous = document.activeElement;
    closeButton.current?.focus();
    return () => { if (previous instanceof HTMLElement) previous.focus(); };
  }, []);

  useEffect(() => {
    if (selected) {
      backButton.current?.focus();
    } else if (lastRow.current) {
      if (list.current) list.current.scrollTop = listScroll.current;
      lastRow.current.focus({ preventScroll: true });
    }
  }, [selected]);

  const actionUrl = selected?.actionUrl?.startsWith('/clients-calendar/') ? selected.actionUrl : undefined;

  return (
    <div ref={root} data-appearance-shell="notifications" className="notification-overlay fixed inset-0 z-[1200] flex items-center justify-center">
      <button type="button" aria-label="Dismiss agency notices" tabIndex={-1} onClick={close} className="workspace-overlay-backdrop absolute inset-0" />
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} data-motion-panel
        className="notification-center-panel glass-surface composer-glass relative z-10 flex min-h-0 w-full flex-col overflow-hidden"
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            close();
          }
          if (event.key !== 'Tab') return;
          const controls = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]') ?? [])
            .filter(control => !control.closest('[hidden]'));
          const first = controls[0];
          const last = controls[controls.length - 1];
          if (!first || !last) return;
          if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
            event.preventDefault();
            (event.shiftKey ? last : first).focus();
          }
        }}>
        <div className="notification-controls">
          {selected && <button ref={backButton} type="button" className="notification-icon-button" aria-label="Back to notifications" onClick={() => setSelected(null)}><BackIcon size={19} /></button>}
          <h2 className="sr-only" id={titleId} data-ui-copy="copy-e060d8bee774">Notification</h2>
          {!selected && unreadCount > 0 && (
            <button type="button" className="notification-icon-button notification-mark-read"
              aria-label={marking ? 'Marking all as read' : 'Mark all as read'}
              title="Mark all as read" aria-disabled={marking} onClick={async () => {
                if (marking) return;
                setMarking(true);
                try { await onMarkAllRead(); } finally {
                  setMarking(false);
                  if (document.activeElement?.classList.contains('notification-mark-read') || document.activeElement === document.body) {
                    closeButton.current?.focus();
                  }
                }
              }}><CheckCheck size={19} aria-hidden="true" /></button>
          )}
          <button ref={closeButton} type="button" className="notification-icon-button" aria-label="Close notifications" onClick={close}><X size={19} /></button>
        </div>
        {!selected && <div className="notification-category-tabs" aria-label="Notification categories">
          <button type="button" aria-pressed={category === 'notifications'} onClick={() => {setCategory('notifications');setVisibleCount(PAGE_SIZE);previousScroll.current = 0;if(list.current) list.current.scrollTop = 0;}}><Bell size={20}/><span>Notifications</span></button>
          <button type="button" aria-pressed={category === 'reminders'} onClick={() => {setCategory('reminders');setVisibleCount(PAGE_SIZE);previousScroll.current = 0;if(list.current) list.current.scrollTop = 0;}}><AlarmClock size={20}/><span>Reminders</span></button>
        </div>}
        {error && <p role="alert" className="notification-error">{error}</p>}

        <div className="notification-list" ref={list} hidden={Boolean(selected)} onScroll={event => {
          const area = event.currentTarget;
          const movingDown = area.scrollTop > previousScroll.current;
          previousScroll.current = area.scrollTop;
          if (movingDown && area.scrollHeight - area.clientHeight - area.scrollTop < 100) {
            setVisibleCount(count => Math.min(count + PAGE_SIZE, filtered.length));
          }
        }}>
          {footer}
          {filtered.length === 0 && !error ? (
            <div className="notification-empty" role="status">
              <Inbox size={25} aria-hidden="true" />
              <p data-ui-copy="copy-a46dff6471cf">You’re all caught up.</p>
            </div>
          ) : filtered.slice(0, visibleCount).map(notification => (
            <button type="button" className="notification-row" data-motion-record data-read={Boolean(notification.readAt)}
              key={notification.id} onClick={event => {
                lastRow.current = event.currentTarget;
                listScroll.current = list.current?.scrollTop ?? 0;
                if (!notification.actionUrl?.startsWith('/clients-calendar/') && notification.actionUrl !== '/?approvals=1') setSelected(notification);
                onSelectNotification(notification);
              }}>
              <NotificationIcon notification={notification} />
              <span className="notification-row-content">
                <span className="notification-row-title text-start" dir="auto">{notification.title}</span>
                <span className="notification-preview text-start whitespace-pre-wrap [unicode-bidi:plaintext]" dir="auto">{notification.body}</span>
              </span>
              <span className="notification-row-meta" dir="auto">
                <NotificationTime value={notification.createdAt} />
                {!notification.readAt && <span className="sr-only">Unread</span>}
              </span>
            </button>
          ))}
          {visibleCount < filtered.length && (
            <button type="button" ref={loadMore} className="notification-more" onClick={() => setVisibleCount(count => Math.min(count + PAGE_SIZE, filtered.length))}>
              Show more <ChevronDown size={15} aria-hidden="true" />
            </button>
          )}
        </div>

        {selected ? (
          <article className="notification-detail">
            <div className="notification-detail-meta">
              <NotificationIcon notification={selected} />
              <div><strong>{notificationTypes[selected.kind].label}</strong><NotificationTime value={selected.createdAt} full /></div>
            </div>
            <h3 dir="auto" className="text-start">{selected.title}</h3>
            <p dir="auto" className="text-start whitespace-pre-wrap [unicode-bidi:plaintext]">{selected.body}</p>
            {actionUrl && <a className="notification-action" href={actionUrl}>Open in Calendar <ArrowUpRight size={16} aria-hidden="true" /></a>}
          </article>
        ) : null}
      </div>
    </div>
  );
}
