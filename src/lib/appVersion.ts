import { useEffect, useState } from 'react';

/**
 * The phone apps: an app older than "oldest" in public/app-versions.json shows only the update screen (0 = all may go on).
 * Every new app version must raise it; scripts/release-app.sh does that, after checking that the new one can be installed.
 * The numbers are also built into this page (vite.config.ts), so a failed request lets no old app in.
 */
declare const __APP_VERSIONS__: Versions;
type Versions = { ios?: { oldest?: number }; android?: { oldest?: number; file?: string } };
export type AppUpdate = { system: 'ios' | 'android'; link: string };

const TESTFLIGHT_APP = '6838056416';
type Capacitor = { getPlatform?: () => string; Plugins?: { App?: { getInfo?: () => Promise<{ build?: string }> } } };
type Android = { installUpdate?: (address: string) => void };
const android = () => (window as Window & { ViolaAndroid?: Android }).ViolaAndroid;

/** The Android app says its version in the user agent since build 14 ("…Android/1.0.14"); earlier ones all say "1.0". */
export function androidBuild(agent: string): number | null {
  const found = /ViolaWorkspaceAndroid\/1\.0(?:\.(\d+))?/.exec(agent);
  return found ? Number(found[1] ?? 0) : null;
}

const iphone = () => (window as Window & { Capacitor?: Capacitor }).Capacitor?.getPlatform?.() === 'ios';
export const isPhoneApp = () => iphone() || androidBuild(navigator.userAgent) !== null;

const within = <T,>(wait: number, answer: Promise<T> | undefined) => Promise.race([answer, new Promise<undefined>(done => setTimeout(done, wait))]);
let iphoneBuild = 0;
async function ownBuild(): Promise<number | null> {
  if (!iphone()) return androidBuild(navigator.userAgent);
  if (!iphoneBuild) iphoneBuild = Number((await within(3000, (window as Window & { Capacitor?: Capacitor }).Capacitor?.Plugins?.App?.getInfo?.()).catch(() => undefined))?.build) || 0;
  return iphoneBuild || null;
}

function updateFor(build: number, versions: Versions): AppUpdate | null {
  if (iphone()) return build < (versions.ios?.oldest ?? 0) ? { system: 'ios', link: `itms-beta://beta.itunes.apple.com/v1/app/${TESTFLIGHT_APP}` } : null;
  const { oldest = 0, file } = versions.android ?? {};
  return file && build < oldest ? { system: 'android', link: new URL(file, location.origin).href } : null;
}

/** The update this app must have before it may be used, by what this page knows. "unknown" = the iPhone did not say its version. */
export async function neededUpdate(): Promise<AppUpdate | null | 'unknown'> {
  const build = await ownBuild();
  return build === null ? 'unknown' : updateFor(build, __APP_VERSIONS__);
}

/** The same by the numbers on the site now, for an app that has been open since before a release. */
export async function neededUpdateNow(): Promise<AppUpdate | null | 'unknown'> {
  const build = await ownBuild();
  if (build === null) return 'unknown';
  try {
    const answer = await fetch('/app-versions.json', { cache: 'no-cache' });
    if (answer.ok) return updateFor(build, await answer.json() as Versions) ?? updateFor(build, __APP_VERSIONS__);
  } catch { /* No connection: go by this page. */ }
  return updateFor(build, __APP_VERSIONS__);
}

/** What the Android app says while it downloads and installs its own update: a percentage, or a word. */
export type InstallStep = number | 'allow' | 'install' | 'failed' | null;

export function useAndroidInstall(): { step: InstallStep; start: ((link: string) => void) | null } {
  const [step, setStep] = useState<InstallStep>(null);
  useEffect(() => {
    const listen = (event: Event) => setStep((event as CustomEvent<InstallStep>).detail);
    window.addEventListener('viola-update-step', listen);
    return () => window.removeEventListener('viola-update-step', listen);
  }, []);
  // Before build 14 the app cannot install by itself: the link then downloads the file.
  const start = android()?.installUpdate ? (link: string) => { setStep(0); android()?.installUpdate?.(link); } : null;
  return { step, start };
}
