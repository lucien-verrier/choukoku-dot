import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {parse} from 'node:path';

test('source module basenames are unique on case-insensitive filesystems',()=>{
 const seen=new Map();
 for(const entry of readdirSync(new URL('../src/',import.meta.url))){
  const {name,ext}=parse(entry);
  if(!['.ts','.tsx','.js','.jsx','.mts','.mjs'].includes(ext))continue;
  const key=name.toLowerCase();
  assert.ok(!seen.has(key),`Ambiguous module resolution: ${seen.get(key)} and ${entry}`);
  seen.set(key,entry);
 }
});
