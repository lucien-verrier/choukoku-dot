export type Palette={bg:string;panel:string;field:string;line:string;text:string;muted:string;accent:string;shadow:string;paper:string;ink:string};
export const palettes:Record<string,Palette>={
 'Moonlit':{bg:'#171b22',panel:'#242a34',field:'#303844',line:'#465264',text:'#d6dce5',muted:'#9aa9b7',accent:'#9bd3c2',shadow:'#0b0f15',paper:'#e0e9e5',ink:'#10151c'},
 'Moss':{bg:'#1b221d',panel:'#29352a',field:'#354438',line:'#50634e',text:'#dce6cd',muted:'#a8b99d',accent:'#c4d99a',shadow:'#101710',paper:'#e5ead3',ink:'#18231b'},
 'Ember':{bg:'#251b1b',panel:'#39282a',field:'#493336',line:'#715052',text:'#f0d9cc',muted:'#c3a49b',accent:'#edb08a',shadow:'#150e10',paper:'#f4e0cc',ink:'#2b1617'},
 'Midnight':{bg:'#19182b',panel:'#28253c',field:'#37324d',line:'#595474',text:'#e2ddf6',muted:'#b0a8ce',accent:'#c1b0f4',shadow:'#100e20',paper:'#e8e2fa',ink:'#201832'}
};
export function readPalette():{name:string;palette:Palette}{try{const v=JSON.parse(localStorage.getItem('cd-palette')||'null');if(v&&typeof v.name==='string'&&Object.keys(palettes.Moonlit).every(k=>/^#[0-9a-f]{6}$/i.test(v.palette?.[k])))return v}catch{}return {name:'Moonlit',palette:palettes.Moonlit}}
