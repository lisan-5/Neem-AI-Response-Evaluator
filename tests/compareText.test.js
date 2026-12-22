import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compareText} from '../src/compareText.js'

test('highlight separate changes without hiding unchanged words',()=>{
  const diff=compareText('Trial 14 days, then $7.','Trial 30 days, then $9.')
  assert.deepEqual(diff.map(parts=>parts.filter(p=>p.changed).map(p=>p.text)),[['14','7'],['30','9']])
})
test('preserve exact input even with whitespace, repeated tokens, Unicode and long edits',()=>{
  for(const pair of [['ab ab','ab'],['','new'],['🤖 café\n','🤖 café!'],['a '.repeat(1700),'b!'.repeat(1800)],['same','same']]){
    assert.deepEqual(compareText(...pair).map(parts=>parts.map(p=>p.text).join('')),pair)
  }
})
