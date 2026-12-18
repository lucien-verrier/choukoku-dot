import test from 'node:test';
import assert from 'node:assert/strict';
import {compileFont,defaultExportOptions,tracePixels} from '../src/ttfCompiler.ts';
import {writeFileSync,mkdirSync} from 'node:fs';
const g=(bitmap,advance=5,offsetX=0,outline)=>({bitmap,advance,offsetX,outline,status:'finished'});
const fixture={version:1,name:'Pixel Test',designer:'Juu',width:5,height:5,baseline:4,capHeight:0,glyphs:{
 A:g(['11100','10100','11100','10100','00000'],4,-1),
 B:g(['10000','01000','00100','00010','00001'],6,0,['01000','10100','01010','00101','00010']),
 ' ':g(Array(5).fill('00000'),3),
 '😀':g(['11111','10001','10101','10001','11111']),
 '\u0301':g(['00100','00000','00000','00000','00000'],0,1),
}};
const area=c=>c.reduce((n,[x,y],i)=>{const [a,b]=c[(i+1)%c.length];return n+x*b-a*y},0)/2;
function winding(contours,x,y){
 let n=0;
 for(const c of contours)for(let i=0;i<c.length;i++){
  const [ax,ay]=c[i], [bx,by]=c[(i+1)%c.length], cross=(bx-ax)*(y-ay)-(by-ay)*(x-ax);
  if(ay<=y&&by>y&&cross>0)n++;
  if(ay>y&&by<=y&&cross<0)n--;
 }
 return n;
}
test('merges neighboring pixels, retains holes and diagonal contacts',()=>{
 assert.deepEqual(tracePixels(['11','11']),[[[0,0],[2,0],[2,2],[0,2]]]);
 assert.deepEqual(tracePixels(['111','101','111']).map(area),[9,-1]);
 assert.equal(tracePixels(['10','01']).length,2);
 assert.deepEqual(tracePixels(['00']),[]);
});
test('all 512 3×3 bitmaps preserve exactly the original ink under nonzero winding',()=>{
 for(let bits=0;bits<512;bits++){
  const rows=Array.from({length:3},(_,y)=>Array.from({length:3},(_,x)=>String((bits>>(y*3+x))&1)).join(''));
  const contours=tracePixels(rows);
  for(let y=0;y<3;y++)for(let x=0;x<3;x++)assert.equal(winding(contours,x+.5,y+.5)!==0,rows[y][x]==='1','pattern '+bits);
 }
});
function tables(bytes){
 const v=new DataView(bytes.buffer), result={};
 for(let i=0;i<v.getUint16(4);i++){const p=12+i*16;const tag=String.fromCharCode(...bytes.slice(p,p+4));result[tag]={offset:v.getUint32(p+8),length:v.getUint32(p+12)}}
 return result;
}
test('valid sfnt directory, aligned tables, whole-font checksum, non-mutating export',()=>{
 const source=JSON.stringify(fixture);
 const r=compileFont(fixture,defaultExportOptions(fixture)),v=new DataView(r.bytes.buffer);
 assert.equal(v.getUint32(0),0x10000);
 let sum=0;for(let i=0;i<r.bytes.length;i+=4)sum=(sum+v.getUint32(i))>>>0;
 assert.equal(sum,0xb1b0afba);
 const t=tables(r.bytes);
 for(const tag of ['head','hhea','maxp','OS/2','hmtx','loca','glyf','cmap','name','post','COLR','CPAL']){
  assert.ok(t[tag]);assert.equal(t[tag].offset%4,0);assert.ok(t[tag].offset+t[tag].length<=r.bytes.length);
 }
 assert.equal(t.maxp.length,32);assert.equal(t.hhea.length,36);assert.equal(t.head.length,54);assert.equal(t['OS/2'].length,96);
 assert.equal(r.glyphCount,5);assert.equal(r.colorGlyphs,1);assert.equal(r.unitsPerEm,r.pixelUnits*fixture.height);
 assert.equal(JSON.stringify(fixture),source);
});
test('monochrome export omits color tables; invalid inputs fail clearly',()=>{
 const o={...defaultExportOptions(fixture),color:false};
 const r=compileFont(fixture,o);
 assert.equal(r.colorGlyphs,0);assert.ok(!tables(r.bytes).COLR);
 assert.throws(()=>compileFont(fixture,{...o,family:''}),/family name/);
 assert.throws(()=>compileFont(fixture,{...o,lineGap:1.5}),/Line gap/);
 assert.throws(()=>compileFont({...fixture,glyphs:{}},o),/at least one glyph/);
});
test('maximum 64×64 checkerboard and signed offsets fit the font representation',()=>{
 const bitmap=Array.from({length:64},(_,y)=>Array.from({length:64},(_,x)=>String((x+y)%2)).join(''));
 const p={...fixture,width:64,height:64,baseline:48,glyphs:{a:g(bitmap,128,-64)}};
 const r=compileFont(p,defaultExportOptions(p));assert.ok(r.bytes.length>40000);
});
if(process.env.CD_FONT_FIXTURES){
 mkdirSync(process.env.CD_FONT_FIXTURES,{recursive:true});
 for(const color of [false,true]){
  const r=compileFont(fixture,{...defaultExportOptions(fixture),color});
  writeFileSync(process.env.CD_FONT_FIXTURES+'/'+(color?'color':'mono')+'.ttf',r.bytes);
 }
}
