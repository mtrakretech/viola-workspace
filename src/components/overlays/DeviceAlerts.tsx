import { BellRing, BellOff, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';

function applicationKey(key: string) {
  const encoded = key.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')), char => char.charCodeAt(0));
}

function localHttpsAddress(location: Location) {
  if (!import.meta.env.DEV || location.protocol !== 'http:' || location.port !== '3000') return null;
  const privateAddress = /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)[\d.]+$/;
  return privateAddress.test(location.hostname) ? `https://${location.hostname}:3443/` : null;
}

export function useDeviceAlerts(userId: number | undefined) {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const nativeApp = /ViolaWorkspaceApp/.test(navigator.userAgent);
  const needsInstall = ios && !nativeApp && !window.matchMedia('(display-mode: standalone)').matches && !(navigator as Navigator & { standalone?: boolean }).standalone;
  const secure = window.isSecureContext;
  const supported = secure && 'serviceWorker' in navigator && 'Notification' in window;
  const httpsAddress = localHttpsAddress(window.location);
  const [publicKey, setPublicKey] = useState('');
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>();
  const [currentSubscription, setCurrentSubscription] = useState<PushSubscription | null>(null);
  const [permission, setPermission] = useState(() => supported ? Notification.permission : 'default');
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');
  const [loadedUser, setLoadedUser] = useState<number>();
  const changing = useRef(false);
  const optOutKey = `viola_device_alerts_off_${userId}`;
  const optedOut = localStorage.getItem(optOutKey) === '1';

  useEffect(() => {
    if (userId === undefined || !supported || needsInstall) { setBusy(false); return; }
    let active = true;
    const load = async () => {
      if (changing.current) return;
      // Localhost: no push service and no service worker while developing.
      if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return;
      setPermission(Notification.permission);
      try {
        const [config] = await Promise.all([
          workspaceRequest('notifications/push'),
          navigator.serviceWorker.register('/service-worker.js'),
        ]);
        const worker = await navigator.serviceWorker.ready;
        if (!worker.pushManager) throw new Error('This browser does not support push alerts. You can still read announcements in the inbox.');
        let current = await worker.pushManager.getSubscription();
        // Rebuild an expired/missing subscription using existing permission.
        if (!current && Notification.permission === 'granted' && config.publicKey && !optedOut) {
          current = await worker.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:applicationKey(config.publicKey)});
        }
        let status = current && Notification.permission === 'granted'
          ? await workspaceRequest('notifications/push/status', { endpoint: current.endpoint })
          : null;
        if (!active || changing.current) return;
        // Restore a browser subscription that already has permission but is missing on the server.
        if (current && status && !status.subscribed && config.publicKey && !optedOut) {
          const oldKey = current.options.applicationServerKey;
          const key = applicationKey(config.publicKey);
          if (nativeApp || (oldKey && oldKey.byteLength === key.length && new Uint8Array(oldKey).every((byte, index) => byte === key[index]))) {
            const { endpoint, keys } = current.toJSON();
            try {
              status = await workspaceRequest('notifications/push/subscribe', { endpoint, keys });
              status = { subscribed: status.ok };
            } catch {
              // A subscription for another account must be repaired by an explicit tap.
            }
          }
        }
        if (!active || changing.current) return;
        setLoadedUser(userId);
        setPublicKey(config.publicKey || '');
        setRegistration(worker);
        setCurrentSubscription(current);
        setPermission(Notification.permission);
        setEnabled(Boolean(status?.subscribed && config.publicKey));
        setMessage(config.publicKey ? '' : 'Device alerts are not set up on this workspace yet.');
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : 'Could not load device alerts.');
      } finally {
        if (active) setBusy(false);
      }
    };
    void load();
    const visible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('focus', load);
    window.addEventListener('viola-push-token', load);
    return () => { active = false; document.removeEventListener('visibilitychange', visible); window.removeEventListener('focus', load); window.removeEventListener('viola-push-token', load); };
  }, [supported, needsInstall, userId, optedOut]);

  async function change(action: 'enable' | 'disable' | 'test') {
    if (!registration || busy || loadedUser !== userId || changing.current) return;
    changing.current = true;
    setBusy(true);
    setMessage('');
    try {
      if (action === 'enable') {
        const key = applicationKey(publicKey);
        // Let subscribe request permission directly from the button tap, including on iOS.
        const options = { userVisibleOnly: true, applicationServerKey: key };
        let subscription = Notification.permission === 'granted' ? currentSubscription : null;
        const oldKey = subscription?.options.applicationServerKey;
        if (subscription && oldKey && (oldKey.byteLength !== key.length || new Uint8Array(oldKey).some((byte, index) => byte !== key[index]))) {
          await workspaceRequest('notifications/push/unsubscribe', { endpoint: subscription.endpoint });
          await subscription.unsubscribe();
          subscription = null;
        }
        subscription ??= await registration.pushManager.subscribe(options);
        try {
          const { endpoint, keys } = subscription.toJSON();
          await workspaceRequest('notifications/push/subscribe', { endpoint, keys, replace_device: true });
        } catch (error) {
          // Repair an old subscription from another account in the same browser.
          if (!(error instanceof Error) || !error.message.includes('belongs to another')) throw error;
          await subscription.unsubscribe();
          subscription = await registration.pushManager.subscribe(options);
          const { endpoint, keys } = subscription.toJSON();
          await workspaceRequest('notifications/push/subscribe', { endpoint, keys, replace_device: true });
        }
        localStorage.removeItem(optOutKey);
        setCurrentSubscription(subscription);
        setEnabled(true);
        setMessage('This device can now receive new workspace announcements.');
      } else if (action === 'disable') {
        if (currentSubscription) {
          await workspaceRequest('notifications/push/unsubscribe', { endpoint: currentSubscription.endpoint });
          await currentSubscription.unsubscribe();
        }
        localStorage.setItem(optOutKey, '1');
        setCurrentSubscription(null);
        setEnabled(false);
        setMessage('Device alerts are off. Your workspace inbox is still available.');
      } else {
        if (!currentSubscription) throw new Error('Enable alerts on this device first.');
        await workspaceRequest('notifications/push/test', { endpoint: currentSubscription.endpoint });
        setMessage('نامەی تاقیکردنەوە بۆ ئەم ئامێرە نێردرا بۆ ڕیز؛ گەیشتنی بەستراوەتەوە بە تۆڕ و ڕێکخستنەکانی ئامێر.');
      }
    } catch (error) {
      setMessage(Notification.permission === 'denied' ? 'Allow Viola Workspace notifications in your device settings, then try again.' : error instanceof Error ? error.message : 'Could not update device alerts.');
    } finally {
      changing.current = false;
      setPermission(Notification.permission);
      setBusy(false);
    }
  }

  return { ios, needsInstall, secure, supported, httpsAddress, publicKey, registration: loadedUser === userId ? registration : undefined, permission, enabled: loadedUser === userId && enabled, optedOut, busy, message, change };
}

export function DeviceAlerts({ device, compact = false }: { device: ReturnType<typeof useDeviceAlerts>; compact?: boolean }) {
  const { ios, needsInstall, secure, supported, httpsAddress, publicKey, registration, permission, enabled, busy, message, change } = device;
  const status = !secure ? <div className="space-y-2 text-[11px] text-zinc-500 dark:text-zinc-400">
        <p className="flex items-start gap-2"><ShieldCheck size={15} className="shrink-0" aria-hidden="true" /> Lock-screen alerts require trusted HTTPS. Your in-app inbox is already available.</p>
        {httpsAddress && <>
          <a href={httpsAddress} className="inline-block font-semibold underline">Open the HTTPS workspace</a>
          <p>On iPhone or iPad, open the secure workspace from your Home Screen to enable device alerts.</p>
        </>}
      </div>
      : needsInstall ? <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Open this HTTPS address in Safari, choose Add to Home Screen, and open Viola Workspace from its new icon to enable alerts.</p>
      : !supported ? <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{ios ? 'Web Push requires iOS or iPadOS 16.4 or later and a Home Screen web app.' : 'This browser does not support push alerts.'} You can still read announcements in the inbox.</p>
      : (enabled || message?.includes('unsupported push service')) ? null : <p role="status" className="text-[11px] text-zinc-500">{message || (enabled ? 'Enabled for this device' : permission === 'denied' ? 'Notifications are blocked in your device settings.' : busy ? 'Checking this device…' : 'Allow alerts on this device to receive them when the workspace is closed.')}</p>;
  if (compact) return <section aria-label="Notification preferences" className="notification-options">
    <button type="button" disabled={busy || !supported || needsInstall} onClick={() => void change(enabled ? 'disable' : 'enable')} className={'notification-device-toggle ' + (enabled ? 'is-enabled' : 'is-disabled')} aria-pressed={enabled}>
      {enabled ? <BellRing size={18} /> : <BellOff size={18} />} {enabled ? 'Notifications enabled on this device' : 'Enable notifications on this device'}
    </button>
    {status}
  </section>;
  return <section aria-label="Device alerts" className="rounded-2xl border border-white/10 bg-white/[.04] p-4 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-3"><span className="profile-action-icon"><BellRing size={18} aria-hidden="true" /></span><div><h4 className="text-sm font-semibold">Device alerts</h4><p className="mt-0.5 text-xs text-zinc-400">Get alerts when the workspace is closed.</p></div></div>
      {supported && !needsInstall && registration && publicKey && (enabled
        ? <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => void change('test')} className="rounded-lg border border-zinc-300 dark:border-zinc-700 px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50">Send test alert</button><button type="button" disabled={busy} onClick={() => void change('disable')} className="px-2 py-1.5 text-xs underline disabled:opacity-50">Turn off</button></div>
        : <button type="button" disabled={busy} onClick={() => void change('enable')} className="rounded-lg bg-[var(--workspace-primary,#f4e8be)] px-2.5 py-1.5 text-xs font-bold text-zinc-950 disabled:opacity-50">Enable device alerts</button>)}
    </div>
    {status}
  </section>;
}
