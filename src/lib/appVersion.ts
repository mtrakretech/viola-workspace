import { useEffect, useState } from 'react';

/**
 * The phone apps: an app older than "oldest" in public/app-versions.json shows only the update screen (0 = all may go on).
 * With every new app version raise it, but only AFTER the new one can really be installed, or nobody can get in:
 * iPhone = the build is ready for the testers in TestFlight, Android = scripts/publish-android.sh has put the APK on the site.
 */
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

/** The update this app must have before it may be used. Browsers and unclear answers go on as usual. */
export async function neededUpdate(): Promise<AppUpdate | null> {
  const capacitor = (window as Window & { Capacitor?: Capacitor }).Capacitor;
  const iphone = capacitor?.getPlatform?.() === 'ios';
  const build = androidBuild(navigator.userAgent);
  if (!iphone && build === null) return null;
  try {
    const answer = await fetch('/app-versions.json', { cache: 'no-cache' });
    if (!answer.ok) return null;
    const versions = await answer.json() as Versions;
    if (iphone) {
      const oldest = versions.ios?.oldest ?? 0;
      const mine = oldest ? Number((await capacitor?.Plugins?.App?.getInfo?.())?.build) : 0;
      return mine > 0 && mine < oldest ? { system: 'ios', link: `itms-beta://beta.itunes.apple.com/v1/app/${TESTFLIGHT_APP}` } : null;
    }
    const { oldest = 0, file } = versions.android ?? {};
    return file && build! < oldest ? { system: 'android', link: new URL(file, location.origin).href } : null;
  } catch { return null; }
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
