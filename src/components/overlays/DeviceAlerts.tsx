import { useEffect, useState } from 'react';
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

export function DeviceAlerts() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const needsInstall = ios && !window.matchMedia('(display-mode: standalone)').matches && !(navigator as Navigator & { standalone?: boolean }).standalone;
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

  useEffect(() => {
    if (!supported || needsInstall) { setBusy(false); return; }
    let active = true;
    const load = async () => {
      try {
        const [config] = await Promise.all([
          workspaceRequest('notifications/push'),
          navigator.serviceWorker.register('/service-worker.js'),
        ]);
        const worker = await navigator.serviceWorker.ready;
        if (!worker.pushManager) throw new Error('This browser does not support push alerts. You can still read announcements in the inbox.');
        const current = await worker.pushManager.getSubscription();
        const status = current && Notification.permission === 'granted'
          ? await workspaceRequest('notifications/push/status', { endpoint: current.endpoint })
          : null;
        if (!active) return;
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
    window.addEventListener('focus', load);
    return () => { active = false; window.removeEventListener('focus', load); };
  }, [supported, needsInstall]);

  async function change(action: 'enable' | 'disable' | 'test') {
    if (!registration || busy) return;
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
          await workspaceRequest('notifications/push/subscribe', { endpoint, keys });
        } catch (error) {
          // Repair an old subscription from another account in the same browser.
          if (!(error instanceof Error) || !error.message.includes('belongs to another')) throw error;
          await subscription.unsubscribe();
          subscription = await registration.pushManager.subscribe(options);
          const { endpoint, keys } = subscription.toJSON();
          await workspaceRequest('notifications/push/subscribe', { endpoint, keys });
        }
        setCurrentSubscription(subscription);
        setEnabled(true);
        setMessage('This device can now receive new workspace announcements.');
      } else if (action === 'disable') {
        if (currentSubscription) {
          await workspaceRequest('notifications/push/unsubscribe', { endpoint: currentSubscription.endpoint });
          await currentSubscription.unsubscribe();
        }
        setCurrentSubscription(null);
        setEnabled(false);
        setMessage('Device alerts are off. Your workspace inbox is still available.');
      } else {
        if (!currentSubscription) throw new Error('Enable alerts on this device first.');
        await workspaceRequest('notifications/push/test', { endpoint: currentSubscription.endpoint });
        setMessage('Test alert queued for this device. You can lock your screen now.');
      }
    } catch (error) {
      setMessage(Notification.permission === 'denied' ? 'Allow Viola Workspace notifications in your device settings, then try again.' : error instanceof Error ? error.message : 'Could not update device alerts.');
    } finally {
      setPermission(Notification.permission);
      setBusy(false);
    }
  }

  return <section className="rounded-xl border border-zinc-200 dark:border-white/10 px-3 py-2.5 space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h4 className="text-xs font-bold">Device alerts</h4><p className="mt-0.5 text-[11px] text-zinc-500">Receive announcements on this device, even when the screen is locked.</p></div>
      {supported && !needsInstall && registration && publicKey && (enabled
        ? <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => void change('test')} className="rounded-lg border border-zinc-300 dark:border-zinc-700 px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50">Send test alert</button><button type="button" disabled={busy} onClick={() => void change('disable')} className="px-2 py-1.5 text-xs underline disabled:opacity-50">Turn off</button></div>
        : <button type="button" disabled={busy} onClick={() => void change('enable')} className="rounded-lg bg-[var(--workspace-primary,#f4e8be)] px-2.5 py-1.5 text-xs font-bold text-zinc-950 disabled:opacity-50">Enable device alerts</button>)}
    </div>
    {!secure ? <div className="space-y-2 text-[11px] text-zinc-500 dark:text-zinc-400">
        <p>This copy of Viola Workspace is open at <span className="break-all font-semibold">{window.location.origin}</span>. Lock-screen alerts require a trusted HTTPS connection.</p>
        {httpsAddress && <>
          <a href={httpsAddress} className="inline-block font-semibold underline">Open the HTTPS workspace</a>
          <p>On this Wi-Fi, install and trust the Viola certificate first. Then add the HTTPS address to your Home Screen and open the new icon.</p>
        </>}
      </div>
      : needsInstall ? <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Open this HTTPS address in Safari, choose Add to Home Screen, and open Viola Workspace from its new icon to enable alerts.</p>
      : !supported ? <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{ios ? 'Web Push requires iOS or iPadOS 16.4 or later and a Home Screen web app.' : 'This browser does not support push alerts.'} You can still read announcements in the inbox.</p>
      : <p role="status" className="text-[11px] text-zinc-500">{message || (enabled ? 'Enabled for this device' : permission === 'denied' ? 'Notifications are blocked in your device settings.' : busy ? 'Checking this device…' : 'Enable alerts separately on each device.')}</p>}
  </section>;
}
