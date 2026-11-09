const fs=require("node:fs"),vm=require("node:vm"),crypto=require("node:crypto");
const file="clients__calendar/cc_mtr_1/public/social-brief/app.js";
let source=fs.readFileSync(file,"utf8");
const context={};vm.createContext(context);
vm.runInContext(source.slice(source.indexOf("const COPY ="),source.indexOf("const SOCIAL_PLATFORMS"))+";this.copy=COPY;",context);
const path="src/components/branding/interface-copy.json",catalog=JSON.parse(fs.readFileSync(path)),keys={};
for(const [lang,groups] of Object.entries(context.copy))for(const group of ["ui","sections","fields","options"])for(const [name,value] of Object.entries(groups[group]||{}))for(const [index,text] of (Array.isArray(value)?value:[value]).entries()){
 if(typeof text!=="string"||!text.trim())continue;
 const key="copy-"+crypto.createHash("sha256").update(file+":"+[lang,group,name,index].join(".")).digest("hex").slice(0,12);
 keys[[lang,group,name,index].join(".")]=key;catalog[key]={text,file,dynamic:true,context:[lang,group,name,index].join(" · ")};
}
source=source.replace(/^const WORKSPACE_COPY_KEYS = .*;\n/m,"");
source="const WORKSPACE_COPY_KEYS = "+JSON.stringify(keys)+";\n"+source;
fs.writeFileSync(file,source);fs.writeFileSync(path,JSON.stringify(catalog,null,2)+"\n");
console.log(Object.keys(keys).length+" localized interface defaults catalogued");
