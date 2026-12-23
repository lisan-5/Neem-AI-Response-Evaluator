import {judge} from '../supabase/functions/review/judge.js'
import {projectUrl,publishableKey} from '../src/project.js'

export async function routeReview(req,env,request=fetch){
  if((env.GEMINI_API_KEY&&env.VITE_SUPABASE_URL&&env.VITE_SUPABASE_PUBLISHABLE_KEY)||req.method!=='POST'||!req.headers.authorization)
    return judge(req,env,request)
  if(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_URL!==projectUrl)
    return {status:503,body:{error:'Configure Gemini for this project.'}}
  try{
    const response=await request(projectUrl+'/functions/v1/review',{
      method:'POST',signal:AbortSignal.timeout(req.body?.action==='compare'?75000:29000),
      headers:{Authorization:req.headers.authorization,apikey:publishableKey,'Content-Type':'application/json'},
      body:JSON.stringify(req.body)
    })
    return {status:response.status,body:await response.json()}
  }catch{return {status:502,body:{error:'The review service is unavailable.'}}}
}

export async function handle(req,res,env=process.env){
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Type','application/json')
  try{
    let body=req.body
    if(body===undefined&&req.method==='POST'){
      const chunks=[]
      let size=0
      for await(const chunk of req){
        if((size+=chunk.length)>110000)throw Error()
        chunks.push(chunk)
      }
      body=Buffer.concat(chunks).toString()
    }
    if(typeof body==='string')body=JSON.parse(body)
    const result=await routeReview({method:req.method,headers:req.headers,body},env)
    res.writeHead(result.status).end(JSON.stringify(result.body))
  }catch{res.writeHead(400).end(JSON.stringify({error:'Invalid request.'}))}
}
