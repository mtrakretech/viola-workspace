/**
 * The iPhone app cuts the page off above its keyboard, and the app's empty black window shows around the keyboard and
 * its small toolbar. While a story is open it leaves the page whole, so the story lies behind them. The page is then not
 * told about the keyboard in the usual way; the app's own keyboard events say how high it is.
 */
type Bar = (options: { isVisible: boolean }) => Promise<unknown>;
type Keyboard = { setResizeMode?: (options: { mode: 'none' | 'native' }) => Promise<unknown>; setAccessoryBarVisible?: Bar };
type Native = { getPlatform?: () => string; Plugins?: { Keyboard?: Keyboard } };

let height = 0; let users = 0; let whole = false;
const heard = new Set<() => void>();
const plugin = () => { const native = (window as Window & { Capacitor?: Native }).Capacitor; return native?.getPlatform?.() === 'ios' ? native.Plugins?.Keyboard : undefined; };
const set = (mode: 'none' | 'native') => { whole = mode === 'none'; try { void plugin()?.setResizeMode?.({ mode })?.catch(() => { whole = false; }); } catch { whole = false; } };
// Never while a keyboard is up: the app would not give back the part it has already cut off.
const settle = () => { if (users && !whole && !height) set('none'); };

// These have a send, search or Done button of their own; the iPhone's bar with arrows and a tick would be a second one.
const ALONE = '.st-reply input,.st-typing textarea,.st-find input,.st-search input';
/** Forms with several fields keep the bar: its arrows lead from one to the next. */
const needsBar = (item: Element | null) => !item?.closest('.st-viewer') || item.matches('input,textarea,select') && !item.matches(ALONE);
/** The app turns its bar on at every tap, on buttons too (native/bridge.js there), so its own request is answered here. */
function oneBar(keyboard: Keyboard) {
  const show = keyboard.setAccessoryBarVisible;
  if (show) try { keyboard.setAccessoryBarVisible = options => show.call(keyboard, { isVisible: options.isVisible && needsBar(document.activeElement) }); } catch { /* The bar stays. */ }
}

const app = plugin();
if (app) {
  oneBar(app);
  // The app keeps the setting when the page is loaded again in the middle of a story.
  set('native');
  window.addEventListener('pagehide', () => { if (whole) set('native'); });
  const shown = (event: Event) => { height = Number((event as Event & { keyboardHeight?: number }).keyboardHeight) || height; heard.forEach(call => call()); };
  window.addEventListener('keyboardWillShow', shown); window.addEventListener('keyboardDidShow', shown);
  window.addEventListener('keyboardWillHide', () => { height = 0; heard.forEach(call => call()); });
  // A moment later the page has its full height again.
  window.addEventListener('keyboardDidHide', () => window.setTimeout(settle, 150));
}

/** How much of the uncut page the app's keyboard covers; 0 everywhere else. */
export const appKeyboard = () => (whole ? height : 0);

/** From opening to closing a story page. "changed" is called when the keyboard comes, goes or changes. */
export function keepWhole(changed: () => void) {
  if (!plugin()) return () => {};
  users++; heard.add(changed); settle();
  // Before the first tap on a field, so the bar does not appear for a moment.
  if (!height) try { void plugin()?.setAccessoryBarVisible?.({ isVisible: false })?.catch(() => {}); } catch { /* The bar stays. */ }
  return () => { heard.delete(changed); if (!--users && whole) set('native'); };
}
