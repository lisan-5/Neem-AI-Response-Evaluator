import test from 'node:test'
import assert from 'node:assert/strict'
import {judge} from '../supabase/functions/review/judge.js'
import {evaluate,resultsCSV} from '../src/evaluation.js'

const input={action:'compare',model:'gemini-3.1-flash-lite',a:'Respond briefly',b:'Use evidence',prompt:'When?',reference:'July 13'}
const env={GEMINI_API_KEY:'test',VITE_SUPABASE_URL:'https://db.test',VITE_SUPABASE_PUBLISHABLE_KEY:'public'}
function run(body,request){
  return judge({method:'POST',headers:{authorization:'Bearer test'},body},env,request)
}
const finding={baselinePass:true,candidatePass:false,issue:'Factual conflict',reason:'June differs from July',suggestion:'Copy the date exactly'}
const reply=text=>Response.json({candidates:[{content:{parts:[{text}]}}]})
test('one quota reservation, two isolated generations, then an evidence check',async()=>{
  const calls=[]
  const result=await run(input,async(url,init)=>{
    calls.push(JSON.parse(init.body))
    return calls.length===1?Response.json(true):reply(['','','July 13','June 13',JSON.stringify(finding)][calls.length])
  })
  assert.equal(result.status,200)
  assert.equal(calls.length,4)
  assert.equal(calls[1].generationConfig.thinkingConfig.thinkingLevel,'LOW')
  assert.deepEqual(calls.slice(1,3).map(c=>c.systemInstruction.parts[0].text),[input.a,input.b])
  for(const c of calls.slice(1,3))assert.equal(c.contents[0].parts[0].text,input.prompt)
  assert.deepEqual(result.body,{baseline:'July 13',candidate:'June 13',finding})
  const row={prompt:input.prompt,reference:input.reference,...result.body}
  const report=evaluate({name:'Dates',method:'gemini',setup:input,rows:[row]})
  assert.equal(report.results[0].change,'Regressed')
  assert.match(resultsCSV(report),/Copy the date exactly/)
})
test('a transient provider failure retries only that request within one quota claim',async()=>{
  let claims=0,attempts=0
  const result=await run(input,async(url,init)=>{
    if(url.startsWith('https://db')){claims++;return Response.json(true)}
    if(!attempts++)return new Response(null,{status:503})
    return reply(JSON.parse(init.body).generationConfig.responseSchema?JSON.stringify(finding):'July 13')
  })
  assert.equal(result.status,200)
  assert.equal(claims,1)
  assert.equal(attempts,4)
})

test('reject unknown models, empty prompts, quota exhaustion and invalid verdicts',async()=>{
  for(const change of [{model:'other'},{a:''},{reference:4}]){
    assert.equal((await run({...input,...change},()=>assert.fail())).status,400)
  }
  assert.equal((await run(input,async()=>Response.json(false))).status,429)
  const bad=await run(input,async url=>url.startsWith('https://db')?Response.json(true):reply('{}'))
  assert.equal(bad.status,502)
})
