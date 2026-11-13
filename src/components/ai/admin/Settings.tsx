import ModelSelect from './ModelSelect';
import { useEffect, useState } from 'react';
import { Eye, EyeOff, RefreshCw } from 'lucide-react';
import { connectWorkspaceAI } from '../../calendar/WorkspaceAuth';

type Defaults = { global: string; roles: Record<string,string>; users: Record<string,string> };
export default function Settings() {
 const [url,setUrl]=useState('https://9router.mtrsoft.work/v1'),[key,setKey]=useState(''),[hint,setHint]=useState(''),[visible,setVisible]=useState(false);
 const [defaults,setDefaults]=useState<Defaults>({global:'cx/gpt-6-luna',roles:{},users:{}});
 const [models,setModels]=useState<{id:string;name:string}[]>([]),[users,setUsers]=useState<{id:string;displayName:string;email:string;avatar_url?:string|null}[]>([]);
 const [roles,setRoles]=useState<{id:string;name:string}[]>([]);
 const [role,setRole]=useState(''),[user,setUser]=useState(''),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[message,setMessage]=useState('');
 const request=async(path:string,body?:object)=>{const r=await fetch('/api/admin/'+path,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Request failed');return d;};
 useEffect(()=>{let live=true;(async()=>{try{await connectWorkspaceAI();const [s,m,u]=await Promise.all([request('settings'),request('models'),request('users')]);if(!live)return;setUrl(s.ninerouterBaseUrl);setHint(s.maskedKey);setDefaults(s.modelDefaults);setModels(m.models);const dr=await fetch('/clients-calendar/workspace/ai-directory');if(!dr.ok)throw new Error('Cannot load workspace roles');const directory=await dr.json();if(!live)return;setRoles(directory.roles.map((r:{slug:string;name:string})=>({id:r.slug,name:r.name})));setUsers(u.users.map((u:{email:string})=>({...u,avatar_url:directory.users.find((w:{email:string})=>w.email.toLowerCase()===u.email.toLowerCase())?.avatar_url})));setReady(true);}catch(e){if(live)setMessage((e as Error).message);}})();return()=>{live=false;};},[]);
 const save=async()=>{await request('settings',{ninerouterBaseUrl:url,ninerouterApiKey:key.trim()||undefined,modelDefaults:defaults});if(key){setHint('Configured securely');setKey('');}};
 const run=async(action:'save'|'sync')=>{setBusy(true);setMessage('');try{if(action==='sync'){await request('settings',{ninerouterBaseUrl:url,ninerouterApiKey:key.trim()||undefined});const d=await request('models',{action:'sync'});setModels(d.models);await save();setMessage(d.message+' Settings saved.');}else{await save();setMessage('Settings saved.');}}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}};
 const field='[color-scheme:dark] mt-2 w-full min-w-0 rounded-xl border border-white/15 bg-black/20 px-3 py-2.5 text-sm text-inherit focus:outline-none focus:ring-2 focus:ring-amber-200/50';
 const picker=(value:string,change:(v:string)=>void,inherit=false)=><ModelSelect value={value} onChange={change} models={models} inherit={inherit}/>;
 const assign=(kind:'roles'|'users',id:string,value:string)=>setDefaults(d=>{const entries={...d[kind]};if(value)entries[id]=value;else delete entries[id];return {...d,[kind]:entries};});
 return <div className='space-y-5 border-t border-white/10 p-4 sm:p-5'>
 <p className='text-xs text-zinc-400'>Provider credentials stay encrypted on the server. User default overrides role default, then global.</p>
 <fieldset disabled={!ready||busy} className='space-y-4 disabled:opacity-60'>
 <label className='block text-sm'>API base URL<input type='url' required className={field} value={url} onChange={e=>setUrl(e.target.value)}/></label>
 <label className='block text-sm'>API key<span className='relative block'><input autoComplete='new-password' type={visible?'text':'password'} className={field+' pr-12'} value={key} placeholder={hint?hint+' — leave empty to keep':'Enter API key'} onChange={e=>setKey(e.target.value)}/><button type='button' aria-label={visible?'Hide key':'Show key'} aria-pressed={visible} className='absolute right-1 top-2 grid h-10 w-10 place-items-center' onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></span></label>
 <label className='block text-sm'>Global default{picker(defaults.global,v=>setDefaults({...defaults,global:v}))}</label>
 <div className='grid gap-4 sm:grid-cols-3'>
 <div className='text-sm'>Select user<ModelSelect value={user} onChange={v=>{setUser(v);if(v)setRole('');}} models={[{id:'',name:'Select user'},...users.map(u=>({id:u.id,name:u.displayName,avatar_url:u.avatar_url}))]}/></div>
 <div className='text-sm'>Select role<ModelSelect value={role} onChange={v=>{setRole(v);if(v)setUser('');}} models={[{id:'',name:'Select role'},...roles]}/></div>
 <div className='text-sm'>Assigned model{user?picker(defaults.users[user]||'',v=>assign('users',user,v),true):role?picker(defaults.roles[role]||'',v=>assign('roles',role,v),true):<p className='mt-2 text-xs text-zinc-400'>Select a user or role.</p>}</div>
 </div>
 {Object.entries(defaults.roles).map(([r,m])=><button type='button' key={r} className='block text-xs text-zinc-400' onClick={()=>setRole(r)}>{r}: {m}</button>)}
 <div className='flex flex-wrap gap-2'><button type='button' className='rounded-xl bg-[var(--workspace-primary,#f4e8be)] px-4 py-2.5 text-sm font-semibold text-black' onClick={()=>void run('save')}>Save settings</button><button type='button' className='flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm' onClick={()=>void run('sync')}><RefreshCw size={15} className={busy?'animate-spin':''}/>Save &amp; sync new models</button></div>
 <p className='text-xs text-zinc-400'>{models.length} registered models. Sync preserves aliases and access settings.</p>
 </fieldset>{(!ready||busy)&&<p role='status' className='text-sm'>{busy?'Working…':'Connecting AI administration…'}</p>}{message&&<p role='status' className='break-words text-sm'>{message}</p>}
 </div>;
}
