import test from 'node:test';
import assert from 'node:assert/strict';
import {readStored,writeStored} from '../src/storage.mjs';
test('storage helpers read and persist values',()=>{
  const values=new Map();
  const fake={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
  assert.equal(readStored('score','0',fake),'0');
  assert.equal(writeStored('score',120,fake),true);
  assert.equal(readStored('score','0',fake),'120');
});
test('storage helpers gracefully handle blocked browser storage',()=>{
  const blocked={getItem(){throw new Error('blocked')},setItem(){throw new Error('blocked')}};
  assert.equal(readStored('x','fallback',blocked),'fallback');
  assert.equal(writeStored('x','value',blocked),false);
});
