const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('src/components/viola/MetaAdsReport.tsx','utf8');
const start=source.indexOf('    let active = true;');
const end=source.indexOf('  }, [id,',start);
let data={campaign:{id:'1'}},busy=false,error='',calls=[];
const ctx={id:'1',since:'2026-11-01',until:'2026-11-21',refresh:0,displayedQuery:{current:'campaign_id=1&since=2026-11-01&until=2026-11-21'},consumedRefresh:{current:0},URLSearchParams,setData:v=>data=v,setBusy:v=>busy=v,setError:v=>error=v,workspaceRequest:url=>{calls.push(url);return Promise.reject(Error('Offline'))}};
(async()=>{
 vm.runInNewContext('(function(){'+source.slice(start,end)+'})()',ctx);
 assert.equal(data.campaign.id,'1');assert.equal(busy,true);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(error,'Offline');assert.equal(busy,false);
 ctx.id='2';ctx.refresh=1;vm.runInNewContext('(function(){'+source.slice(start,end)+'})()',ctx);
 assert.equal(data,null);assert.match(calls.at(-1),/fresh=1/);
 await new Promise(resolve=>setImmediate(resolve));console.log('report-refresh: 6 checks passed');
})();
