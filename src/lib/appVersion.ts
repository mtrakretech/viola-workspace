/**
 * The oldest iPhone app build that may still be used; older ones only show the update screen. 0 = all may.
 * Raise it only AFTER App Store Connect shows the new build as ready for the testers, or nobody can get in.
 */
export const IOS_MIN_BUILD = 0;
const TESTFLIGHT_APP = '6838056416';
export const updateLink = `itms-beta://beta.itunes.apple.com/v1/app/${TESTFLIGHT_APP}`;

type Capacitor = { getPlatform?: () => string; Plugins?: { App?: { getInfo?: () => Promise<{ build?: string }> } } };

/** True only when this surely is an iPhone app older than allowed. Browsers, Android and unclear answers go on as usual. */
export async function needsAppUpdate(oldest = IOS_MIN_BUILD): Promise<boolean> {
  const capacitor = (window as Window & { Capacitor?: Capacitor }).Capacitor;
  if (!oldest || capacitor?.getPlatform?.() !== 'ios') return false;
  try {
    const build = Number((await capacitor.Plugins?.App?.getInfo?.())?.build);
    return build > 0 && build < oldest;
  } catch { return false; }
}
