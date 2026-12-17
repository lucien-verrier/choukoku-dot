export type Glyph = { bitmap: string[]; outline?: string[]; advance: number; offsetX: number; status: 'draft'|'reviewed'|'finished' };
export type Project = { version: 1; name: string; designer: string; width: number; height: number; baseline: number; capHeight: number; glyphs: Record<string,Glyph> };
export const ascii=Array.from({length:95},(_,i)=>String.fromCharCode(i+32));
export function blank(p:Project):Glyph {return {bitmap:Array(p.height).fill('0'.repeat(p.width)),advance:Math.min(8,p.width),offsetX:0,status:'draft'}}
export const demo:Project={version:1,name:'Untitled · demo',designer:'',width:16,height:16,baseline:12,capHeight:3,glyphs:{}};
demo.glyphs.A={...blank(demo),bitmap:['00000','00000','00000','01110','10001','10001','11111','10001','10001','10001','10001','10001','00000','00000','00000','00000'].map(r=>r.padEnd(16,'0')),advance:6};
export function parseProject(raw:string):Project {
 const p=JSON.parse(raw) as Project;
 const integer=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max;
 if(!p||p.version!==1||typeof p.name!=='string'||typeof p.designer!=='string'||!integer(p.width,1,64)||!integer(p.height,1,64)||!integer(p.baseline,1,p.height)||!integer(p.capHeight,0,p.baseline)||!p.glyphs||typeof p.glyphs!=='object'||Array.isArray(p.glyphs))throw Error('Invalid project header');
 for(const [ch,g] of Object.entries(p.glyphs)){
 if([...ch].length!==1||!g||!Array.isArray(g.bitmap)||g.bitmap.length!==p.height||g.bitmap.some(r=>typeof r!=='string'||r.length!==p.width||!/^[01]+$/.test(r))||(g.outline!==undefined&&(!Array.isArray(g.outline)||g.outline.length!==p.height||g.outline.some(r=>typeof r!=='string'||r.length!==p.width||!/^[01]+$/.test(r))))||!integer(g.advance,0,128)||!integer(g.offsetX,-64,64)||!['draft','reviewed','finished'].includes(g.status))throw Error('Invalid glyph: '+ch);
 }return p;
}
export function paint(g:Glyph,x:number,y:number,value:string,layer:'bitmap'|'outline'='bitmap'):Glyph {const bitmap=[...(g[layer]??g.bitmap.map(r=>'0'.repeat(r.length)))]; bitmap[y]=bitmap[y].slice(0,x)+value+bitmap[y].slice(x+1);return {...g,[layer]:bitmap,status:'draft'}}

export const range=(a:number,b:number)=>Array.from({length:b-a+1},(_,i)=>String.fromCodePoint(a+i));
export const sets:Record<string,string[]>={'ASCII':ascii,'Latin-1':range(160,255),'Latin Extended':range(256,383),'Typography':range(0x2000,0x206f).filter(c=>!/\p{C}/u.test(c)),'Currency':range(0x20a0,0x20bf),'Math':range(0x2200,0x22ff),'Arrows':range(0x2190,0x21ff),'Box drawing':range(0x2500,0x257f),'Blocks':range(0x2580,0x259f),'Symbols':range(0x25a0,0x26ff),'Greek':range(0x370,0x3ff),'Cyrillic':range(0x400,0x4ff),'Kana':range(0x3041,0x30ff)};
export function resize(p:Project,width:number,height:number):Project {
 return {...p,width,height,baseline:Math.min(p.baseline,height),capHeight:Math.min(p.capHeight,height),glyphs:Object.fromEntries(Object.entries(p.glyphs).map(([ch,g])=>[ch,{...g,bitmap:Array.from({length:height},(_,y)=>(g.bitmap[y]??'').slice(0,width).padEnd(width,'0')),outline:g.outline?Array.from({length:height},(_,y)=>(g.outline![y]??'').slice(0,width).padEnd(width,'0')):undefined}]))};
}
