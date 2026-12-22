import test from 'node:test'
import assert from 'node:assert/strict'
import {judge} from '../supabase/functions/review/judge.js'

const row={prompt:'How long?',reference:'30 days',candidate:'14 days'}
const config={GEMINI_API_KEY:'test-only',VITE_SUPABASE_URL:'https://test.supabase.co',VITE_SUPABASE_PUBLISHABLE_KEY:'public'}
const call=(body,fetch,authorization='Bearer abc')=>judge({body,method:'POST',headers:{authorization}},config,fetch)
test('no Gemini request before sign-in or quota approval',async()=>{
  const unexpected=()=>assert.fail('unexpected fetch')
  assert.equal((await call(row,unexpected,'')).status,401)
  assert.equal((await call({...row,prompt:' '},unexpected)).status,400)
  assert.equal((await call(row,async()=>Response.json(false))).status,429)
  assert.equal((await call(row,async()=>new Response(null,{status:401}))).status,401)
})
test('send only the selected fields and validate output',async()=>{
  const verdict={verdict:'Fail',reason:'14 days conflicts with 30 days.'}
  const fake=async(url,init)=>{
    if(url.includes('supabase.co')){
      assert.equal(init.headers.Authorization,'Bearer abc')
      return Response.json(true)
    }
    assert.equal(init.headers['x-goog-api-key'],'test-only')
    assert.deepEqual(JSON.parse(JSON.parse(init.body).contents[0].parts[0].text),row)
    return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(verdict)}]}}]})
  }
  assert.deepEqual((await call({...row,baseline:'private'},fake)).body,verdict)
  verdict.verdict='maybe'
  assert.equal((await call(row,fake)).status,502)
})
import {routeReview} from '../server/judge.js'
test('production relay forwards only the user token and case to the configured project',async()=>{
  const req={method:'POST',headers:{authorization:'Bearer test',cookie:'private'},body:row}
  const relay=async(url,init)=>{
    assert.equal(url,'https://tupdnrkdijkiglygjdzx.supabase.co/functions/v1/review')
    assert.equal(init.headers.Authorization,'Bearer test')
    assert.equal(init.headers.cookie,undefined)
    assert.deepEqual(JSON.parse(init.body),row)
    return Response.json({error:'Limit reached'},{status:429})
  }
  assert.equal((await routeReview(req,{},relay)).status,429)
  req.headers.authorization=''
  assert.equal((await routeReview(req,{},()=>assert.fail())).status,401)
})
