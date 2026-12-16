const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const {readFile}=require("node:fs/promises");

module.exports=async function testWeb(base,token,id){
  assert.equal(new URL(base).hostname,"127.0.0.1");
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    for(const width of [390,1280]){
      const ctx=await browser.newContext({viewport:{width,height:844},locale:'es-CO',colorScheme:width===390?'dark':'light',acceptDownloads:true});
      await ctx.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
      const landing=await ctx.newPage();
      await landing.goto(base+'/');
      await landing.getByRole('heading',{name:'Tu fe continúa después del amén.'}).first().waitFor();
      await landing.waitForFunction(()=>Array.from(document.images).some(i=>i.src.endsWith('/vuelo/horizonte.svg')&&i.naturalWidth>0));
      await landing.evaluate(()=>document.fonts.ready);
      assert.ok(await landing.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await landing.screenshot({path:'build/vuelo-'+width+'.png'});
      const manifest=await (await ctx.request.get(base+'/manifest.json')).json();
      assert.equal(manifest.icons.length,4);
      for(const icon of manifest.icons)assert.equal((await ctx.request.get(base+icon.src)).status(),200);
      await landing.locator('footer a[href="mailto:ayuda@selapp.co"]').waitFor();
      await landing.goto(base+'/auth/signin');
      await landing.locator('img[src*="/vuelo/"]:visible').first().waitFor();
      await landing.close();
      await ctx.addCookies([{name:'next-auth.session-token',value:token,url:base,httpOnly:true}]);
      const page=await ctx.newPage();
      page.setDefaultTimeout(12000);
      const button=name=>page.getByRole('button',{name,exact:true}).first();
      await page.goto(base+'/settings');
      await page.locator('a[href="mailto:ayuda@selapp.co"]').first().waitFor();
      await page.goto(base+'/reflections');
      await page.getByText('Los salmos · Ana',{exact:false}).last().waitFor({state:"attached"});
      await page.getByText('Llamar',{exact:true}).waitFor();
      await page.waitForFunction(()=>!!navigator.serviceWorker?.controller);
      await page.getByRole('combobox',{name:'Filtrar por serie'}).first().selectOption({index:1});
      await button('Editar reflexión').click();
      assert.equal(await page.getByPlaceholder('¿Qué acción concreta quieres realizar?').filter({visible:true}).first().inputValue(),'Llamar');
      await button('Cancelar').click();
      await page.goto(base+'/sermons/'+id);
      await page.getByText('Juan 3:16 · NVI',{exact:true}).first().waitFor();
      await page.locator('a[href="https://www.bible.com/es/bible/128/JHN.3.16.NVI"]').first().waitFor();
      await button('Notas').click();
      await button('Insertar favorito').click();
      await button('Juan 3:16 (NVI)').click();
      assert.match(await page.locator('.tiptap').first().textContent(),/Juan 3:16/);
      await button('Exportar mensajes').click();
      for(const ext of ['md','pdf']){
        if(ext==='pdf')await button('Exportar mensajes').click();
        const downloaded=page.waitForEvent('download');
        await button((ext==='md'?'Markdown':'PDF')+' · 1').click();
        const bytes=await readFile(await (await downloaded).path());
        if(ext==='md'){
          assert.match(bytes.toString(),/Esperanza y fe/);
          assert.doesNotMatch(bytes.toString(),/Llamar|Mi reflexión/);
        }else assert.equal(bytes.subarray(0,4).toString(),'%PDF');
      }
      await page.goto(base+'/sermons');
      await button('Crear Sermón').click();
      await page.getByPlaceholder('Nombre de la serie').filter({visible:true}).first().waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await ctx.close();
      console.log('OK · Chrome, servicio PWA, series y archivos · '+width);
    }
  }finally{await browser.close();}
};
