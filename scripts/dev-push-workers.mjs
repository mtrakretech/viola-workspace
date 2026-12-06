import {spawn} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const children=['apple','android','web'].map(platform=>{
 const queue='workspace-push-'+platform+(platform==='web'?',workspace-push':'');
 const child=spawn(path.join(root,'.local-runtime/php/php'),['artisan','queue:work','workspace-push','--queue='+queue,'--sleep=1','--timeout=25'],{cwd:path.join(root,'clients__calendar/cc_mtr_1'),stdio:'inherit'});
 child.on('error',error=>console.error(platform,error.message));return child;
});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{for(const child of children)child.kill(signal);});
