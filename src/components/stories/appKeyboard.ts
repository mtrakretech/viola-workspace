/**
 * The iPhone app cuts the page off above its keyboard, and the app's empty black window shows around the keyboard and
 * its small toolbar. While a story is open it leaves the page whole, so the story lies behind them. The page is then not
 * told about the keyboard in the usual way; the app's own keyboard events say how high it is.
 */
type Keyboard = { setResizeMode?: (options: { mode: 'none' | 'native' }) => Promise<unknown> };
type Native = { getPlatform?: () => string; Plugins?: { Keyboard?: Keyboard } };

let height = 0; let users = 0; let whole = false;
const heard = new Set<() => void>();
const plugin = () => { const native = (window as Window & { Capacitor?: Native }).Capacitor; return native?.getPlatform?.() === 'ios' ? native.Plugins?.Keyboard : undefined; };
const set = (mode: 'none' | 'native') => { whole = mode === 'none'; try { void plugin()?.setResizeMode?.({ mode })?.catch(() => { whole = false; }); } catch { whole = false; } };
// Never while a keyboard is up: the app would not give back the part it has already cut off.
const settle = () => { if (users && !whole && !height) set('none'); };

if (plugin()) {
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
  return () => { heard.delete(changed); if (!--users && whole) set('native'); };
}
