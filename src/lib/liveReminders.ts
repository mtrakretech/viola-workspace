import { onLive } from './live';
import { workspaceRequest } from './workspace-request';

/** From the iPhone app's native/bridge.js. Undefined in browsers, on Android and in older app versions. */
type Phone = { token?: string; before?: string; local?: boolean; shown?: string[] };
type Native = {
  opened: string | null; token: () => Promise<string | undefined>; keep: (ids: string[]) => Promise<void>;
  /** From build 24. "local": iOS 16.2 to 17.1, where Apple lets only the open app start them. */
  phone?: () => Promise<Phone>; start?: (items: unknown[]) => Promise<void>;
};
const native = () => (window as Window & { violaReminders?: Native }).violaReminders;

/** Tells the server this iPhone shows reminders in the Dynamic Island and on the Lock Screen, and clears finished ones there. */
export function startLiveReminders(): () => void {
  let stopped = false;
  let busy = false;
  const report = async () => {
    const phone = native();
    if (!phone || busy || stopped || document.hidden) return;
    busy = true;
    try {
      const { token, before, local, shown }: Phone = phone.phone ? await phone.phone() : { token: await phone.token() };
      if (!token) return;
      const { keep, start } = await workspaceRequest('live-activities/device', local ? { token, local, shown } : { token, before }) as { keep: string[]; start?: unknown[] };
      if (stopped) return;
      if (start?.length) await phone.start?.(start);
      await phone.keep(keep);
    } catch { /* The next change or opening tries again; notifications are not affected. */ } finally { busy = false; }
  };
  void report();
  const stopLive = onLive(['tasks'], () => { void report(); });
  window.addEventListener('viola-reminder-token', report);
  document.addEventListener('visibilitychange', report);
  return () => { stopped = true; stopLive(); window.removeEventListener('viola-reminder-token', report); document.removeEventListener('visibilitychange', report); };
}

/** Signing out: nothing of this person stays on the phone. */
export const clearLiveReminders = () => { void native()?.keep([]).catch(() => {}); };

/** A tap on a reminder in the Dynamic Island or on the Lock Screen, also the tap that opened the app. */
export function onReminderOpened(open: (reminder: string) => void): () => void {
  const take = () => {
    const phone = native();
    if (!phone?.opened) return;
    const reminder = phone.opened;
    phone.opened = null;
    open(reminder);
  };
  take();
  window.addEventListener('viola-reminder-open', take);
  return () => window.removeEventListener('viola-reminder-open', take);
}
