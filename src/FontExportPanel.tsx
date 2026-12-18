import {useEffect,useRef,useState} from 'react';
import type {Project} from './model';
import {compileFont,defaultExportOptions,type ExportOptions,type FontStyle} from './ttfCompiler';

export function FontExport({project,sample,onClose}:{project:Project;sample:string;onClose:()=>void}){
 const [options,setOptions]=useState(()=>defaultExportOptions(project));
 const [result,setResult]=useState<ReturnType<typeof compileFont>|null>(null);
 const [error,setError]=useState(''),[previewStatus,setPreviewStatus]=useState(''),[previewReady,setPreviewReady]=useState(false);
 const [previewText,setPreviewText]=useState(sample),[light,setLight]=useState(false),[zoom,setZoom]=useState(3);
 const dialog=useRef<HTMLDialogElement>(null);
 const previewName=useRef('CDExportPreview-'+Math.random().toString(36).slice(2));
 useEffect(()=>{dialog.current?.showModal()},[]);
 useEffect(()=>{
  setPreviewReady(false);setPreviewStatus('');
  if(!result)return;
  let active=true;let face:FontFace;
  try{
   face=new FontFace(previewName.current,result.bytes);
   setPreviewStatus('Checking font in browser…');
   face.load().then(loaded=>{
    if(active){document.fonts.add(loaded);setPreviewReady(true);setPreviewStatus('Browser loaded the generated font.')}
   }).catch(()=>{if(active)setPreviewStatus('Browser rejected the font preview. Download is disabled.')});
  }catch(e){setPreviewStatus('Font preview unavailable: '+String(e))}
  return()=>{active=false;if(face)document.fonts.delete(face)};
 },[result]);
 function update<K extends keyof ExportOptions>(key:K,value:ExportOptions[K]){
  setOptions(o=>({...o,[key]:value}));setResult(null);setPreviewReady(false);setError('');
 }
 function build(){
  setError('');setResult(null);setPreviewReady(false);
  try{setResult(compileFont(project,options))}catch(e){setError(e instanceof Error?e.message:String(e))}
 }
 function download(){
  if(!result||!previewReady)return;
  const url=URL.createObjectURL(new Blob([result.bytes],{type:'font/ttf'}));
  const a=document.createElement('a');a.href=url;a.download=result.filename;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const mapped=Object.entries(project.glyphs),layered=mapped.filter(([,g])=>g.outline!==undefined).length;
 const empty=mapped.filter(([,g])=>!g.bitmap.some(r=>r.includes('1'))&&!g.outline?.some(r=>r.includes('1'))).length;
 const missing=[...new Set([...previewText].filter(c=>c!=='\n'&&!Object.hasOwn(project.glyphs,c)))];
 return <dialog ref={dialog} className="font-export" onCancel={e=>{e.preventDefault();onClose()}}>
  <div className="export-heading"><div><h2>Font export</h2><p className="hint">TrueType · {project.name}</p></div><button aria-label="Close font export" onClick={onClose}>✕</button></div>
  <div className="export-columns">
   <div className="export-fields">
    <h3>Font identity</h3>
    <label>Family name<input maxLength={120} value={options.family} onChange={e=>update('family',e.target.value)}/></label>
    <label>Style<select value={options.style} onChange={e=>update('style',e.target.value as FontStyle)}>{['Regular','Bold','Italic','Bold Italic'].map(s=><option key={s}>{s}</option>)}</select></label>
    <label>Designer<input maxLength={200} value={options.designer} onChange={e=>update('designer',e.target.value)}/></label>
    <label>Version<input value={options.version} onChange={e=>update('version',e.target.value)} placeholder="1.0"/></label>
    <h3>Metrics & layers</h3>
    <label>Line gap (px)<input type="number" min={0} max={16} value={options.lineGap} onChange={e=>update('lineGap',e.target.valueAsNumber)}/></label>
    <p className="hint">Native size: {project.height}px · ascent {project.baseline}px · descent {project.height-project.baseline}px · cap {project.baseline-project.capHeight}px</p>
    <label>Output<select value={options.color?'color':'mono'} onChange={e=>update('color',e.target.value==='color')}><option value="mono">Single-color TrueType</option><option value="color" disabled={!layered}>Color TrueType (COLR/CPAL)</option></select></label>
    {options.color&&<div className="export-colors"><label>Foreground<input type="color" value={options.foreground} onChange={e=>update('foreground',e.target.value)}/></label><label>Outline<input type="color" value={options.outline} onChange={e=>update('outline',e.target.value)}/></label></div>}
    {!!layered&&<p className="hint">{options.color?'Layered glyphs retain both colors; ordinary glyphs use text color. Unsupported apps show a single-color fallback.':'Both layers are combined into one silhouette.'}</p>}
   </div>
   <div className="export-proof">
    <h3>Font proof</h3>
    <p className="hint">{mapped.length} mapped · {empty} blank · {layered} layered. Unmapped characters are not exported.</p>
    {!Object.hasOwn(project.glyphs,' ')&&<p className="export-warning">Space is not mapped in this project.</p>}
    <textarea aria-label="Font proof text" rows={3} value={previewText} onChange={e=>setPreviewText(e.target.value)}/>
    <div className="tools"><button onClick={()=>setLight(v=>!v)}>{light?'Dark proof':'Light proof'}</button><label>Scale <select value={zoom} onChange={e=>setZoom(Number(e.target.value))}>{[1,2,3,4,6,8].map(n=><option key={n} value={n}>{n}× · {project.height*n}px</option>)}</select></label></div>
    <div className={'export-sample'+(light?' light':'')} style={{fontFamily:previewReady?'"'+previewName.current+'", monospace':undefined,fontSize:previewReady?project.height*zoom:undefined,lineHeight:previewReady?(project.height+options.lineGap)*zoom+'px':undefined}}>{previewReady?previewText||' ':'Build the font to preview the actual exported outlines.'}</div>
    {!!missing.length&&<p className="hint">Proof includes {missing.length} unmapped character{missing.length===1?'':'s'}; the browser may substitute a fallback font.</p>}
    {result&&<p className="hint">{result.glyphCount} characters · {result.colorGlyphs} color glyphs · {result.unitsPerEm} units/em · {(result.bytes.length/1024).toFixed(1)} KB</p>}
    <p role="status" className="hint">{previewStatus}</p>
    {error&&<p role="alert" className="export-warning">{error}</p>}
   </div>
  </div>
  <div className="export-actions"><span className="hint">Export only — source JSON and history are unchanged.</span><button onClick={build} disabled={!mapped.length}>▧ Build &amp; preview</button><button className="selected" disabled={!previewReady} onClick={download}>↓ Download TTF</button></div>
 </dialog>
}
