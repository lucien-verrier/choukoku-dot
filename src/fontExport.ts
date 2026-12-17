import type { Project, Glyph } from './model';

export type FontStyle = 'Regular' | 'Bold' | 'Italic' | 'Bold Italic';
export type ExportOptions = {
 family: string; style: FontStyle; designer: string; version: string;
 lineGap: number; color: boolean; foreground: string; outline: string;
};
export function defaultExportOptions(p: Project): ExportOptions {
 return {family:p.name,style:'Regular',designer:p.designer,version:'1.0',lineGap:2,
 color:Object.values(p.glyphs).some(g=>g.outline!==undefined),foreground:'#ffffff',outline:'#000000'};
}
type Point = [number,number];
type Edge = {a:Point;b:Point;dir:number;used:boolean};
const pointKey = (p:Point)=>p.join(',');
/** Trace the exposed edges of the pixel union. Outer contours are clockwise in
 * font coordinates, holes counter-clockwise. At diagonal contacts follow the
 * rightmost unused edge so islands don't accidentally bridge. */
export function tracePixels(rows:string[]):Point[][] {
 const edges:Edge[]=[]; const starts=new Map<string,Edge[]>();
 const on=(x:number,y:number)=>rows[y]?.[x]==='1';
 function edge(a:Point,b:Point,dir:number){
  const e={a,b,dir,used:false};edges.push(e);
  const k=pointKey(a);const list=starts.get(k)??[];list.push(e);starts.set(k,list);
 }
 rows.forEach((row,y)=>[...row].forEach((v,x)=>{
  if(v!=='1')return;
  if(!on(x,y-1))edge([x,y],[x+1,y],0);
  if(!on(x+1,y))edge([x+1,y],[x+1,y+1],1);
  if(!on(x,y+1))edge([x+1,y+1],[x,y+1],2);
  if(!on(x-1,y))edge([x,y+1],[x,y],3);
 }));
 const contours:Point[][]=[];
 for(const first of edges){
  if(first.used)continue;
  let e=first;const points:Point[]=[];
  while(true){
   e.used=true;points.push(e.a);
   if(pointKey(e.b)===pointKey(first.a))break;
   const next=starts.get(pointKey(e.b))??[];
   const directions=[(e.dir+1)%4,e.dir,(e.dir+3)%4,(e.dir+2)%4];
   const found=directions.map(d=>next.find(n=>!n.used&&n.dir===d)).find(Boolean);
   if(!found)throw Error('Open pixel contour');
   e=found;
  }
  const corners=points.filter((b,i)=>{
   const a=points[(i+points.length-1)%points.length],c=points[(i+1)%points.length];
   return (b[0]-a[0])*(c[1]-b[1])!==(b[1]-a[1])*(c[0]-b[0]);
  });
  if(corners.length>=3)contours.push(corners);
 }
 return contours;
}
class Bytes {
 data:number[]=[];
 u8(n:number){this.data.push(n&255);return this}
 u16(n:number){return this.u8(n>>>8).u8(n)}
 u32(n:number){return this.u16(n>>>16).u16(n)}
 tag(s:string){for(const c of s)this.u8(c.charCodeAt(0));return this}
 zeros(n:number){for(let i=0;i<n;i++)this.u8(0);return this}
 append(b:Bytes){for(const n of b.data)this.data.push(n);return this}
 pad(){while(this.data.length%4)this.u8(0);return this}
}
const sum=(b:number[])=>{let n=0;for(let i=0;i<b.length;i+=4)n=(n+(((b[i]??0)<<24)|((b[i+1]??0)<<16)|((b[i+2]??0)<<8)|(b[i+3]??0)))>>>0;return n};
const searchFields=(n:number,unit:number)=>{const p=2**Math.floor(Math.log2(n));return [p*unit,Math.log2(p),n*unit-p*unit]};
function sfnt(tables:Record<string,Bytes>):Uint8Array<ArrayBuffer> {
 const tags=Object.keys(tables).sort(),out=new Bytes().u32(0x10000).u16(tags.length);
 searchFields(tags.length,16).forEach(n=>out.u16(n));
 let offset=12+tags.length*16,headOffset=0;
 for(const tag of tags){const b=tables[tag];out.tag(tag).u32(sum(b.data)).u32(offset).u32(b.data.length);if(tag==='head')headOffset=offset;offset+=Math.ceil(b.data.length/4)*4}
 for(const tag of tags)out.append(tables[tag]).pad();
 const result=new Uint8Array(out.data);
 new DataView(result.buffer).setUint32(headOffset+8,(0xb1b0afba-sum(out.data))>>>0);
 return result;
}
type Shape={contours:Point[][];advance:number;xMin:number;yMin:number;xMax:number;yMax:number;points:number};
function shape(rows:string[],g:Pick<Glyph,'advance'|'offsetX'>,baseline:number,scale:number):Shape {
 const contours=tracePixels(rows).map(c=>c.map(([x,y]):Point=>[(x+g.offsetX)*scale,(baseline-y)*scale]));
 let xMin=Infinity,yMin=Infinity,xMax=-Infinity,yMax=-Infinity,points=0;
 for(const c of contours)for(const [x,y] of c){xMin=Math.min(xMin,x);yMin=Math.min(yMin,y);xMax=Math.max(xMax,x);yMax=Math.max(yMax,y);points++}
 return {contours,advance:g.advance*scale,xMin:points?xMin:0,yMin:points?yMin:0,xMax:points?xMax:0,yMax:points?yMax:0,points};
}
const union=(g:Glyph)=>g.bitmap.map((r,y)=>[...r].map((v,x)=>v==='1'||g.outline?.[y][x]==='1'?'1':'0').join(''));
function encodeGlyph(g:Shape):Bytes {
 const b=new Bytes();if(!g.points)return b;
 b.u16(g.contours.length).u16(g.xMin).u16(g.yMin).u16(g.xMax).u16(g.yMax);
 let end=-1;for(const c of g.contours){end+=c.length;b.u16(end)}
 b.u16(0); // no hint instructions
 const points=g.contours.flat();
 for(const _ of points)b.u8(1); // all on-curve; signed 16-bit deltas
 let last=0;for(const [x] of points){b.u16(x-last);last=x}
 last=0;for(const [,y] of points){b.u16(y-last);last=y}
 return b;
}
type Mapping={cp:number;id:number};
function cmap(mapping:Mapping[]):Bytes {
 const groups:{start:number;end:number;id:number}[]=[];
 for(const {cp,id} of mapping){const prev=groups.at(-1);if(prev&&cp===prev.end+1&&id===prev.id+cp-prev.start)prev.end=cp;else groups.push({start:cp,end:cp,id})}
 const full=new Bytes().u16(12).u16(0).u32(16+groups.length*12).u32(0).u32(groups.length);
 for(const g of groups)full.u32(g.start).u32(g.end).u32(g.id);
 const bmp=groups.filter(g=>g.start<0xffff).map(g=>({...g,end:Math.min(g.end,0xfffe)}));
 bmp.push({start:0xffff,end:0xffff,id:0});
 const length=16+bmp.length*8;
 const subtables:{platform:number;encoding:number;table:Bytes}[]=[];
 if(length<=65535&&!mapping.some(m=>m.cp===0xffff)){
  const t=new Bytes().u16(4).u16(length).u16(0).u16(bmp.length*2);
  searchFields(bmp.length,2).forEach(n=>t.u16(n));
  bmp.forEach(g=>t.u16(g.end));t.u16(0);bmp.forEach(g=>t.u16(g.start));
  bmp.forEach(g=>t.u16(g.id-g.start));bmp.forEach(()=>t.u16(0));
  subtables.push({platform:0,encoding:3,table:t},{platform:3,encoding:1,table:t});
 }
 subtables.push({platform:0,encoding:4,table:full},{platform:3,encoding:10,table:full});
 subtables.sort((a,b)=>a.platform-b.platform||a.encoding-b.encoding);
 const result=new Bytes().u16(0).u16(subtables.length);
 const offsets=new Map<Bytes,number>();let offset=4+8*subtables.length;
 for(const s of subtables){if(!offsets.has(s.table)){offsets.set(s.table,offset);offset+=s.table.data.length}result.u16(s.platform).u16(s.encoding).u32(offsets.get(s.table)!)}
 for(const t of offsets.keys())result.append(t);return result;
}
// Unicode block assignments from the OpenType OS/2 version 4 specification.
// Index is the bit number; bit 57 also marks any supplementary code point.
const unicodeBlocks:number[][][]=[
 [[0x0,0x7f]], // 0
 [[0x80,0xff]], // 1
 [[0x100,0x17f]], // 2
 [[0x180,0x24f]], // 3
 [[0x250,0x2af],[0x1d00,0x1d7f],[0x1d80,0x1dbf]], // 4
 [[0x2b0,0x2ff],[0xa700,0xa71f]], // 5
 [[0x300,0x36f],[0x1dc0,0x1dff]], // 6
 [[0x370,0x3ff]], // 7
 [[0x2c80,0x2cff]], // 8
 [[0x400,0x4ff],[0x500,0x52f],[0x2de0,0x2dff],[0xa640,0xa69f]], // 9
 [[0x530,0x58f]], // 10
 [[0x590,0x5ff]], // 11
 [[0xa500,0xa63f]], // 12
 [[0x600,0x6ff],[0x750,0x77f]], // 13
 [[0x7c0,0x7ff]], // 14
 [[0x900,0x97f]], // 15
 [[0x980,0x9ff]], // 16
 [[0xa00,0xa7f]], // 17
 [[0xa80,0xaff]], // 18
 [[0xb00,0xb7f]], // 19
 [[0xb80,0xbff]], // 20
 [[0xc00,0xc7f]], // 21
 [[0xc80,0xcff]], // 22
 [[0xd00,0xd7f]], // 23
 [[0xe00,0xe7f]], // 24
 [[0xe80,0xeff]], // 25
 [[0x10a0,0x10ff],[0x2d00,0x2d2f]], // 26
 [[0x1b00,0x1b7f]], // 27
 [[0x1100,0x11ff]], // 28
 [[0x1e00,0x1eff],[0x2c60,0x2c7f],[0xa720,0xa7ff]], // 29
 [[0x1f00,0x1fff]], // 30
 [[0x2000,0x206f],[0x2e00,0x2e7f]], // 31
 [[0x2070,0x209f]], // 32
 [[0x20a0,0x20cf]], // 33
 [[0x20d0,0x20ff]], // 34
 [[0x2100,0x214f]], // 35
 [[0x2150,0x218f]], // 36
 [[0x2190,0x21ff],[0x27f0,0x27ff],[0x2900,0x297f],[0x2b00,0x2bff]], // 37
 [[0x2200,0x22ff],[0x2a00,0x2aff],[0x27c0,0x27ef],[0x2980,0x29ff]], // 38
 [[0x2300,0x23ff]], // 39
 [[0x2400,0x243f]], // 40
 [[0x2440,0x245f]], // 41
 [[0x2460,0x24ff]], // 42
 [[0x2500,0x257f]], // 43
 [[0x2580,0x259f]], // 44
 [[0x25a0,0x25ff]], // 45
 [[0x2600,0x26ff]], // 46
 [[0x2700,0x27bf]], // 47
 [[0x3000,0x303f]], // 48
 [[0x3040,0x309f]], // 49
 [[0x30a0,0x30ff],[0x31f0,0x31ff]], // 50
 [[0x3100,0x312f],[0x31a0,0x31bf]], // 51
 [[0x3130,0x318f]], // 52
 [[0xa840,0xa87f]], // 53
 [[0x3200,0x32ff]], // 54
 [[0x3300,0x33ff]], // 55
 [[0xac00,0xd7af]], // 56
 [[0xd800,0xdfff]], // 57
 [[0x10900,0x1091f]], // 58
 [[0x4e00,0x9fff],[0x2e80,0x2eff],[0x2f00,0x2fdf],[0x2ff0,0x2fff],[0x3400,0x4dbf],[0x20000,0x2a6df],[0x3190,0x319f]], // 59
 [[0xe000,0xf8ff]], // 60
 [[0x31c0,0x31ef],[0xf900,0xfaff],[0x2f800,0x2fa1f]], // 61
 [[0xfb00,0xfb4f]], // 62
 [[0xfb50,0xfdff]], // 63
 [[0xfe20,0xfe2f]], // 64
 [[0xfe10,0xfe1f],[0xfe30,0xfe4f]], // 65
 [[0xfe50,0xfe6f]], // 66
 [[0xfe70,0xfeff]], // 67
 [[0xff00,0xffef]], // 68
 [[0xfff0,0xffff]], // 69
 [[0xf00,0xfff]], // 70
 [[0x700,0x74f]], // 71
 [[0x780,0x7bf]], // 72
 [[0xd80,0xdff]], // 73
 [[0x1000,0x109f]], // 74
 [[0x1200,0x137f],[0x1380,0x139f],[0x2d80,0x2ddf]], // 75
 [[0x13a0,0x13ff]], // 76
 [[0x1400,0x167f]], // 77
 [[0x1680,0x169f]], // 78
 [[0x16a0,0x16ff]], // 79
 [[0x1780,0x17ff],[0x19e0,0x19ff]], // 80
 [[0x1800,0x18af]], // 81
 [[0x2800,0x28ff]], // 82
 [[0xa000,0xa48f],[0xa490,0xa4cf]], // 83
 [[0x1700,0x171f],[0x1720,0x173f],[0x1740,0x175f],[0x1760,0x177f]], // 84
 [[0x10300,0x1032f]], // 85
 [[0x10330,0x1034f]], // 86
 [[0x10400,0x1044f]], // 87
 [[0x1d000,0x1d0ff],[0x1d100,0x1d1ff],[0x1d200,0x1d24f]], // 88
 [[0x1d400,0x1d7ff]], // 89
 [[0xf0000,0xffffd],[0x100000,0x10fffd]], // 90
 [[0xfe00,0xfe0f],[0xe0100,0xe01ef]], // 91
 [[0xe0000,0xe007f]], // 92
 [[0x1900,0x194f]], // 93
 [[0x1950,0x197f]], // 94
 [[0x1980,0x19df]], // 95
 [[0x1a00,0x1a1f]], // 96
 [[0x2c00,0x2c5f]], // 97
 [[0x2d30,0x2d7f]], // 98
 [[0x4dc0,0x4dff]], // 99
 [[0xa800,0xa82f]], // 100
 [[0x10000,0x1007f],[0x10080,0x100ff],[0x10100,0x1013f]], // 101
 [[0x10140,0x1018f]], // 102
 [[0x10380,0x1039f]], // 103
 [[0x103a0,0x103df]], // 104
 [[0x10450,0x1047f]], // 105
 [[0x10480,0x104af]], // 106
 [[0x10800,0x1083f]], // 107
 [[0x10a00,0x10a5f]], // 108
 [[0x1d300,0x1d35f]], // 109
 [[0x12000,0x123ff],[0x12400,0x1247f]], // 110
 [[0x1d360,0x1d37f]], // 111
 [[0x1b80,0x1bbf]], // 112
 [[0x1c00,0x1c4f]], // 113
 [[0x1c50,0x1c7f]], // 114
 [[0xa880,0xa8df]], // 115
 [[0xa900,0xa92f]], // 116
 [[0xa930,0xa95f]], // 117
 [[0xaa00,0xaa5f]], // 118
 [[0x10190,0x101cf]], // 119
 [[0x101d0,0x101ff]], // 120
 [[0x102a0,0x102df],[0x10280,0x1029f],[0x10920,0x1093f]], // 121
 [[0x1f030,0x1f09f],[0x1f000,0x1f02f]], // 122
];
function unicodeRanges(mapping:Mapping[]):number[] {
 const result=[0,0,0,0];
 for(const {cp} of mapping){
  if(cp>0xffff)result[1]|=1<<25;
  for(let bit=0;bit<unicodeBlocks.length;bit++){
   if(unicodeBlocks[bit].some(([a,b])=>cp>=a&&cp<=b))result[bit>>>5]|=1<<(bit%32);
  }
 }
 return result;
}
function naming(o:ExportOptions,revision:number):Bytes {
 const family=o.family.trim(),style=o.style,full=style==='Regular'?family:family+' '+style;
 const ascii=family.normalize('NFKD').replace(/[^A-Za-z0-9-]/g,'').slice(0,44);
 const hash=[...family].reduce((h,c)=>Math.imul(h^c.codePointAt(0)!,16777619)>>>0,2166136261).toString(16);
 const ps=(ascii||'Choukoku-'+hash)+'-'+style.replace(/ /g,'');
 const version='Version '+revision.toFixed(3);
 const entries:[number,string][]=[[1,family],[2,style],[3,ps+';'+version],[4,full],[5,version],[6,ps],[16,family],[17,style]];
 if(o.designer.trim())entries.push([9,o.designer.trim()]);
 entries.sort((a,b)=>a[0]-b[0]);
 const out=new Bytes().u16(0).u16(entries.length).u16(6+entries.length*12),strings=new Bytes();
 for(const [id,value] of entries){
  const len=value.length*2;out.u16(3).u16(1).u16(0x409).u16(id).u16(len).u16(strings.data.length);
  for(let i=0;i<value.length;i++)strings.u16(value.charCodeAt(i));
 }
 return out.append(strings);
}
function colorTables(records:{base:number;layers:{id:number;palette:number}[]}[],o:ExportOptions) {
 const count=records.reduce((s,r)=>s+r.layers.length,0);
 if(count>65535)throw Error('Too many color layers for COLR v0');
 const colr=new Bytes().u16(0).u16(records.length).u32(14).u32(14+records.length*6).u16(count);
 let i=0;for(const r of records){colr.u16(r.base).u16(i).u16(r.layers.length);i+=r.layers.length}
 for(const r of records)for(const l of r.layers)colr.u16(l.id).u16(l.palette);
 const cpal=new Bytes().u16(0).u16(2).u16(1).u16(2).u32(14).u16(0);
 for(const color of [o.outline,o.foreground]){const n=parseInt(color.slice(1),16);cpal.u8(n).u8(n>>>8).u8(n>>>16).u8(255)}
 return {COLR:colr,CPAL:cpal};
}
export function compileFont(p:Project,o:ExportOptions):{bytes:Uint8Array<ArrayBuffer>;glyphCount:number;unitsPerEm:number;pixelUnits:number;colorGlyphs:number;filename:string} {
 const revision=Number(o.version);
 if(!o.family.trim()||o.family.length>120||o.designer.length>200)throw Error('Enter a family name (1–120 characters) and a designer of at most 200 characters.');
 if(!['Regular','Bold','Italic','Bold Italic'].includes(o.style)||!/^\d+(\.\d{1,3})?$/.test(o.version)||!Number.isFinite(revision)||revision<0||revision>32767)throw Error('Use a font version such as 1.0 or 2.125.');
 if(!Number.isInteger(o.lineGap)||o.lineGap<0||o.lineGap>16)throw Error('Line gap must be 0–16 pixels.');
 if(!/^#[0-9a-f]{6}$/i.test(o.foreground)||!/^#[0-9a-f]{6}$/i.test(o.outline))throw Error('Invalid layer colors.');
 const entries=Object.entries(p.glyphs).map(([ch,g])=>({cp:ch.codePointAt(0)!,g})).sort((a,b)=>a.cp-b.cp);
 if(!entries.length)throw Error('Map at least one glyph before exporting.');
 if(entries.some(({cp})=>cp>=0xd800&&cp<=0xdfff))throw Error('Invalid Unicode surrogate in project.');
 // The design grid is exactly one em high, with integer units per pixel.
 // Cap scale for extreme signed metrics (offsets and advances).
 const scale=Math.min(Math.floor(1024/p.height),170),upm=scale*p.height;
 const ascent=p.baseline*scale,descent=(p.baseline-p.height)*scale,gap=o.lineGap*scale;
 const advances=new Set(entries.map(({g})=>g.advance));
 const fixed=advances.size===1&&entries[0].g.advance>0;
 const notdefAdvance=fixed?entries[0].g.advance:Math.max(1,Math.min(p.width,Math.ceil(p.height/2)));
 const boxWidth=Math.max(1,Math.min(p.width,notdefAdvance-1));
 const boxHeight=Math.max(1,p.baseline);
 const missing=Array.from({length:boxHeight},(_,y)=>Array.from({length:boxWidth},(_,x)=>+(y===0||y===boxHeight-1||x===0||x===boxWidth-1)).join(''));
 const glyphs:Shape[]=[shape(missing,{advance:notdefAdvance,offsetX:0},p.baseline,scale),shape([],{advance:0,offsetX:0},p.baseline,scale)];
 const mapping:Mapping[]=[],colors:{base:number;layers:{id:number;palette:number}[]}[]=[];
 for(const {cp,g} of entries){
  const id=glyphs.length;glyphs.push(shape(union(g),g,p.baseline,scale));mapping.push({cp,id});
  if(o.color&&g.outline){
   const layers:{id:number;palette:number}[]=[];
   for(const [rows,palette] of [[g.outline,0],[g.bitmap,1]] as const){
    const layer=shape(rows,g,p.baseline,scale);
    if(layer.points){layers.push({id:glyphs.length,palette});glyphs.push(layer)}
   }
   if(layers.length)colors.push({base:id,layers});
  }
 }
 if(glyphs.length>65535)throw Error('Too many glyphs for a TrueType font.');
 const glyf=new Bytes(),loca=new Bytes(),hmtx=new Bytes();
 for(const g of glyphs){loca.u32(glyf.data.length);glyf.append(encodeGlyph(g)).pad();hmtx.u16(g.advance).u16(g.xMin)}
 loca.u32(glyf.data.length);
 const ink=glyphs.filter(g=>g.points);
 const max=(f:(g:Shape)=>number)=>glyphs.reduce((m,g)=>Math.max(m,f(g)),0);
 const minInk=(f:(g:Shape)=>number)=>ink.reduce((m,g)=>Math.min(m,f(g)),Infinity);
 const maxInk=(f:(g:Shape)=>number)=>ink.reduce((m,g)=>Math.max(m,f(g)),-Infinity);
 const bold=o.style.includes('Bold'),italic=o.style.includes('Italic'),macStyle=(bold?1:0)|(italic?2:0);
 const date=Math.floor(Date.now()/1000)+2082844800;
 const head=new Bytes().u32(0x10000).u32(Math.round(revision*65536)).u32(0).u32(0x5f0f3cf5).u16(3).u16(upm)
 .u32(0).u32(date).u32(0).u32(date).u16(minInk(g=>g.xMin)).u16(minInk(g=>g.yMin)).u16(maxInk(g=>g.xMax)).u16(maxInk(g=>g.yMax))
 .u16(macStyle).u16(p.height).u16(2).u16(1).u16(0);
 const hhea=new Bytes().u32(0x10000).u16(ascent).u16(descent).u16(gap).u16(max(g=>g.advance))
 .u16(minInk(g=>g.xMin)).u16(minInk(g=>g.advance-g.xMax)).u16(maxInk(g=>g.xMax))
 .u16(1).u16(0).u16(0).zeros(8).u16(0).u16(glyphs.length);
 const maxp=new Bytes().u32(0x10000).u16(glyphs.length).u16(max(g=>g.points)).u16(max(g=>g.contours.length))
 .u16(0).u16(0).u16(1).zeros(16);
 const weight=bold?700:400,positive=entries.filter(({g})=>g.advance>0);
 const avg=positive.length?Math.round(positive.reduce((s,{g})=>s+g.advance*scale,0)/positive.length):0;
 const xGlyph=p.glyphs.x;const xHeight=xGlyph?Math.max(0,shape(union(xGlyph),xGlyph,p.baseline,scale).yMax):0;
 const os2=new Bytes().u16(4).u16(avg).u16(weight).u16(5).u16(0)
 .u16(Math.round(upm*.65)).u16(Math.round(upm*.6)).u16(0).u16(Math.round(upm*.1))
 .u16(Math.round(upm*.65)).u16(Math.round(upm*.6)).u16(0).u16(Math.round(upm*.35))
 .u16(scale).u16(Math.round(upm*.3)).u16(0).zeros(10);
 unicodeRanges(mapping).forEach(n=>os2.u32(n));
 os2.tag('CDOT')
 .u16((italic?1:0)|(bold?32:0)|(!bold&&!italic?64:0)|128)
 .u16(Math.min(mapping[0].cp,0xffff)).u16(Math.min(mapping.at(-1)!.cp,0xffff))
 .u16(ascent).u16(descent).u16(gap).u16(ascent).u16(-descent).zeros(8)
 .u16(xHeight).u16((p.baseline-p.capHeight)*scale).u16(0).u16(mapping.some(m=>m.cp===32)?32:0).u16(1);
 // Post format 3 uses Unicode cmap for glyph names; no PostScript name array.
 const post=new Bytes().u32(0x30000).u32(italic?(-12*65536):0).u16(-scale).u16(scale).u32(fixed?1:0).zeros(16);
 const tables:Record<string,Bytes>={head,hhea,maxp,'OS/2':os2,hmtx,loca,glyf,cmap:cmap(mapping),name:naming(o,revision),post};
 if(colors.length)Object.assign(tables,colorTables(colors,o));
 const filename=(o.family.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g,'-')||'font')+'-'+o.style.replace(/ /g,'')+'.ttf';
 return {bytes:sfnt(tables),glyphCount:mapping.length,unitsPerEm:upm,pixelUnits:scale,colorGlyphs:colors.length,filename};
}
