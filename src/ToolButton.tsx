type Icon='pencil'|'eraser'|'undo'|'redo'|'clear'|'flip'|'copy'|'paste';
const paths:Record<Icon,string>={
 pencil:'M2 13V10L10 2H12V4H14V6L6 14H2ZM8 4L12 8M2 10L6 14',
 eraser:'M2 9L9 2H11L15 6V8L9 14H6L2 10ZM6 5L12 11M8 14H15',
 undo:'M6 2L2 6L6 10M2 6H10V7H13V10H14V14',
 redo:'M10 2L14 6L10 10M14 6H6V7H3V10H2V14',
 clear:'M3 4H13M6 2H10M4 4V14H12V4M7 7V11M9 7V11',
 flip:'M8 1V15M6 3L2 7L6 11ZM10 3L14 7L10 11Z',
 copy:'M5 5H14V14H5ZM2 11V2H11',
 paste:'M5 3H2V14H14V3H11M5 2H11V5H5ZM5 8H11M5 11H10'
};
export function ToolButton({icon,label,active,disabled,count,onClick}:{icon:Icon;label:string;active?:boolean;disabled?:boolean;count?:number;onClick:()=>void}){
 return <button type="button" className={'tool-icon'+(active?' selected':'')} aria-label={label} aria-pressed={active} disabled={disabled} onClick={onClick}><svg viewBox="0 0 16 16" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="miter" strokeLinecap="square"><path d={paths[icon]}/></svg>{count!==undefined&&<span className="tool-count">{count}</span>}<span className="tool-tip" aria-hidden="true">{label}</span></button>
}
