import test from 'node:test';
import assert from 'node:assert/strict';
import {inkBounds,normalizeSpacing} from '../src/spacing.ts';
const g=(bitmap,advance=9,offsetX=2,outline)=>({bitmap,advance,offsetX,outline,status:'reviewed'});
const p={version:1,name:'Test',designer:'',width:6,height:2,baseline:2,capHeight:0,glyphs:{A:g(['001100','001000'],9,2,['010010','010000']),B:g(['000100','000100']), ' ':g(['000000','000000'],3), '\u0301':g(['000000','000000'],0)}};
test('union bounds include outline',()=>assert.deepEqual(inkBounds(p.glyphs.A),{left:1,right:4,width:4}));
test('fit preserves ink, resets offset, uses gap and space width; repeat is no-op',()=>{const o={mode:'fit',gap:2,alignment:'left',blankAdvance:3};const n=normalizeSpacing(p,o);assert.deepEqual(n.glyphs.A.bitmap,['011000','010000']);assert.deepEqual(n.glyphs.A.outline,['100100','100000']);assert.equal(n.glyphs.A.advance,6);assert.equal(n.glyphs.A.offsetX,0);assert.equal(n.glyphs.B.advance,3);assert.equal(n.glyphs[' '].advance,3);assert.equal(n.glyphs['\u0301'].advance,0);assert.equal(normalizeSpacing(n,o),n);assert.equal(p.glyphs.A.bitmap[0],'001100');});
test('mono advances equal; alignment changes offset without clipping',()=>{for(const [alignment,expected] of [['left',0],['center',1],['right',3]]){const o={mode:'mono',gap:1,alignment,blankAdvance:3};const n=normalizeSpacing(p,o);assert.ok(Object.values(n.glyphs).every(g=>g.advance===5));assert.equal(n.glyphs.B.offsetX,expected);assert.equal(n.glyphs.B.bitmap[0],'100000');assert.equal(normalizeSpacing(n,o),n)}});
