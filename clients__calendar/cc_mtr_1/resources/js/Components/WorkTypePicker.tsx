import { Listbox } from '@headlessui/react';
import { Palette, Video, ChevronDown } from 'lucide-react';
export default function WorkTypePicker({value,onChange,options}:{value:string;onChange:(value:string)=>void;options:{id:number;name:string}[]}) {
 const selected=options.find(option=>String(option.id)===value);
 const render=(name:string)=>{const reel=/reel|video/i.test(name);const Glyph=reel?Video:Palette;return <span style={{display:'flex',alignItems:'center',gap:8,color:reel?'#fb4b55':'#facc15'}}><Glyph size={18} aria-hidden="true"/>{name}</span>};
 return <Listbox value={value} onChange={onChange}><div style={{position:'relative'}}><Listbox.Button type="button" aria-label="Work type" style={{width: "100%", minHeight: 46, padding: "10px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, textAlign: "left"}}>{selected?render(selected.name):'Work type'}<ChevronDown style={{ flexShrink: 0, marginLeft: "auto" }} size={16} aria-hidden="true" /></Listbox.Button><Listbox.Options style={{position:'absolute',top:'100%',left:0,right:0,zIndex:50,background:'#202124',border:'1px solid #444',borderRadius:12,padding:6,listStyle:'none'}}>{options.map(option=><Listbox.Option key={option.id} value={String(option.id)} style={{padding:10,cursor:'pointer'}}>{render(option.name)}</Listbox.Option>)}</Listbox.Options></div></Listbox>;
}
