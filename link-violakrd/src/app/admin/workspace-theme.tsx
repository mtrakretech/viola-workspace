'use client';
import { useEffect } from 'react';

/** Only the local workspace parent may theme the embedded administration UI. */
export function WorkspaceTheme() {
  useEffect(() => {
    if (window.parent === window) return;
    const allowed = new Set(['http://localhost:3000', 'http://127.0.0.1:3000']);
    let style: HTMLStyleElement | null = null;
    let copy: Record<string,string> = {};
    const writeText=(node:HTMLElement,value:string)=>{
      if(node.textContent===value)return;
      if(node.childNodes.length===1 && node.firstChild?.nodeType===3)node.firstChild.nodeValue=value;
      else node.textContent=value;
    };
    const applyCopy = () => {
      for(const attribute of ['placeholder','aria-label','title'])document.querySelectorAll<HTMLElement>('[data-ui-'+attribute+']').forEach(node=>{
        const marker='data-original-'+attribute,value=copy[node.getAttribute('data-ui-'+attribute)!];
        if(value){
          if(!node.hasAttribute(marker) && !node.hasAttribute(attribute))node.setAttribute(marker+'-absent','true');
          if(!node.hasAttribute(marker))node.setAttribute(marker,node.getAttribute(attribute)||'');
          if(node.getAttribute(attribute)!==value)node.setAttribute(attribute,value);
        } else if(node.hasAttribute(marker)){
          if(node.hasAttribute(marker+'-absent'))node.removeAttribute(attribute);
          else node.setAttribute(attribute,node.getAttribute(marker)!);
          node.removeAttribute(marker);node.removeAttribute(marker+'-absent');
        }
      });
      document.querySelectorAll<HTMLElement>('[data-ui-copy]').forEach(node => {
      const key=node.dataset.uiCopy!;
      const value=copy[key];
      if(value !== undefined) {
        if(node.dataset.originalUiText === undefined) node.dataset.originalUiText=node.textContent || '';
        writeText(node,value);
      } else if(node.dataset.originalUiText !== undefined) {
        writeText(node,node.dataset.originalUiText);
        delete node.dataset.originalUiText;
      }
    });
    };
    const observer=new MutationObserver(records=>{
      if(records.some(record=>((record.target.nodeType===1 ? record.target as Element : record.target.parentElement)?.matches('[data-ui-copy],[data-ui-placeholder],[data-ui-aria-label],[data-ui-title]')) || Array.from(record.addedNodes).some(node=>node instanceof Element && (node.matches('[data-ui-copy],[data-ui-placeholder],[data-ui-aria-label],[data-ui-title]') || node.querySelector('[data-ui-copy],[data-ui-placeholder],[data-ui-aria-label],[data-ui-title]')))))applyCopy();
    });
    observer.observe(document.body || document.documentElement,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['placeholder','aria-label','title','data-ui-copy','data-ui-label','data-ui-label-key','data-ui-placeholder','data-ui-aria-label','data-ui-title']});
    const receive = (event: MessageEvent) => {
      if (event.source !== window.parent || !allowed.has(event.origin) || event.data?.type !== 'viola:section-theme') return;
      const incoming=event.data.copy;
      copy=incoming && typeof incoming==='object' && !Array.isArray(incoming) ? Object.fromEntries(Object.entries(incoming).filter(([key,value])=>/^copy-[a-f0-9]{12}$/.test(key) && typeof value==='string' && value.length>0 && value.length<=500)) as Record<string,string> : {};
      applyCopy();
      const values = event.data.tokens;
      if (!values || typeof values !== 'object' || Array.isArray(values)) return;
      const declarations = Object.entries(values).filter(([key,value]) => /^(--ui-color-[a-f0-9]{10}|--color-[a-z]+(?:-[0-9]{2,3})?)$/.test(key) && typeof value === 'string' && value.length <= 100 && CSS.supports('color', value)).map(([key,value]) => key + ':' + value + ';').join('');
      if (!style) { style=document.createElement('style'); style.id='workspace-section-theme'; document.head.append(style); }
      const palette = event.data.palette;
      const colors = ['background','surface','text','muted','border','accent','accent_text'];
      const valid = palette && colors.every(key => typeof palette[key] === 'string' && /^#[a-f0-9]{6}$/i.test(palette[key]));
      const paletteCss = valid ? 'body{background:'+palette.background+'!important;color:'+palette.text+'!important;--color-bg-primary:'+palette.background+';--color-bg-secondary:'+palette.surface+';--color-text-primary:'+palette.text+';--color-text-muted:'+palette.muted+';--color-primary:'+palette.accent+';}body :is(input,select,textarea){background:'+palette.surface+';color:'+palette.text+';border-color:'+palette.border+';}' : '';
      style.textContent='body{'+declarations+'}'+paletteCss;
    };
    window.addEventListener('message', receive);
    for (const origin of allowed) window.parent.postMessage({type:'viola:theme-ready'},origin);
    return () => { observer.disconnect(); copy={}; applyCopy(); window.removeEventListener('message',receive); style?.remove(); };
  }, []);
  return null;
}
