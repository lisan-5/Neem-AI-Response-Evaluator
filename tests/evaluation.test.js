import test from 'node:test'
import assert from 'node:assert/strict'
import {demo,fromCSV,toCSV,defaults,evaluate,validate,score,resultsCSV} from '../src/evaluation.js'

test('demo counts match the published example',()=>{
  assert.equal(demo.results.filter(r=>r.pass).length,23)
  assert.equal(demo.results.filter(r=>r.basePass).length,19)
  assert.equal(demo.results.filter(r=>r.change==='Improved').length,5)
  assert.equal(demo.results.filter(r=>r.change==='Regressed').length,1)
  assert.equal(demo.results[16].change,'Regressed')
})

test('CSV parsing handles embedded commas, quotes, newlines and Unicode',()=>{
  const row={prompt:'"When, why?"\nNext',reference:'መልስ',baseline:'🙂',candidate:'5'}
  assert.deepEqual(fromCSV(toCSV([row])),[row])
  assert.deepEqual(fromCSV(resultsCSV(demo)),demo.rows)
})
test('invalid rows and files are rejected',()=>{
  assert.throws(()=>fromCSV('prompt,baseline\n1,2'),/headers/)
  assert.throws(()=>fromCSV('prompt,reference,baseline,candidate\na,b,c,d,e'),/columns/)
  assert.throws(()=>validate(defaults().rows),/prompt/)
  assert.throws(()=>validate(Array(101).fill(demo.rows[0])),/100/)
  assert.throws(()=>validate([{...demo.rows[0],candidate:'a'.repeat(4001)}]),/4,000/)
})
test('CSV export escapes formula prefixes',()=>{
  assert.match(toCSV([{prompt:'=10+1'}]),/"'=10/)
})
test('exact and contains normalize whitespace, case, and Unicode',()=>{
  const row={reference:'Café noir',baseline:' CAFE\u0301   Noir ',candidate:'Café noir please'}
  assert.deepEqual(score(row,'exact'),[1,0])
  assert.deepEqual(score(row,'contains'),[1,1])
})
test('a number difference survives as a separate warning, even above cutoff',()=>{
  const rows=[{...demo.rows[0],candidate:'7 days'}]
  const run=evaluate({...defaults(),rows},[[.80,.889]])
  assert.equal(run.results[0].numberWarning,true)
  assert.equal(run.results[0].change,'Stable pass')
  assert.match(resultsCSV(run),/Stable pass,true,Unreviewed/)
  assert.throws(()=>evaluate({...defaults(),rows},[[1,NaN]]),/similarity/)
})
test('different thresholds change outcomes without changing raw scores',()=>{
  const draft={...defaults(),rows:demo.rows.slice(0,1)}
  const scores=[[.24,.89]]
  assert.equal(evaluate(draft,scores).results[0].change,'Improved')
  const strict=evaluate({...draft,threshold:90},scores)
  assert.equal(strict.results[0].change,'Stable fail')
  assert.equal(strict.results[0].after,.89)
})
