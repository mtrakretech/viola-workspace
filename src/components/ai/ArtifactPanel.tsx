import { useEffect, useRef, useState } from 'react';

type File = {name:string; content:string};
const previewPolicy = "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline' data:; img-src data: blob:; form-action 'none'; base-uri 'none'\">";

export function ArtifactPanel({conversationId, busy}: {conversationId:string; busy:boolean}) {
  const [open,setOpen] = useState(false);
  const [names,setNames] = useState<string[]>([]);
  const [selected,setSelected] = useState('');
  const [file,setFile] = useState<File|null>(null);
  const [preview,setPreview] = useState<string|null>(null);
  const [preparing,setPreparing] = useState(false);
  const generation = useRef(0);
  const [error,setError] = useState('');
  const endpoint = '/api/conversations/' + encodeURIComponent(conversationId) + '/artifacts';
  useEffect(() => {
    if (!open || busy) return;
    const controller = new AbortController();
    async function load() {
      try {
        setError('');
        const result = await fetch(endpoint,{signal:controller.signal});
        if (!result.ok) throw new Error('Could not load chat files.');
        const {files} = await result.json();
        if (!controller.signal.aborted) setNames(files.map((item:{name:string}) => item.name));
      } catch (e) { if (!controller.signal.aborted) setError((e as Error).message); }
    }
    void load();
    return () => controller.abort();
  }, [open, busy, endpoint]);
  useEffect(() => {
    if (!open || !selected || busy) return;
    const controller = new AbortController();
    async function load() {
      try {
        const result = await fetch(endpoint + '?name=' + encodeURIComponent(selected),{signal:controller.signal});
        if (!result.ok) throw new Error('Could not open this file.');
        const data = await result.json();
        if (!controller.signal.aborted) setFile(data.file);
      } catch (e) { if (!controller.signal.aborted) setError((e as Error).message); }
    }
    void load();
    return () => controller.abort();
  }, [open, selected, busy, endpoint]);

  function stopPreview() {
    generation.current++;
    setPreview(null);
    setPreparing(false);
  }

  async function startPreview() {
    if (!file) return;
    const version = ++generation.current;
    setPreparing(true);
    setError('');
    try {
      // Template contents stay inert in the workspace document.
      const template = document.createElement('template');
      template.innerHTML = file.content;
      // Keep declarative navigation and embedded documents out of previews.
      for (const node of template.content.querySelectorAll('meta[http-equiv], base, iframe, frame, object, embed')) node.remove();
      for (const link of template.content.querySelectorAll('a[href], area[href]')) {
        if (!(link.getAttribute('href') ?? '').startsWith('#')) link.removeAttribute('href');
        link.removeAttribute('target');
        link.removeAttribute('ping');
        link.removeAttribute('download');
      }
      for (const node of template.content.querySelectorAll('link')) {
        if (node.getAttribute('rel')?.toLowerCase() !== 'stylesheet') node.remove();
      }
      const refs = [...template.content.querySelectorAll('link[rel="stylesheet"][href],script[src]')];
      const assets = new Map<string, Promise<string>>();
      for (const element of refs) {
        const script = element.tagName === 'SCRIPT';
        const attr = script ? 'src' : 'href';
        const raw = element.getAttribute(attr) ?? '';
        const match = /^(?:\.\/)?([a-z0-9][a-z0-9_.-]*\.(?:js|css))$/i.exec(raw);
        if (!match || !match[1].toLowerCase().endsWith(script ? '.js' : '.css')) continue;
        const name = match[1].toLowerCase();
        if (!assets.has(name)) {
          if (assets.size >= 16) throw new Error('A preview can load up to 16 linked files.');
          assets.set(name, fetch(endpoint + '?name=' + encodeURIComponent(name)).then(async response => {
            if (!response.ok) throw new Error('Could not load ' + name + '.');
            const data = await response.json();
            return data.file.content as string;
          }));
        }
        const content = await assets.get(name)!;
        if (generation.current !== version) return;
        element.setAttribute(attr, 'data:' + (script ? 'text/javascript' : 'text/css') + ';charset=utf-8,' + encodeURIComponent(content));
        element.removeAttribute('integrity');
        element.removeAttribute('crossorigin');
      }
      if (generation.current === version) setPreview('<!doctype html>' + previewPolicy + template.innerHTML);
    } catch (e) {
      if (generation.current === version) setError((e as Error).message);
    } finally {
      if (generation.current === version) setPreparing(false);
    }
  }

  function download() {
    if (!file) return;
    const url = URL.createObjectURL(new Blob([file.content],{type:'application/octet-stream'}));
    const link = document.createElement('a');
    link.href = url; link.download = file.name; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url),1000);
  }

  return <details open={open} onToggle={event => {setOpen(event.currentTarget.open); if (!event.currentTarget.open) stopPreview();}} className="min-w-0 rounded-xl border border-white/15 bg-zinc-950 p-3 text-zinc-100">
    <summary className="cursor-pointer text-sm font-semibold">Chat files</summary>
    {open && <div className="mt-3 space-y-3">
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <select aria-label="Chat artifact" className="w-full rounded-lg bg-zinc-900 p-2" value={selected} onChange={e=>{setSelected(e.target.value);setFile(null);stopPreview();setError('');}}>
        <option value="">{names.length ? 'Select a file' : 'No files listed'}</option>
        {names.map(name => <option key={name}>{name}</option>)}
      </select>
      {file && <><div className="flex flex-wrap gap-3 text-sm">
        <button type="button" onClick={download}>Download</button>
        {file.name.endsWith('.html') && <button type="button" disabled={preparing} onClick={()=>preview ? stopPreview() : void startPreview()}>{preparing ? 'Preparing…' : preview ? 'Show source' : 'Run preview'}</button>}
      </div>
      {preview ? <iframe title="Isolated artifact preview" sandbox="allow-scripts" referrerPolicy="no-referrer" className="h-80 w-full rounded-lg bg-white" srcDoc={preview}/> : <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-black p-3 text-xs">{file.content}</pre>}</>}
    </div>}
  </details>;
}
