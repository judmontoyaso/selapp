// Run after npm run build. Requires PostgreSQL tools on PATH. Uses only a fresh loopback cluster.
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { execFileSync, spawn } = require('node:child_process');
const { mkdirSync, mkdtempSync, writeFileSync, unlinkSync, realpathSync, rmSync } = require('node:fs');
const { join, resolve, dirname } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { createServer } = require('node:net');

async function port() {
  const s = createServer();
  await new Promise((ok, fail) => s.once('error', fail).listen(0, '127.0.0.1', ok));
  const value = s.address().port;
  await new Promise(ok => s.close(ok));
  return value;
}

async function run() {
  const root = resolve(__dirname, '../..');
  process.chdir(root);
  const tmp = join(root, 'build');
  mkdirSync(tmp, {recursive:true});
  const dir = mkdtempSync(join(tmp, 'android-test-'));
  const data = join(dir, 'db');
  const pw = join(dir, 'initial.txt');
  const pgPort = await port();
  const dbPassword = randomBytes(24).toString('hex');
  const env = {...process.env, NEXT_TELEMETRY_DISABLED:'1', SELAPP_BIBLE_PROVIDER:'external', N8N_WEBHOOK_SECRET:'',
    NEXTAUTH_SECRET: randomBytes(32).toString('hex'),
    DATABASE_URL:'postgresql://selapp_test:'+dbPassword+'@127.0.0.1:'+pgPort+'/postgres',
  };
  const command = (file,args) => execFileSync(file,args,{env,stdio:'inherit',windowsHide:true});
  let running=false, server;
  try {
    writeFileSync(pw,dbPassword,{mode:0o600});
    command('initdb',['-D',data,'-U','selapp_test','--pwfile='+pw,'-A','scram-sha-256','--no-locale','-E','UTF8','--no-sync']);
    unlinkSync(pw);
    command('pg_ctl',['-D',data,'-l',join(dir,'pg.log'),'-o','-h 127.0.0.1 -p '+pgPort,'-w','start']);
    running=true;
    command(process.execPath,[require.resolve('prisma/build/index.js'),'db','push','--skip-generate']);
    const applyRelease=()=>execFileSync('psql',['-X','-h','127.0.0.1','-p',String(pgPort),'-U','selapp_test','-d','postgres','-v','ON_ERROR_STOP=1','-f','prisma/release-beta9.sql'],{env:{...env,PGPASSWORD:dbPassword},windowsHide:true});
    applyRelease();
    const webPort = await port();
    const base = env.NEXTAUTH_URL = 'http://127.0.0.1:'+webPort;
    server=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'start','-H','127.0.0.1','-p',String(webPort)],{env,windowsHide:true,stdio:'inherit'});
    for(let i=0;i<60;i++){
      if(server.exitCode!==null) throw Error('El servidor local se detuvo.');
      try { if((await fetch(base+'/privacidad',{redirect:'manual'})).status===200) break; } catch {}
      await delay(500);
    }
    assert.equal((await fetch(base+'/api/check-env')).status,404);
    const anonymous=await fetch(base+'/api/upload',{method:'POST',redirect:'manual'});
    assert.equal(anonymous.status,307);
    const query=base+'/api/versiculos/buscar?q=Juan%203%3A16&version=';
    assert.equal((await fetch(query+'invalid')).status,400);
    const external=await fetch(query+'ntv');
    assert.match(external.headers.get('cache-control'),/no-store/);
    const reading=await external.json();
    assert.equal(reading.external_url,'https://www.bible.com/es/bible/127/JHN.3.16.NTV');
    assert.equal(reading.text,undefined);
    for(const page of ['/privacidad','/eliminar-cuenta']) {
      const response=await fetch(base+page,{redirect:'manual'});
      assert.equal(response.status,200,page);
      assert.match(await response.text(),/mailto:ayuda@selapp\.co/);
    }
    console.log('OK · Páginas de privacidad y eliminación');
    let cookie='';
    const api=async(method,path,body,status=200)=>{
      const response=await fetch(base+'/api'+path,{method,redirect:'manual',
        headers:{'Content-Type':'application/json',...(cookie?{cookie}:{})},
        body:body?JSON.stringify(body):undefined});
      assert.equal(response.status,status,method+' '+path+' HTTP '+response.status);
      return response.json();
    };
    if (process.argv.includes('--flutter')) {
      const mobile = resolve(root, '../selapp_mobile');
      const flutter = spawn(process.platform==='win32' ? 'flutter.bat' : 'flutter',
        ['test', '--no-pub', '-r', 'expanded', 'test/loopback_test.dart'],
        { cwd:mobile, env:{...process.env,SELAPP_TEST_BASE:base}, shell:process.platform==='win32',
          stdio:'inherit', windowsHide:true, timeout:180000 });
      await new Promise((ok, fail) => {
        flutter.once('error', fail);
        flutter.once('exit', code => code === 0 ? ok() : fail(Error('Flutter falló (' + code + ')')));
      });
    }
    const email=randomUUID()+'@example.invalid';
    const password=randomBytes(16).toString('hex');
    const account={name:'Prueba Android',email,password};
    const registered=await api('POST','/auth/register',account);
    assert.ok(registered.user.id);
    assert.equal(registered.user.password,undefined);
    const login=await api('POST','/auth/mobile-login',{email,password});
    assert.equal(login.user.id,registered.user.id);
    cookie='__Secure-next-auth.session-token='+login.token+'; next-auth.session-token='+login.token;
    const daily=await api('GET','/verse-of-day');
    assert.equal(daily.provider,'external');
    assert.ok(daily.reference && daily.reading_url);
    await api('POST','/webhooks/n8n/verse-of-day',{},503);
    await api('POST','/devotionals-ai',{},503);
    const fav={referencia:'Juan 3:16',usfm:'JHN.3.16',bible_id:128,texto:'texto ficticio de cliente anterior'};
    const saved=await api('POST','/versiculos/favoritos',fav,201);
    assert.equal(saved.favorito.texto,'https://www.bible.com/es/bible/128/JHN.3.16.NVI');
    assert.equal((await api('POST','/versiculos/favoritos',fav)).duplicate,true);
    assert.equal((await api('GET','/versiculos/favoritos')).favoritos.length,1);
    await api('POST','/versiculos/favoritos',{...fav,usfm:'ROM.1.1'},400);
    console.log('OK · Versículo diario, compatibilidad con Beta 11 y favoritos');
    const disabled=await api('POST','/upload',{},403);
    assert.equal(disabled.code,'PHOTOS_PAUSED');
    console.log('OK · Fotos en pausa y NTV externa');
    assert.equal((await api('GET','/sermons?page=1&limit=50')).meta.total,0);
    console.log('OK · Registro, sesión móvil y listado');
    const change=async(action,church,preacher,status=200)=>
      (await api('POST','/churches',{action,church,preacher},status)).churches;
    for(const church of ['Central','Norte']){
      await change('church',church);
      await change('preacher',church,'Prueba');
      await change('defaultPreacher',church,'Prueba');
      await change('defaultChurch',church);
    }
    await change('defaultPreacher','Central','Desconocido',400);
    const list=await change('preacher',' central ','prueba');
    assert.equal(list.length,2);
    assert.equal(list[0].preachers.length,1);
    assert.deepEqual(list.filter(c=>c.isDefault).map(c=>c.name),['Norte']);
    const page=await fetch(base+'/churches',{headers:{cookie},redirect:'manual'});
    assert.equal(page.status,200);
    assert.match(await page.text(),/Iglesias y predicadores/);
    const privateId=randomUUID();
    await api('POST','/sermons',{id:privateId,title:'Privado',series:'Los salmos',pastor:'Ana',date:new Date().toISOString()});
    const reflection={sermonId:privateId,text:'Mi reflexión',tags:['Fe','fe','familia']};
    await api('PUT','/reflections',reflection);
    assert.deepEqual((await api('GET','/reflections'))[0].reflection.tags,['fe','familia']);
    assert.equal((await api('GET','/sermons/'+privateId)).reflection,undefined);
    const step={...reflection,step:'Llamar',due:'2026-12-20',done:false};
    await api('PUT','/reflections',{...step,due:'2026-02-30'},400);
    assert.equal((await api('PUT','/reflections',step)).step,'Llamar');
    assert.equal((await api('PUT','/reflections',{...step,done:true})).done,true);
    assert.equal((await api('PUT','/reflections',reflection)).done,true);
    assert.equal((await api('GET','/series'))[0].series,'Los salmos');
    assert.equal((await api('GET','/sermons?search=salmos')).meta.total,1);
    applyRelease();
    assert.equal((await api('GET','/reflections'))[0].reflection.step,'Llamar');
    if(process.argv.includes('--ui')){
      await api('POST','/sermons/'+privateId+'/messages',{id:randomUUID(),content:'<p>Esperanza y fe. Juan 3:16</p>'});
      await require('./web-flows.cjs')(base,login.token,privateId);
    }
    const {apiKey:assistant}=await api('POST','/mcp/keys',{name:'Ayudante',permissions:['read']},201);
    const rpc=async messages=>{
      const response=await fetch(base+'/api/mcp',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+assistant.key},body:JSON.stringify(messages)});
      assert.equal(response.status,200);
      return response.json();
    };
    const msg=(method,params={})=>({jsonrpc:'2.0',id:randomUUID(),method,params});
    await rpc([msg('initialize'),msg('tools/call',{name:'list_sermons',arguments:{search:'texto privado'}}),
      msg('tools/call',{name:'create_sermon',arguments:{title:'texto privado'}}),msg('tools/call',{name:'desconocido privado'}),msg('ping')]);
    const mcpHistory=await api('GET','/mcp/history');
    assert.deepEqual(mcpHistory.events.map(e=>e.outcome),['error','denied','ok','ok']);
    assert.equal(mcpHistory.events[3].category,'connection');
    assert.equal(mcpHistory.events[1].action,'create_sermon');
    assert.ok(!JSON.stringify(mcpHistory).includes('privado')&&!JSON.stringify(mcpHistory).includes(assistant.key));
    assert.equal((await api('GET','/mcp/history?filter=denied')).events.length,1);
    await rpc(Array.from({length:23},()=>msg('tools/list')));
    const first=await api('GET','/mcp/history?key='+assistant.id);
    assert.equal(first.events.length,25);
    assert.equal((await api('GET','/mcp/history?before='+first.next)).events.length,2);
    const fixture=new (require('@prisma/client').PrismaClient)({datasources:{db:{url:env.DATABASE_URL}}});
    try{
      const privateNote=await fixture.messages.create({data:{sermonId:privateId,content:'Nota de prueba privada',order:7,
        images:{create:{url:'https://example.invalid/sermon-images/privada.jpg',fileName:'privada.jpg',fileSize:123}}}});
      const mine=await api('GET','/sermons/'+privateId);
      assert.equal(mine.messages.find(m=>m.id===privateNote.id).images.length,1);
      const share=await api('POST','/sermons/'+privateId+'/share',{});
      assert.equal(new URL(share.url).origin,base);
      const html=await (await fetch(share.url)).text();
      assert.match(html,/Nota de prueba privada/);
      assert.doesNotMatch(html,/privada\.jpg|Prueba Android|Mi reflexión|Llamar/);
      const assistantRead=await rpc(msg('tools/call',{name:'get_sermon',arguments:{sermonId:privateId}}));
      assert.match(JSON.stringify(assistantRead),/Nota de prueba privada/);
      assert.doesNotMatch(JSON.stringify(assistantRead),/privada\.jpg|Mi reflexión|Llamar/);
      console.log('OK · Adjuntos visibles para su dueño y excluidos de enlaces y MCP');
      await fixture.mcpActivity.createMany({data:Array.from({length:500},()=>({userId:registered.user.id,keyId:assistant.id,action:'initialize',category:'connection',outcome:'ok'}))});
      await rpc(msg('resources/read',{uri:'sermons://recent'}));
      assert.equal(await fixture.mcpActivity.count({where:{userId:registered.user.id}}),500);
      const last=(await api('GET','/mcp/history?filter=read')).events[0];
      assert.equal(last.action,'sermons://recent');
      assert.equal(last.outcome,'ok');
    }finally{await fixture.$disconnect();}
    await api('DELETE','/mcp/keys?id='+assistant.id);
    assert.match((await api('GET','/mcp/history')).keys[0].name,/eliminada/);
    console.log('OK · Historial MCP, lotes, permisos, filtros y paginación');
    const original=cookie;
    cookie='';
    await api('GET','/churches',undefined,401);
    await api('GET','/mcp/history',undefined,401);
    const other=randomUUID()+'@example.invalid';
    await api('POST','/auth/register',{...account,email:other});
    const second=await api('POST','/auth/mobile-login',{email:other,password});
    cookie='__Secure-next-auth.session-token='+second.token+'; next-auth.session-token='+second.token;
    assert.deepEqual((await api('GET','/churches')).churches,[]);
    assert.deepEqual((await api('GET','/mcp/history')).events,[]);
    assert.deepEqual(await api('GET','/reflections'),[]);
    assert.deepEqual(await api('GET','/series'),[]);
    assert.equal((await api('GET','/versiculos/favoritos')).favoritos.length,0);
    await api('DELETE','/versiculos/favoritos?id='+saved.favorito.id,undefined,404);
    await api('PUT','/reflections',reflection,404);
    await api('DELETE','/account',{confirm:true,password});
    cookie=original;
    await api('DELETE','/sermons/'+privateId);
    console.log('OK · Directorios privados y valores predeterminados');
    const id=randomUUID(), note=randomUUID();
    const sermon={id,title:'Prueba de sincronización',church:'Norte',pastor:'Prueba',date:new Date().toISOString()};
    const path='/sermons/'+id;
    for(let i=0;i<2;i++){
      assert.equal((await api('POST','/sermons',sermon)).id,id);
      assert.equal((await api('POST',path+'/messages',{id:note,content:'Primera nota'})).id,note);
    }
    await api('PUT',path+'/messages/'+note,{content:'Segunda versión'});
    const detail=await api('GET',path);
    await change('defaultChurch','Central');
    assert.equal((await api('GET',path)).church,'Norte');
    assert.equal((await api('GET','/sermons?search=norte')).meta.total,1);
    await api('PUT',path,{church:'Central'});
    assert.equal((await api('GET',path)).church,'Central');
    await api('PUT',path,{church:null});
    assert.equal((await api('GET',path)).church,null);
    assert.equal(detail.messages.length,1);
    assert.equal(detail.messages[0].content,'Segunda versión');
    assert.equal((await api('GET','/sermons?page=1&limit=50')).meta.total,1);
    console.log('OK · Prédica, edición y reintentos sin duplicados');
    const date='2026-12-13';
    await api('POST','/diary',{date,gratitude:'Familia'});
    await api('POST','/diary',{date,moodScore:4});
    const entry=await api('GET','/diary?date='+date);
    assert.equal(entry.gratitude,'Familia');
    assert.equal(entry.moodScore,4);
    await api('DELETE','/diary?date='+date);
    await api('DELETE','/diary?date='+date);
    const passage='Salmos 23:1-4';
    assert.equal((await api('POST','/readings',{passage})).reading.seeds,10);
    const history=await api('GET','/readings?passage='+encodeURIComponent(passage));
    assert.deepEqual(history.completed,[passage]);
    console.log('OK · Diario, lectura y semillas');
    assert.equal((await api('DELETE','/account',{confirm:true,password})).deleted,true);
    const { PrismaClient }=require('@prisma/client');
    const prisma=new PrismaClient({datasources:{db:{url:env.DATABASE_URL}}});
    try{
      for(const table of ['user','mcpActivity','sermonReflection','church','sermons','messages','dailyReading','diaryEntry','images','versiculos_favoritos','apiKey','session','devotionalAnswer','pushSubscription'])assert.equal(await prisma[table].count(),0,table);
    }finally{await prisma.$disconnect();}
    console.log('OK · Eliminación y comprobación de registros en PostgreSQL');
  } finally {
    if(server && server.exitCode===null){
      const closed=new Promise(ok=>server.once('exit',ok));
      server.kill();
      await closed;
    }
    if(running)command('pg_ctl',['-D',data,'-m','fast','-w','stop']);
    if(dirname(realpathSync(dir))===realpathSync(tmp) && realpathSync(dir)===dir){
      rmSync(dir,{recursive:true,force:false,maxRetries:3});
    }
  }
}
run().catch(error=>{console.error(error.message, error.cause?.code ?? '');process.exitCode=1;});
