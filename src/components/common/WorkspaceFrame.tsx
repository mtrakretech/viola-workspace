import snowCaps from '../ui/snow-caps.css?raw';
import { useSnowMode } from '../ui/snow-mode';
import dashboardSpacing from "../../workspace-page-spacing.css?raw";
import { useEffect, useRef, useState, type IframeHTMLAttributes } from 'react';

/** Use a dark canvas, but let the browser paint content before images finish. */
export function WorkspaceFrame({ onBack, ...props }: IframeHTMLAttributes<HTMLIFrameElement> & { onBack?: () => void }) {
  const winter = useSnowMode() && String(props.src).includes('/clients-calendar/dashboard');
  const cleanup = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => cleanup.current?.(), []);
  // A frame that is still loading paints opaque white over the dark app, so keep it invisible until its page arrives.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    setShown(false);
    const timer = window.setTimeout(() => setShown(true), 7000);
    return () => window.clearTimeout(timer);
  }, [winter, props.src]);
  return <iframe key={String(winter)} {...props} allowFullScreen={props.title === 'Client Assets' || props.allowFullScreen} style={{ ...props.style, colorScheme: 'dark', background: '#0c0c0c', visibility: shown ? undefined : 'hidden' }} onLoad={event => {
    setShown(true);
    try {
      cleanup.current?.();
      const doc = event.currentTarget.contentDocument;
      if (doc?.head) {
        const fonts = doc.querySelector('link[href="/viola-fonts.css"]') ? null : doc.createElement('link');
        if (fonts) {
          fonts.rel = 'stylesheet';
          fonts.href = '/viola-fonts.css';
          doc.head.append(fonts);
        }
        const canvas = doc.createElement('style');
        canvas.textContent = '@media screen{html,body{background:#0c0c0c!important;color-scheme:only dark;overscroll-behavior-y:none}body{--color-bg-primary:#0c0c0c;--dash-bg:#0c0c0c}#app,#root,#__next,.app-shell,.app-layout,.workspace-embedded-layout,.main-content,.workspace,main.page-content,.spaces-page,.space-shell,.space-viewport,.dashboard,.dashboard-main,.dashboard-content,.workspace-embedded,body>main{background:#0c0c0c!important}}';
        if (String(props.src).includes('branding-presentation')) {
          canvas.textContent += 'html,body{background:linear-gradient(145deg,#151515 0%,#080808 48%,#000 100%)!important;background-attachment:fixed!important}';
        }
        // The same rule as in public/workspace-canvas.css: only what people type in can be selected.
        canvas.textContent += 'html body{-webkit-user-select:none;user-select:none}html body :is(input,textarea,[contenteditable]:not([contenteditable="false"])){-webkit-user-select:text;user-select:text}';
        if (winter) canvas.textContent += snowCaps;
        let snowObserver: MutationObserver | undefined;
        if (winter) {
          const decorated = new WeakSet<HTMLElement>();
          const addSnowCaps = () => {
            doc.querySelectorAll<HTMLElement>('.workspace-dashboard .dashboard-attendance, .workspace-dashboard .weather-current, .workspace-dashboard .weather-forecast, .workspace-dashboard .stat-card, .workspace-dashboard .dashboard-columns > *, .workspace-dashboard .calendar-reminders').forEach(card => {
              if (decorated.has(card)) return;
              decorated.add(card);
              const snow = doc.createElement('span');
              snow.className = 'card-snow-banks';
              snow.setAttribute('aria-hidden', 'true');
              for (const side of ['left', 'right']) {
                const bank = doc.createElement('span');
                bank.className = `card-snow-corner card-snow-corner-${side}`;
                snow.append(bank);
              }
              card.append(snow);
            });
          };
          addSnowCaps();
          snowObserver = new MutationObserver(addSnowCaps);
          snowObserver.observe(doc, { childList: true, subtree: true });
        }
        doc.head.append(canvas);
        cleanup.current = () => {
          snowObserver?.disconnect();
          canvas.remove();
          fonts?.remove();
        };
      }
      const removeCanvas = cleanup.current;
      if (doc?.body && onBack) {
          let removeCanvasForTool = removeCanvas;
          const heading = doc.createElement('header');
          heading.className = 'workspace-inline-tool-header';
          heading.style.cssText = 'display:flex;align-items:center;gap:12px;padding:88px 24px 20px;color:#f4f4f5;background:#0c0c0c;';
          const back = doc.createElement('button');
          back.type = 'button'; back.setAttribute('aria-label', 'Back to tools'); back.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>';
          back.style.cssText = 'display:grid;place-items:center;padding:0;width:44px;height:44px;flex:none;border:1px solid #ffffff26;border-radius:50%;background:linear-gradient(140deg,#ffffff18,#ffffff05);box-shadow:inset 0 1px 1px #ffffff22;color:#f4f4f5;font-size:24px;cursor:pointer;';
          back.onclick = onBack;
          const title = doc.createElement('h1'); title.textContent = props.title || '';
          title.style.cssText = 'margin:0;font-size:20px;font-weight:700;';
          heading.append(back, title); doc.body.prepend(heading);
          const style = doc.createElement('style');
          style.textContent = dashboardSpacing + '@media screen{html{background:#0c0c0c!important;color-scheme:dark}body,#app,#app .main-content,.workspace-embedded-layout,.workspace-embedded-layout > .main-content > main.page-content{background:transparent!important}.workspace-embedded-layout > .main-content > main.page-content{padding-top:0!important}body{padding-top:0!important}#app > .main-content > div:first-child{padding-top:0!important}}@media(max-width:480px){.workspace-inline-tool-header{padding:88px 14px 16px!important}}@media print{.workspace-inline-tool-header{display:none!important}}';
          if (['Users', 'Roles', 'Activity Log', 'Client Assets'].includes(props.title || '')) {
            style.textContent += '@media screen{html body .workspace-inline-tool-header{box-sizing:border-box;padding:var(--dashboard-page-top) var(--dashboard-page-right) 16px var(--dashboard-page-left)!important}html body #app .workspace-embedded-layout > .main-content > main.page-content{padding-inline:var(--dashboard-page-left) var(--dashboard-page-right);padding-bottom:var(--dashboard-embedded-bottom)}}';
          }
          if (props.title === 'Client Assets') {
            const frame = event.currentTarget;
            const folderBack = () => doc.querySelector<HTMLAnchorElement>('.client-folder-breadcrumb > a[data-ui-aria-label="copy-e77cce15b727"]');
            const sectionBack = () => doc.querySelector<HTMLButtonElement>('.client-folder-breadcrumb > button');
            back.onclick = () => {
              const destination = sectionBack() || folderBack();
              if (destination) destination.click();
              else onBack();
            };
            const updateAssetsFrame = () => {
              frame.toggleAttribute('data-asset-viewer-open', Boolean(doc.querySelector('.asset-viewer[aria-modal="true"]')));
              const label = sectionBack() ? 'Back to client' : folderBack() ? 'Back to client folders' : 'Back to tools';
              if (back.getAttribute('aria-label') !== label) back.setAttribute('aria-label', label);
            };
            updateAssetsFrame();
            const observer = new MutationObserver(updateAssetsFrame);
            observer.observe(doc.body, { childList: true, subtree: true });
            removeCanvasForTool = () => {
              observer.disconnect();
              frame.removeAttribute('data-asset-viewer-open');
              removeCanvas?.();
            };
            style.textContent += '@media screen{.client-folder-breadcrumb > a[data-ui-aria-label="copy-e77cce15b727"]{display:none}.client-folder-breadcrumb{padding-inline-start:0}}';
          }
          if (props.title === 'Monthly Report' || props.title === 'Branding Presentation') {
            style.textContent += dashboardSpacing + '@media screen{html body .workspace-inline-tool-header{box-sizing:border-box;padding:var(--dashboard-page-top) var(--dashboard-page-right) 16px var(--dashboard-page-left)!important}}';
            if (props.title === 'Monthly Report') style.textContent += '@media screen{html body #app > .main-content > div:first-child{padding-inline:var(--dashboard-page-left) var(--dashboard-page-right);padding-top:0;padding-bottom:var(--dashboard-embedded-bottom);max-width:none}html body #clientModal{padding:var(--dashboard-page-top) var(--dashboard-page-right) var(--dashboard-embedded-bottom) var(--dashboard-page-left)}html body #clientModal .client-dialog{max-height:100%;margin:auto}}';
            else style.textContent += '@media screen{html body.embedded-workspace .workspace{box-sizing:border-box;padding-inline:var(--dashboard-page-left) var(--dashboard-page-right);padding-bottom:var(--dashboard-embedded-bottom)}}';
          }
          if (props.title === 'Bio Link') {
            style.textContent += '.dashboard{--dash-bg:#0c0c0c!important;--dash-card:#181818!important;--dash-ink:#f4f4f5!important;--dash-muted:#b8bbc4!important;background:transparent!important}.dashboard :is(.dashboard-sidebar,.dashboard-topbar){background:#151515!important}';
          }
          style.textContent += '@media screen{html,body,#app,.app-layout,.workspace-embedded-layout,.main-content,main.page-content,.workspace-inline-tool-header,html body #app .app-layout.workspace-embedded-layout .main-content main.page-content{background:#0c0c0c!important;background-image:none!important}html::before,html::after,body::before,body::after,.app-layout::before,.app-layout::after,.main-content::before,.main-content::after{background:none!important;box-shadow:none!important}}';
          const belowChrome = ['branding', 'bio-link'].includes(event.currentTarget.closest('main')?.dataset.appearanceSection || '');
          style.textContent += '@media screen{html body .workspace-inline-tool-header{padding-top:' + (belowChrome ? '16px' : 'var(--workspace-header-clearance)') + '!important}}';
          doc.head.append(style);
          cleanup.current = () => { heading.remove(); style.remove(); removeCanvasForTool?.(); };
          props.onLoad?.(event);
          return;
      }
      if (doc && event.currentTarget.closest('main')?.querySelector(':scope > .workspace-tool-header')) {doc.documentElement.dataset.workspaceToolHeader = 'true'; const style = doc.createElement('style'); style.textContent = 'html, body { background-color: transparent !important; color-scheme: dark; } body { padding-top: 48px !important; box-sizing: border-box; } body:has(.dashboard-sidebar) { padding-top: 140px !important; } html[data-workspace-tool-header] #app > .main-content > div:first-child { padding-top: 112px !important; }'; if (['Logo Branding Brief', 'Social media questionnaire', 'Social brief designer dashboard'].includes(props.title || '')) style.textContent += 'html[data-workspace-tool-header] body{padding-top:0!important}.workspace-embedded{padding-top:8px!important}'; doc.head.appendChild(style); const header = event.currentTarget.closest('main')?.querySelector<HTMLElement>(':scope > .workspace-tool-header'); const update = (scrollEvent?: Event) => { const target = scrollEvent?.target; if (header) header.hidden = (target instanceof doc.defaultView!.Element ? (target as Element).scrollTop : doc.scrollingElement?.scrollTop || 0) > 24; }; doc.addEventListener('scroll', update, true); cleanup.current = () => { doc.removeEventListener('scroll', update, true); style.remove(); removeCanvas?.(); }; update(); }
    } catch { /* Remote embeds keep their own layout. */ }
    props.onLoad?.(event);
  }} />;
}
