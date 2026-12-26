import { useRef, useState } from 'react';
import { Check, ChevronDown, Cpu } from 'lucide-react';
const SHOWN = 60;
export default function ModelSelect({value,onChange,models,inherit=false,inheritLabel='Inherit default',label,placeholder='Select model'}:{value:string;onChange:(value:string)=>void;models:{id:string;name:string;avatar_url?:string|null;note?:string}[];inherit?:boolean;inheritLabel?:string;label?:string;placeholder?:string}) {
 const root=useRef<HTMLDetailsElement>(null);
 const [search,setSearch]=useState('');
 // The provider has about a thousand models: a closed list draws none of them, an open one the first matches.
 const [open,setOpen]=useState(false);
 const options:typeof models=[...(inherit?[{id:'',name:inheritLabel}]:[]),...models];
 if(value&&!options.some(m=>m.id===value))options.unshift({id:value,name:value});
 const matches=open?options.filter(m=>(m.name+' '+(m.note||m.id)).toLowerCase().includes(search.trim().toLowerCase())):[];
 const choose=(id:string)=>{onChange(id);setSearch('');if(root.current){root.current.open=false;root.current.querySelector('summary')?.focus();}};
 return <details ref={root} className='ai-model-select' onToggle={e=>setOpen(e.currentTarget.open)} onKeyDown={e=>{if(e.key==='Escape'&&root.current){root.current.open=false;root.current.querySelector('summary')?.focus();}}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node)&&root.current)root.current.open=false;}}>
 <summary aria-label={label?`${label}: ${options.find(m=>m.id===value)?.name||value||placeholder}`:undefined} data-inherited={inherit&&!value||undefined}><Cpu size={17} aria-hidden='true'/><span>{options.find(m=>m.id===value)?.name||value||placeholder}</span><ChevronDown size={16} aria-hidden='true'/></summary>
 {open&&<div className='ai-model-options'><input autoFocus={window.matchMedia('(pointer: fine)').matches} aria-label='Search models' placeholder='Search…' value={search} onChange={e=>setSearch(e.target.value)}/><div className='ai-model-results' role='group' aria-label='Available models'>{matches.slice(0,SHOWN).map(m=><button type='button' key={m.id} aria-pressed={m.id===value} onClick={()=>choose(m.id)}><span className='ai-model-icon'>{m.avatar_url ? <img src={m.avatar_url} alt='' className='h-full w-full rounded-full object-cover'/> : <Cpu size={17}/>}</span><span className='ai-model-copy'><span>{m.name||m.id}</span>{m.id&&<small>{m.note||m.id}</small>}</span>{m.id===value&&<Check size={16}/>}</button>)}{matches.length>SHOWN&&<p className='p-3 text-xs text-zinc-400'>{matches.length-SHOWN} more. Type to search.</p>}{!matches.length&&<p className='p-3 text-xs text-zinc-400'>Nothing found.</p>}</div></div>}
 </details>;
}
