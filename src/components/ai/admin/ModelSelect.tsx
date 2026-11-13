import { useRef, useState } from 'react';
import { Check, ChevronDown, Cpu } from 'lucide-react';
export default function ModelSelect({value,onChange,models,inherit=false}:{value:string;onChange:(value:string)=>void;models:{id:string;name:string;avatar_url?:string|null}[];inherit?:boolean}) {
 const root=useRef<HTMLDetailsElement>(null);
 const [search,setSearch]=useState('');
 const options=[...(inherit?[{id:'',name:'Inherit default'}]:[]),...models];
 if(value&&!options.some(m=>m.id===value))options.unshift({id:value,name:value});
 const choose=(id:string)=>{onChange(id);setSearch('');if(root.current){root.current.open=false;root.current.querySelector('summary')?.focus();}};
 return <details ref={root} className='ai-model-select' onKeyDown={e=>{if(e.key==='Escape'&&root.current){root.current.open=false;root.current.querySelector('summary')?.focus();}}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node)&&root.current)root.current.open=false;}}>
 <summary><Cpu size={17} aria-hidden='true'/><span>{options.find(m=>m.id===value)?.name||value||'Select model'}</span><ChevronDown size={16} aria-hidden='true'/></summary>
 <div className='ai-model-options'><input aria-label='Search models' placeholder='Search models…' value={search} onChange={e=>setSearch(e.target.value)}/><div className='ai-model-results' role='group' aria-label='Available models'>{options.filter(m=>(m.name+' '+m.id).toLowerCase().includes(search.toLowerCase())).map(m=><button type='button' key={m.id} aria-pressed={m.id===value} onClick={()=>choose(m.id)}><span className='ai-model-icon'>{'avatar_url' in m && m.avatar_url ? <img src={m.avatar_url} alt='' className='h-full w-full rounded-full object-cover'/> : <Cpu size={17}/>}</span><span className='ai-model-copy'><span>{m.name||m.id}</span>{m.id&&<small>{m.id}</small>}</span>{m.id===value&&<Check size={16}/>}</button>)}</div></div>
 </details>;
}
