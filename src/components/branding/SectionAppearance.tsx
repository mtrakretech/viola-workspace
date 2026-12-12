
import labelDefaults from './interface-labels.json';


import { useEffect } from 'react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
export const sections = {workspace:'Workspace',profile:'Profile',ai:'Viola AI',dashboard:'Dashboard',calendar:'Calendar',tasks:'Tasks',production:'Production',reports:'Reports',clients:'Clients',users:'Users',roles:'Roles',telegram:'Telegram',activity:'Activity Log','logo-brief':'Logo Brief','social-brief':'Social Brief',reviews:'Google Reviews',branding:'Branding Presentation','monthly-report':'Monthly Reports','bio-link':'Bio Link','font-studio':'Font Studio',assets:'Client Assets',inspiration:'Inspiration'};

export type Section = keyof typeof sections;
type Palette = {copy?:Record<string,string>;use_palette?:boolean;tokens?:Record<string,string>;background:string;surface:string;text:string;muted:string;border:string;accent:string;accent_text:string;opacity:number;title:string;description:string};
type Saved = Partial<Record<Section,Palette>>;
export const initialPalette: Palette = {background:'#0e0e0e',surface:'#181818',text:'#f5f5f5',muted:'#a6a6a6',border:'#373737',accent:'#f4e8be',accent_text:'#191919',opacity:100,title:'',description:''};
let saved: Saved = {};
let revision=0;
let lastAppearanceLoad = 0;
const labelEntries = Object.entries(labelDefaults);
const listeners = new Set<() => void>();
const publish = (values: Saved) => { revision++; saved=values; appearanceState.saved=values; listeners.forEach(listener=>listener()); };
function embeddedSection(path:string, fallback:Section):Section {
  const routes: [string,Section][] = [
    ['/clients-calendar/social-brief','social-brief'],['/logo-brief','logo-brief'],
    ['/monthly-report','monthly-report'],['/branding-presentation','branding'],['/review-google-maps','reviews'],
    ['/clients-calendar/dashboard','dashboard'],['/clients-calendar/calendar','calendar'],
    ['/clients-calendar/production','production'],['/clients-calendar/reports','reports'],
    ['/clients-calendar/tasks','tasks'],['/clients-calendar/clients','clients'],
    ['/clients-calendar/settings','telegram'],['/clients-calendar/telegram','telegram'],
    ['/clients-calendar/users','users'],['/clients-calendar/roles','roles'],['/clients-calendar/activity','activity']
  ];
  return routes.find(([prefix])=>path===prefix || path.startsWith(prefix+'/') || path.startsWith(prefix+'-'))?.[1] || fallback;
}
function styleSection(doc: Document, section: Section, palette?: Palette, shell?: HTMLElement) {
  const styleId=shell ? 'section-appearance-'+shell.dataset.appearanceShell : 'section-appearance';
  let style = doc.getElementById(styleId) as HTMLStyleElement | null;
  if (!style) { style=doc.createElement('style'); style.id=styleId; doc.head.append(style); }
  const scope = shell ? '[data-appearance-shell='+shell.dataset.appearanceShell+']' : doc === document ? '[data-appearance-section='+section+']' : 'body';
  const content = shell || (doc === document ? doc.querySelector('[data-appearance-section='+section+']') : doc.body);
  const scopedTargets=(selector:string)=>Array.from(content?.querySelectorAll<HTMLElement>(selector) || []).filter(node=>{const owner=node.closest?.('[data-appearance-shell]');return shell ? !owner || owner===shell : doc!==document || !owner;});
  if((section==='social-brief' || section==='reports' || section==='branding' || section==='monthly-report') && doc.defaultView && doc.documentElement?.dataset && doc!==document) {
    const serialized=JSON.stringify(palette?.copy || {});
    if(doc.documentElement.dataset.appearanceCopy!==serialized) {
      doc.documentElement.dataset.appearanceCopy=serialized;
      doc.dispatchEvent(new doc.defaultView.CustomEvent('workspace-appearance-copy',{detail:palette?.copy || {}}));
    }
  }
  // Preserve React-owned leaf text nodes across updates and unmounts.
  const writeText=(node:HTMLElement,value:string)=>{
    if(node.textContent===value)return;
    if(node.childNodes?.length===1 && node.firstChild?.nodeType===3)node.firstChild.nodeValue=value;
    else node.textContent=value;
  };
  const notify=()=>doc.defaultView?.dispatchEvent(new CustomEvent('workspace-theme',{detail:{primary_color:doc.defaultView!.getComputedStyle(doc.body).getPropertyValue('--workspace-primary').trim() || '#f4e8be'}}));
  for (const attribute of ['placeholder','aria-label','title']) {
    const selector='[data-ui-'+attribute+']';
    const targets=scopedTargets(selector);
    if(content?.matches?.(selector))targets.unshift(content as HTMLElement);
    targets.forEach(node=>{
      const marker='data-original-'+attribute;
      const value=palette?.copy?.[node.getAttribute('data-ui-'+attribute)!];
      if(value) {
        if(!node.hasAttribute(marker) && !node.hasAttribute(attribute))node.setAttribute(marker+'-absent','true');
        if(!node.hasAttribute(marker))node.setAttribute(marker,node.getAttribute(attribute)||'');
        if(node.getAttribute(attribute)!==value)node.setAttribute(attribute,value);
      } else if(node.hasAttribute(marker)) {
        if(node.hasAttribute(marker+'-absent'))node.removeAttribute(attribute);
        else node.setAttribute(attribute,node.getAttribute(marker)!);
        node.removeAttribute(marker);node.removeAttribute(marker+'-absent');
      }
    });
  }
  if (!palette) { scopedTargets('[data-ui-label]').forEach(node=>{if(node.dataset.uiLabel&&node.textContent!==node.dataset.uiLabel)writeText(node,node.dataset.uiLabel);}); scopedTargets('[data-original-ui-text]').forEach(node=>{writeText(node,node.dataset.originalUiText || '');delete node.dataset.originalUiText;}); if(style.textContent) {style.textContent='';notify();} scopedTargets('[data-original-copy]').forEach(node=>{writeText(node,node.dataset.originalCopy || '');delete node.dataset.originalCopy;}); return; }
  if (!Object.entries(palette).filter(([key])=>!['title','description','opacity','tokens','use_palette','copy'].includes(key)).every(([,value])=>/^#[0-9a-f]{6}$/i.test(String(value)))) return;
  const headingCandidate = content?.querySelector<HTMLElement>('[data-section-title], .dashboard-greeting, .reports-hero h1');
  const heading = headingCandidate && (!headingCandidate.closest?.('[data-appearance-shell]') || headingCandidate.closest?.('[data-appearance-shell]')===shell) ? headingCandidate : null;
  const descriptionCandidate = content?.querySelector<HTMLElement>('[data-section-description], .dashboard-subtitle');
  const description = descriptionCandidate && (!descriptionCandidate.closest?.('[data-appearance-shell]') || descriptionCandidate.closest?.('[data-appearance-shell]')===shell) ? descriptionCandidate : null;
  for (const [node, value] of [[heading,palette.title],[description,palette.description]] as const) {
    if (!node) continue;
    if (!value) { if (node.dataset.originalCopy!==undefined) { writeText(node,node.dataset.originalCopy); delete node.dataset.originalCopy; } continue; }
    if (node.dataset.originalCopy===undefined) node.dataset.originalCopy=node.textContent || '';
    if (node.textContent!==value) writeText(node,value);
  }
  scopedTargets('[data-ui-copy]').forEach(node=>{
    if ((node===heading && palette.title) || (node===description && palette.description)) return;
    const key=node.dataset.uiCopy!;
    const value=palette.copy?.[key];

    if(value) { if(node.dataset.originalUiText===undefined) node.dataset.originalUiText=node.textContent || ''; if(node.textContent!==value) writeText(node,value); }
    else if(node.dataset.originalUiText!==undefined) { node.textContent=node.dataset.originalUiText; delete node.dataset.originalUiText; }
  });
  scopedTargets('[data-ui-label]').forEach(node=>{
    const matches=labelEntries.filter(([key,entry])=>node.dataset.uiLabelKey ? key===node.dataset.uiLabelKey : entry.text===node.dataset.uiLabel);
    const entry=matches.find(([key])=>Boolean(palette.copy?.[key])) || matches[0];
    if(!entry)return;
    const value=palette.copy?.[entry[0]] || node.dataset.uiLabel;
    if(value && node.textContent!==value)writeText(node,value);
  });
  const customTokens = Object.entries(palette.tokens || {}).filter(([key,value]) => /^(--ui-color-[a-f0-9]{10}|--color-[a-z]+(?:-[0-9]{2,3})?)$/.test(key) && CSS.supports('color', value)).map(([key,value]) => key+':'+value+';').join('');
  if (!palette.use_palette) { if(style.textContent===scope+'{'+customTokens+'}') return; style.textContent=scope+'{'+customTokens+'}'; notify(); return; }
  // Palette accents must retain a readable foreground across every section.
  const luminance = (hex: string) => {
    const rgb = hex.slice(1).match(/../g)!.map(value => {
      const channel = parseInt(value, 16) / 255;
      return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
    });
    return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
  };
  const accentLuminance = luminance(palette.accent);
  const foregroundLuminance = luminance(palette.accent_text);
  const ratio = (Math.max(accentLuminance, foregroundLuminance) + .05) / (Math.min(accentLuminance, foregroundLuminance) + .05);
  const accentText = ratio >= 4.5 ? palette.accent_text : accentLuminance > .179 ? '#111111' : '#ffffff';
  const css = scope+'{'+customTokens+'}'+scope+'{--section-background:'+palette.background+';--section-surface:'+palette.surface+';--section-text:'+palette.text+';--section-muted:'+palette.muted+';--section-border:'+palette.border+';--section-accent:'+palette.accent+';--section-accent-text:'+accentText+';--color-bg-primary:'+palette.background+';--color-bg-secondary:'+palette.surface+';--color-text-primary:'+palette.text+';--color-text-secondary:'+palette.muted+';--color-text-muted:'+palette.muted+';--color-primary:'+palette.accent+';--workspace-primary:'+palette.accent+';background-color:var(--section-background)!important;color:var(--section-text)!important;}'+
    scope+' :is(.card,.reports-hero,.calendar-shell){background:color-mix(in srgb,var(--section-surface) '+Number(palette.opacity)+'%,transparent)!important;border-color:var(--section-border)!important;}'+
    scope+' :is(.btn-primary){background:var(--section-accent)!important;color:var(--section-accent-text)!important;border-color:var(--section-accent)!important;}';
  if(style.textContent!==css) {style.textContent=css;notify();}
}
export function AppearanceRuntime({section}:{section:Section}) {
  useEffect(()=>{
    let active=true;
    let pendingFrame = 0;
    const scheduleApply = () => {
      if (pendingFrame) return;
      pendingFrame = requestAnimationFrame(() => { pendingFrame = 0; if (active) apply(); });
    };
    const apply=()=>{
      styleSection(document,section,saved[section]);
      document.querySelectorAll<HTMLElement>('[data-appearance-shell]').forEach(shell=>{
        const owner=shell.dataset.appearanceOwner;
        const target:Section=owner && Object.hasOwn(sections,owner) ? owner as Section : 'workspace';
        styleSection(document,target,saved[target],shell);
      });
      const liveShellIds=new Set(Array.from(document.querySelectorAll<HTMLElement>('[data-appearance-shell]'),node=>'section-appearance-'+node.dataset.appearanceShell));
      document.querySelectorAll<HTMLStyleElement>('style[id^="section-appearance-"]').forEach(style=>{if(!liveShellIds.has(style.id))style.remove();});
      const frames=Array.from(document.querySelectorAll('iframe'));
      frameObservers.forEach((observer,doc)=>{if(!frames.some(frame=>{try{return frame.contentDocument===doc;}catch{return false;}})){observer.disconnect();frameObservers.delete(doc);}});
      frames.forEach(frame=>{
        try {
          if (new URL(frame.src).port === '3006') {
            frame.contentWindow?.postMessage({type:'viola:section-theme',tokens:saved['bio-link']?.tokens || {},copy:saved['bio-link']?.copy || {},palette:saved['bio-link']?.use_palette ? saved['bio-link'] : null},new URL(frame.src).origin);
            return;
          }
          const doc=frame.contentDocument; if(!doc) return;
          if (!doc.getElementById('workspace-viola-fonts')) {
            const fonts = doc.createElement('link');
            fonts.id = 'workspace-viola-fonts';
            fonts.rel = 'stylesheet';
            fonts.href = new URL('/viola-fonts.css', window.location.origin).href;
            doc.head.append(fonts);
          }
          const path=new URL(frame.contentWindow?.location.href || frame.src).pathname;
          const embedded=embeddedSection(path,section);
          styleSection(doc,embedded,saved[embedded]);
          if (!frameObservers.has(doc)) {
            const observer = new doc.defaultView!.MutationObserver(records => {
              if (records.every(record => (record.target.nodeType === 1 ? record.target as Element : record.target.parentElement)?.closest('#section-appearance'))) return;
              const themed = '[data-ui-copy],[data-ui-label],[data-ui-placeholder],[data-ui-aria-label],[data-ui-title],[data-section-title],[data-section-description],.dashboard-greeting,.dashboard-subtitle';
              const relevant = records.some(record => {
                const target = record.target.nodeType === 1 ? record.target as Element : record.target.parentElement;
                if (target?.closest(themed) || record.type === 'attributes') return true;
                return [...record.addedNodes].some(node => node.nodeType === 1 && ((node as Element).matches(themed) || (node as Element).querySelector(themed)));
              });
              if (relevant) scheduleApply();
            });
            observer.observe(doc.body,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['data-appearance-shell','data-appearance-owner','placeholder','aria-label','title','data-ui-copy','data-ui-label','data-ui-label-key','data-ui-placeholder','data-ui-aria-label','data-ui-title']}); frameObservers.set(doc,observer);
          }
        } catch { /* External client content is not themed. */ }
      });
    };
    const load=()=>{
      if (Date.now() - lastAppearanceLoad < 30000) return Promise.resolve();
      lastAppearanceLoad = Date.now();
      const startedAt=revision;
      return workspaceRequest('appearance').then(data=>{
        const values = data?.sections;
        if (!values || typeof values !== 'object' || Array.isArray(values)) {
          lastAppearanceLoad = 0;
          return;
        }
        if(revision===startedAt)publish(values);
      }).catch(()=>{lastAppearanceLoad=0;});
    };
    const frameObservers = new Map<Document, MutationObserver>();
    const observer=new MutationObserver(records=>{if(records.some(record=>((record.target.nodeType===1 ? record.target as Element : record.target.parentElement)?.matches('[data-appearance-shell],[data-ui-copy],[data-ui-label],[data-ui-placeholder],[data-ui-aria-label],[data-ui-title],[data-section-title],[data-section-description]')) || [...record.addedNodes,...record.removedNodes].some(node=>node instanceof Element && (node.matches('[data-appearance-shell],iframe,[data-ui-copy],[data-ui-label],[data-ui-placeholder],[data-ui-aria-label],[data-ui-title],[data-section-title],[data-section-description]') || node.querySelector('[data-appearance-shell],iframe,[data-ui-copy],[data-ui-label],[data-ui-placeholder],[data-ui-aria-label],[data-ui-title],[data-section-title],[data-section-description]')))))scheduleApply();});
    observer.observe(document.body,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['data-appearance-shell','data-appearance-owner','placeholder','aria-label','title','data-ui-copy','data-ui-label','data-ui-label-key','data-ui-placeholder','data-ui-aria-label','data-ui-title']});
    const ready=(event:MessageEvent)=>{if(event.data?.type!=='viola:theme-ready')return;const frame=Array.from(document.querySelectorAll('iframe')).find(frame=>frame.contentWindow===event.source);if(frame&&new URL(frame.src).origin===event.origin&&new URL(frame.src).port==='3006')apply();};
    window.addEventListener('message',ready);
    const frameLoaded = (event: Event) => { if (event.target instanceof HTMLIFrameElement) scheduleApply(); };
    listeners.add(apply);load();apply();document.addEventListener('load',frameLoaded,true);window.addEventListener('focus',load);
    return()=>{active=false;if(pendingFrame)cancelAnimationFrame(pendingFrame);window.removeEventListener('message',ready);observer.disconnect();frameObservers.forEach(observer=>observer.disconnect());listeners.delete(apply);document.removeEventListener('load',frameLoaded,true);window.removeEventListener('focus',load);};
  },[section]);
  return null;
}

export const appearanceState = {saved,listeners,publish};
