import { getAuthenticatedUser } from '@/lib/auth-user';
import { apifyConfig } from '@/lib/apify';
import { encryptSecret } from '@/lib/crypto';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
const schema=z.object({enabled:z.boolean(),roles:z.array(z.string().regex(/^[a-z0-9-]{1,80}$/)).max(50),keys:z.array(z.object({id:z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),token:z.string().min(1).max(512).optional()})).max(5)});
async function admin(){const u=await getAuthenticatedUser();return u?.role==='SUPER_ADMIN'&&u.status==='APPROVED';}
export async function GET(){if(!await admin())return Response.json({error:'Forbidden'},{status:403});const c=await apifyConfig();return Response.json({...c,keys:c.keys.map(k=>({id:k.id,configured:true}))},{headers:{'Cache-Control':'no-store'}});}
export async function PUT(req:Request){if(!await admin())return Response.json({error:'Forbidden'},{status:403});const parsed=schema.safeParse(await req.json().catch(()=>null));if(!parsed.success)return Response.json({error:'Invalid plugin configuration'},{status:400});const old=await apifyConfig();const c=parsed.data;const keys=c.keys.map(k=>({id:k.id,secret:k.token?encryptSecret(k.token):old.keys.find(o=>o.id===k.id)?.secret||''}));if(keys.some(k=>!k.secret)||new Set(keys.map(k=>k.id)).size!==keys.length)return Response.json({error:'Each key needs a unique label and token.'},{status:400});await prisma.systemSetting.upsert({where:{key:'APIFY_PLUGIN'},create:{key:'APIFY_PLUGIN',value:JSON.stringify({...c,keys})},update:{value:JSON.stringify({...c,keys})}});return Response.json({success:true});}
