const {test} = require("node:test");
const assert = require("node:assert/strict");
require("tsx/cjs");
const {parseReferenceToUSFM,BIBLE_VERSIONS} = require("../src/lib/youversion.ts");
const {noteCitations} = require("../src/lib/verse-extract.ts");
const {resolvePassage,parsePassage} = require("../src/lib/passage-provider.ts");
const {safeNote} = require("../src/lib/safe-note.ts");
test("Notas y versiones sin duplicados",()=>{
  assert.deepEqual(noteCitations("<p>Juan 3:16, Jn 3:16 y 1 Juan 2:1–3 (NBLA)</p>"),[
    {reference:"Juan 3:16",version:"nvi"},{reference:"1 Juan 2:1-3",version:"nbla"}]);
  assert.deepEqual(noteCitations("<p>Juan 3:16</p><blockquote><strong>Juan 3:16 (NVI):</strong> Texto anterior</blockquote>"),[]);
  assert.deepEqual(noteCitations("Juan 3:0, Juan 3:16-2 o Juan 3"),[]);
  assert.equal(parseReferenceToUSFM("1 Juan 2:1–3"),"1JN.2.1-3");
  assert.equal(parseReferenceToUSFM("Juan 3:16-2"),null);
});
test("Texto y notas del editor se presentan en campos distintos",()=>{
  assert.deepEqual(parsePassage('<div><div class="p"><span class="yv-vlbl">1</span>Ejemplo<span class="yv-n f"><span>Nota al pie</span></span></div></div>'),{text:"Ejemplo",notes:["Nota al pie"]});
});
test("Cada proveedor recibe solo el código y la versión. Ante fallo se conserva la cita",async()=>{
  const v=BIBLE_VERSIONS.nvi;
  const provider={id:"test",supports:()=>true,load:async(...args)=>{
    assert.deepEqual(args,[v,"JHN.3.16"]); return {text:"Prueba",notes:[]};
  }};
  const read=()=>resolvePassage(v,"JHN.3.16","Juan 3:16",undefined,provider);
  assert.equal((await read()).text,"Prueba");
  provider.load=async()=>{throw Error("sin conexión");};
  assert.equal((await read()).external_url,"https://www.bible.com/es/bible/128/JHN.3.16.NVI");
  await assert.rejects(resolvePassage(v,"BAD.0","Inválida"));
});
test("Notas compartidas conservan formato sin scripts ni rastreadores",()=>{
  assert.equal(safeNote('<p onclick="x()"><strong>Idea</strong><img src="https://example.invalid/1"><script>x()</script></p>'),"<p><strong>Idea</strong></p>");
});
