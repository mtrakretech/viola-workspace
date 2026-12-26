import { useEffect, useState } from 'react';
import { Eye, EyeOff, RefreshCw } from 'lucide-react';
import { connectWorkspaceAI } from '../../calendar/WorkspaceAuth';

export default function Settings() {
 const [url,setUrl]=useState('https://9router.mtrsoft.work/v1'),[key,setKey]=useState(''),[hint,setHint]=useState(''),[visible,setVisible]=useState(false);
 const [models,setModels]=useState<{id:string;name:string}[]>([]);
 const [busy,setBusy]=useState(false),[ready,setReady]=useState(false),[message,setMessage]=useState('');
 const request=async(path:string,body?:object)=>{const r=await fetch('/api/admin/'+path,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Request failed');return d;};
 useEffect(()=>{let live=true;(async()=>{try{await connectWorkspaceAI();const [s,m]=await Promise.all([request('settings'),request('models')]);if(!live)return;setUrl(s.ninerouterBaseUrl);setHint(s.maskedKey);setModels(m.models);setReady(true);}catch(e){if(live)setMessage((e as Error).message);}})();return()=>{live=false;};},[]);
 const save=async()=>{await request('settings',{ninerouterBaseUrl:url,ninerouterApiKey:key.trim()||undefined});if(key){setHint('Configured securely');setKey('');}};
 const run=async(action:'save'|'sync')=>{setBusy(true);setMessage('');try{if(action==='sync'){await request('settings',{ninerouterBaseUrl:url,ninerouterApiKey:key.trim()||undefined});const d=await request('models',{action:'sync'});setModels(d.models);await save();setMessage(d.message+' Settings saved.');}else{await save();setMessage('Settings saved.');}}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}};
 const field='[color-scheme:dark] mt-2 w-full min-w-0 rounded-xl border border-white/15 bg-black/20 px-3 py-2.5 text-sm text-inherit focus:outline-none focus:ring-2 focus:ring-amber-200/50';
 return <div className='space-y-5 border-t border-white/10 p-4 sm:p-5'>
 <p className='text-xs text-zinc-400'>The connection to the AI provider. The key stays encrypted on the server. Which model the team uses is set in Models.</p>
 <fieldset disabled={!ready||busy} className='space-y-4 disabled:opacity-60'>
 <label className='block text-sm'>API base URL<input type='url' required className={field} value={url} onChange={e=>setUrl(e.target.value)}/></label>
 <label className='block text-sm'>API key<span className='relative block'><input autoComplete='new-password' type={visible?'text':'password'} className={field+' pr-12'} value={key} placeholder={hint?hint+' — leave empty to keep':'Enter API key'} onChange={e=>setKey(e.target.value)}/><button type='button' aria-label={visible?'Hide key':'Show key'} aria-pressed={visible} className='absolute right-1 top-2 grid h-10 w-10 place-items-center' onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></span></label>
 <div className='flex flex-wrap gap-2'><button type='button' className='rounded-xl bg-[var(--workspace-primary,#f4e8be)] px-4 py-2.5 text-sm font-semibold text-black' onClick={()=>void run('save')}>Save settings</button><button type='button' className='flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm' onClick={()=>void run('sync')}><RefreshCw size={15} className={busy?'animate-spin':''}/>Save &amp; sync new models</button></div>
 <p className='text-xs text-zinc-400'>{models.length} registered models. Sync preserves aliases and access settings.</p>
 </fieldset>{(!ready||busy)&&<p role='status' className='text-sm'>{busy?'Working…':'Connecting AI administration…'}</p>}{message&&<p role='status' className='break-words text-sm'>{message}</p>}
 </div>;
}
