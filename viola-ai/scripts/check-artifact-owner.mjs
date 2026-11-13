import sharp from 'sharp';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const base = 'http://127.0.0.1:3092';
const database = new URL(process.env.DATABASE_URL);
assert.equal(database.hostname, '127.0.0.1');
assert.equal(database.pathname, '/viola_ai_local');
const db = new PrismaClient();
const ids = [];
const uploadRoot = path.resolve("private-uploads");
const fixturePaths = [];
const password = randomUUID();
async function login(email) {
  const csrf = await fetch(base + '/api/auth/csrf');
  const cookies = response => response.headers.getSetCookie().map(s => s.split(';')[0]).join('; ');
  const { csrfToken } = await csrf.json();
  const result = await fetch(base + '/api/auth/callback/credentials', {
    method:'POST', redirect:'manual',
    headers:{cookie:cookies(csrf),'content-type':'application/x-www-form-urlencoded','X-Auth-Return-Redirect':'1'},
    body:new URLSearchParams({csrfToken,email,password,callbackUrl:base}),
  });
  const cookie = cookies(result);
  const session = await fetch(base + '/api/auth/session',{headers:{cookie}});
  assert.equal((await session.json()).user?.email,email,'Fixture signed in');
  return cookie;
}
try {
  const users = [];
  for (let i=0;i<2;i++) {
    const user = await db.user.create({data:{email:randomUUID()+'@example.test',passwordHash:await bcrypt.hash(password,10),displayName:'Artifact smoke fixture',status:'APPROVED'}});
    users.push(user); ids.push(user.id);
  }
  const [owner, stranger] = await Promise.all(users.map(user=>login(user.email)));
  const chat = await db.conversation.create({data:{userId:users[0].id,title:'Artifact smoke fixture',modelId:'test'}});
  const image = await sharp({create:{width:16,height:16,channels:3,background:'#123456'}}).png().toBuffer();
  const form = new FormData();
  form.append('conversationId',chat.id);
  form.append('file',new Blob([image],{type:'image/png'}),'clipboard.png');
  const upload = cookie => fetch(base+'/api/uploads',{method:'POST',headers:{cookie},body:form});
  assert.equal((await upload(stranger)).status,404);
  const uploaded = await upload(owner);
  assert.equal(uploaded.status,201,await uploaded.clone().text());
  const {attachment} = await uploaded.json();
  const stored = await db.attachment.findUniqueOrThrow({where:{id:attachment.id}});
  fixturePaths.push(stored.storagePath);
  assert.equal(attachment.mimeType,'image/png');
  const imageResponse = await fetch(base+'/api/uploads/'+attachment.id,{headers:{cookie:owner}});
  assert.equal(imageResponse.status,200);
  assert.deepEqual(Buffer.from(await imageResponse.arrayBuffer()),image);
  assert.equal((await fetch(base+'/api/uploads/'+attachment.id,{headers:{cookie:stranger}})).status,404);
  console.log('Passed: authenticated image upload, exact image bytes, and cross-account denial.');
  const endpoint = base+'/api/conversations/'+chat.id+'/artifacts';
  const write = (cookie,name,content) => fetch(endpoint,{method:'PUT',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({name,content})});
  assert.equal((await write(owner,'../escape.html','test')).status,400);
  assert.equal((await write(owner,'index.html','<p>Fixture</p>')).status,200);
  assert.equal((await (await fetch(endpoint,{headers:{cookie:owner}})).json()).files[0].name,'index.html');
  assert.equal((await (await fetch(endpoint+'?name=index.html',{headers:{cookie:owner}})).json()).file.content,'<p>Fixture</p>');
  for (const suffix of ['', '?name=index.html']) assert.equal((await fetch(endpoint+suffix,{headers:{cookie:stranger}})).status,404);
  assert.equal((await write(stranger,'index.html','other')).status,404);
  assert.equal((await (await fetch(endpoint+'?name=index.html',{headers:{cookie:owner}})).json()).file.content,'<p>Fixture</p>');
  const conversation = base + '/api/conversations/' + chat.id;
  for (let i=0;i<83;i++) {
    await db.message.create({data:{conversationId:chat.id,role:i%2?'assistant':'user',content:'Turn '+i,createdAt:new Date(1700000000000+Math.floor(i/2)*1000)}});
  }
  const original = await fetch(conversation,{headers:{cookie:owner}}).then(r=>r.json());
  let cursor = '';
  let idsFromPages = [];
  const pageSizes = [];
  do {
    const response = await fetch(conversation+'?history=recent'+(cursor?'&before='+encodeURIComponent(cursor):''),{headers:{cookie:owner}});
    assert.equal(response.status,200);
    const page = await response.json();
    pageSizes.push(page.conversation.messages.length);
    idsFromPages = [...page.conversation.messages.map(m=>m.id), ...idsFromPages];
    cursor = page.before;
    assert.ok(pageSizes.length <= 3);
  } while (cursor);
  assert.deepEqual(pageSizes,[40,40,3]);
  assert.deepEqual(idsFromPages,original.conversation.messages.map(m=>m.id));
  const index = original.conversation.messages.findIndex((m,i)=>i>10 && m.role==='user');
  const messageId = original.conversation.messages[index].id;
  const bytes = Buffer.from('Fork attachment fixture\n');
  const storagePath = randomUUID();
  await mkdir(uploadRoot,{recursive:true});
  await writeFile(path.join(uploadRoot,storagePath),bytes,{flag:'wx'});
  fixturePaths.push(storagePath);
  const sourceFile = await db.attachment.create({data:{
    userId:users[0].id,conversationId:chat.id,messageId,storagePath,
    originalName:'fixture.txt',mimeType:'text/plain',sizeBytes:bytes.length,extractedText:bytes.toString(),
  }});
  const fork = (cookie,edit) => fetch(conversation+'/fork',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({messageId,edit})});
  assert.equal((await fork(stranger,false)).status,404);
  for(const edit of [false,true]) {
    const response = await fork(owner,edit);
    assert.equal(response.status,201);
    const {conversationId,draftAttachments} = await response.json();
    const copied = await db.attachment.findFirstOrThrow({where:{conversationId}});
    fixturePaths.push(copied.storagePath);
    assert.notEqual(copied.id,sourceFile.id);
    assert.notEqual(copied.storagePath,sourceFile.storagePath);
    assert.equal(copied.extractedText,sourceFile.extractedText);
    if (edit) {
      assert.equal(copied.messageId,null);
      assert.equal(draftAttachments[0].id,copied.id);
    } else {
      const copiedMessage = await db.message.findUniqueOrThrow({where:{id:copied.messageId}});
      assert.equal(copiedMessage.content,original.conversation.messages[index].content);
    }
    const download = await fetch(base+'/api/uploads/'+copied.id,{headers:{cookie:owner}});
    assert.equal(download.status,200);
    assert.deepEqual(Buffer.from(await download.arrayBuffer()),bytes);
    assert.equal((await fetch(base+'/api/uploads/'+copied.id,{headers:{cookie:stranger}})).status,404);
    const branch = await fetch(base+'/api/conversations/'+conversationId,{headers:{cookie:owner}}).then(r=>r.json());
    assert.deepEqual(branch.conversation.messages.map(m=>m.content),original.conversation.messages.slice(0,index+(edit?0:1)).map(m=>m.content));
  }
  assert.equal(await db.message.count({where:{conversationId:chat.id}}),83);
  if (process.env.VIOLA_CHECK_ARTIFACT_MODEL === '1') {
    const modelId = 'cx/gpt-6-luna';
    assert.ok(await db.model.findFirst({where:{id:modelId,isActive:true,supportsTools:true}}));
    await db.modelGrant.upsert({where:{userId_modelId:{userId:users[0].id,modelId}},create:{userId:users[0].id,modelId,displayName:modelId},update:{}});
    const result = await fetch(base+'/api/chat',{
      method:'POST',headers:{cookie:owner,'content-type':'application/json'},
      body:JSON.stringify({conversationId:chat.id,modelId,message:'Use artifact_save to save a file named model-fixture.html containing <p>Viola artifact fixture</p>. Then use artifact_read to read the saved file back.'}),
      signal:AbortSignal.timeout(60000),
    });
    assert.equal(result.status,200);
    const events = (await result.text()).split('\n').filter(line=>line.startsWith('data: ')).map(line=>JSON.parse(line.slice(6)));
    assert.ok(events.some(e=>e.type==='done'),'Chat completed');
    assert.ok(events.some(e=>e.type==='tool_start' && e.name==='artifact_save'),'Model invoked save');
    assert.ok(events.some(e=>e.type==='tool_start' && e.name==='artifact_read'),'Model invoked read');
    const saved = await fetch(endpoint+'?name=model-fixture.html',{headers:{cookie:owner}});
    assert.equal(saved.status,200);
    assert.match((await saved.json()).file.content,/Viola artifact fixture/);
    console.log('Passed: live model saved and read a chat artifact; owner API returned its content.');
  }
  if (process.env.VIOLA_CHECK_MEMORY === '1') {
    const model = await db.model.findFirstOrThrow({where:{id:'cx/gpt-6-luna',isActive:true}});
    await db.modelGrant.upsert({where:{userId_modelId:{userId:users[0].id,modelId:model.id}},create:{userId:users[0].id,modelId:model.id,displayName:model.id},update:{}});
    await db.conversation.update({where:{id:chat.id},data:{modelId:model.id}});
    const client = await db.client.create({data:{name:'Memory fixture',slug:randomUUID(),createdById:users[0].id}});
    const answer = await db.message.create({data:{conversationId:chat.id,role:'assistant',content:'Memory fixture approved the blue logo for the July launch.'}});
    const save = (cookie,body) => fetch(base+'/api/clients/'+client.id+'/save-response',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({messageId:answer.id,...body})});
    const preview = await save(owner,{preview:true});
    assert.equal(preview.status,200,'Provider generated a preview');
    const {summary,approval} = await preview.json();
    assert.ok(summary.trim());
    assert.equal(await db.clientMemoryFile.count({where:{clientId:client.id}}),0);
    assert.equal((await save(stranger,{approval})).status,403);
    const tampered = approval.slice(0,-2)+(approval.at(-2)==='a'?'b':'a')+approval.at(-1);
    assert.equal((await save(owner,{approval:tampered})).status,400);
    assert.equal(await db.clientMemoryFile.count({where:{clientId:client.id}}),0);
    assert.equal((await save(owner,{approval})).status,200);
    const saved = await db.clientMemoryFile.findFirstOrThrow({where:{clientId:client.id}});
    assert.ok(saved.content.endsWith(summary+'\n'));
    console.log('Passed: real memory preview, no write before approval, tamper and cross-account denial, exact summary saved.');
  }
  console.log('Passed: three history pages with tied timestamps; fork and edit prefixes; original history intact; independent attachment bytes and permissions.');
  console.log('Passed: signed-in owner save/list/read, filename validation, cross-account denial and unchanged contents.');
} finally {
  await Promise.allSettled(fixturePaths.map(name=>unlink(path.join(uploadRoot,name))));
  await db.user.deleteMany({where:{id:{in:ids}}});
  await db.$disconnect();
}
