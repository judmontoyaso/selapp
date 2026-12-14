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
  const env = {...process.env, NEXT_TELEMETRY_DISABLED:'1',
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
    const webPort = await port();
    const base = env.NEXTAUTH_URL = 'http://127.0.0.1:'+webPort;
    server=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'start','-H','127.0.0.1','-p',String(webPort)],{env,windowsHide:true,stdio:'inherit'});
    for(let i=0;i<60;i++){
      if(server.exitCode!==null) throw Error('El servidor local se detuvo.');
      try { if((await fetch(base+'/privacidad',{redirect:'manual'})).status===200) break; } catch {}
      await delay(500);
    }
    for(const page of ['/privacidad','/eliminar-cuenta']) {
      const response=await fetch(base+page,{redirect:'manual'});
      assert.equal(response.status,200,page);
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
    assert.equal((await api('GET','/sermons?page=1&limit=50')).meta.total,0);
    console.log('OK · Registro, sesión móvil y listado');
    const id=randomUUID(), note=randomUUID();
    const sermon={id,title:'Prueba de sincronización',pastor:'Prueba',date:new Date().toISOString()};
    const path='/sermons/'+id;
    for(let i=0;i<2;i++){
      assert.equal((await api('POST','/sermons',sermon)).id,id);
      assert.equal((await api('POST',path+'/messages',{id:note,content:'Primera nota'})).id,note);
    }
    await api('PUT',path+'/messages/'+note,{content:'Segunda versión'});
    const detail=await api('GET',path);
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
      for(const table of ['user','sermons','messages','dailyReading','diaryEntry'])assert.equal(await prisma[table].count(),0,table);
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
