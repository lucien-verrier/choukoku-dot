export type Glyph = { bitmap: string[]; advance: number; offsetX: number; status: 'draft'|'reviewed'|'finished' };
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
 if([...ch].length!==1||!g||!Array.isArray(g.bitmap)||g.bitmap.length!==p.height||g.bitmap.some(r=>typeof r!=='string'||r.length!==p.width||!/^[01]+$/.test(r))||!integer(g.advance,0,128)||!integer(g.offsetX,-64,64)||!['draft','reviewed','finished'].includes(g.status))throw Error('Invalid glyph: '+ch);
 }return p;
}
export function paint(g:Glyph,x:number,y:number,value:string):Glyph {const bitmap=[...g.bitmap]; bitmap[y]=bitmap[y].slice(0,x)+value+bitmap[y].slice(x+1);return {...g,bitmap,status:'draft'}}
