import type {Glyph,Project} from './model';

export type Alignment='left'|'center'|'right';
export function inkBounds(g:Glyph):{left:number;right:number;width:number}|null {
 let left=Infinity,right=-1;
 for(const rows of [g.bitmap,g.outline]) {
  if(!rows)continue;
  for(const row of rows){const a=row.indexOf('1'),b=row.lastIndexOf('1');if(a>=0){left=Math.min(left,a);right=Math.max(right,b)}}
 }
 return right<0?null:{left,right,width:right-left+1};
}
export function spacingStats(p:Project){
 const glyphs=Object.values(p.glyphs),widths=glyphs.map(inkBounds).filter(b=>b!==null);
 return {mapped:glyphs.length,ink:widths.length,blank:glyphs.length-widths.length,maxWidth:widths.reduce((n,b)=>Math.max(n,b.width),0)};
}
export function normalizeSpacing(p:Project,options:{mode:'fit'|'mono';gap:number;alignment:Alignment;blankAdvance:number}):Project {
 const {mode,alignment}=options;
 const gap=Math.max(0,Math.min(16,Math.trunc(options.gap)));
 const blankAdvance=Math.max(0,Math.min(128,Math.trunc(options.blankAdvance)));
 const maxWidth=spacingStats(p).maxWidth;
 const cell=maxWidth+gap;
 if(mode==='mono'&&!maxWidth)return p;
 let changed=false;
 const glyphs=Object.fromEntries(Object.entries(p.glyphs).map(([ch,g])=>{
  const b=inkBounds(g);
  // Blank glyphs keep their existing advance in fit mode unless they are ordinary spaces.
  const advance=mode==='mono'?cell:b?b.width+gap:ch===' '||ch==='\u00a0'?blankAdvance:g.advance;
  const slack=b?maxWidth-b.width:0;
  const offsetX=mode==='mono'&&b?(alignment==='center'?Math.floor(slack/2):alignment==='right'?slack:0):0;
  const shift=(rows:string[])=>b?rows.map(row=>row.slice(b.left).padEnd(p.width,'0')):rows;
  const bitmap=shift(g.bitmap),outline=g.outline?shift(g.outline):undefined;
  if(advance===g.advance&&offsetX===g.offsetX&&bitmap.every((row,i)=>row===g.bitmap[i])&&(!outline||outline.every((row,i)=>row===g.outline![i])))return [ch,g];
  changed=true;return [ch,{...g,bitmap,outline,advance,offsetX}];
 }));
 return changed?{...p,glyphs}:p;
}
