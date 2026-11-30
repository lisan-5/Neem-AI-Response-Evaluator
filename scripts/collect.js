import { access, readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import Papa from 'papaparse'
import { toCSV, validate } from '../src/evaluation.js'

export function readCases(text) {
  const {data,errors,meta}=Papa.parse(text,{header:true,skipEmptyLines:'greedy',transformHeader:h=>h.trim().toLowerCase()})
  if(errors.length||meta.renamedHeaders||!meta.fields.includes('prompt')||!meta.fields.includes('reference')){
    throw Error('Provide a CSV with prompt and reference columns.')
  }
  return validate(data.map(({prompt,reference})=>({prompt,reference,baseline:'pending',candidate:'pending'})))
}

export async function collect(rows,env,request=fetch) {
  const {NEEM_ENDPOINT:endpoint,NEEM_API_KEY:key,NEEM_BASELINE:baseline,NEEM_CANDIDATE:candidate}=env
  if(!endpoint||!baseline||!candidate) throw Error('Set NEEM_ENDPOINT, NEEM_BASELINE and NEEM_CANDIDATE first. See README.md.')
  const url=new URL(endpoint)
  if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname))){
    throw Error('Use HTTPS for a remote endpoint.')
  }
  if(url.username||url.password||url.search||url.hash)throw Error('Use a plain endpoint URL. Supply credentials through NEEM_API_KEY.')
  async function answer(prompt,model,i){
    const response=await request(url,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(60000),
      headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},
      body:JSON.stringify({model,messages:[{role:'user',content:prompt}]})
    })
    if(!response.ok) throw Error('HTTP '+response.status+' on case '+(i+1)+'. Check the model ID and endpoint.')
    const text=(await response.json()).choices?.[0]?.message?.content
    if(typeof text!=='string'||!text.trim()||text.length>4000) throw Error('Expected 1 to 4,000 response characters on case '+(i+1)+'.')
    return text
  }
  const results=[]
  for(const [i,{prompt,reference}] of rows.entries()){
    results.push({prompt,reference,baseline:await answer(prompt,baseline,i),candidate:await answer(prompt,candidate,i)})
  }
  return results
}

async function main(){
  const [input,output,confirm]=process.argv.slice(2)
  if(!input||!output)throw Error('Usage: npm run collect -- questions.csv answers.csv [--send]')
  const rows=readCases(await readFile(input,'utf8'))
  console.log(rows.length+' prompts, '+rows.length*2+' model requests. Your provider may charge for these calls.')
  if(confirm!=='--send'){
    console.log('Dry run only. Check the endpoint and add --send to run.')
    return
  }
  try{
    await access(output)
    throw Error('Choose a new output filename.')
  }catch(error){if(error.code!=='ENOENT')throw error}
  const results=await collect(rows,process.env)
  await writeFile(output,toCSV(results),{flag:'wx'})
  console.log('Ready to import into Neem: '+output)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  main().catch(error=>{console.error(error.message);process.exitCode=1})
}
