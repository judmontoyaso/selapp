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
      await ctx.addCookies([{name:'next-auth.session-token',value:token,url:base,httpOnly:true}]);
      const page=await ctx.newPage();
      page.setDefaultTimeout(12000);
      const button=name=>page.getByRole('button',{name,exact:true}).first();
      await page.goto(base+'/reflections');
      await page.getByText('Los salmos · Ana',{exact:false}).last().waitFor({state:"attached"});
      await page.getByText('Llamar',{exact:true}).waitFor();
      await page.waitForFunction(()=>!!navigator.serviceWorker?.controller);
      await page.getByRole('combobox',{name:'Filtrar por serie'}).first().selectOption({index:1});
      await button('Editar reflexión').click();
      assert.equal(await page.getByPlaceholder('¿Qué acción concreta quieres realizar?').filter({visible:true}).first().inputValue(),'Llamar');
      await button('Cancelar').click();
      await page.goto(base+'/sermons/'+id);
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
