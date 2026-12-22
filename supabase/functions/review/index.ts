import {judge} from './judge.js'

Deno.serve(async request=>{
  const headers={'Cache-Control':'no-store'}
  try{
    const body=await request.json()
    const result=await judge({
      method:request.method,body,
      headers:{authorization:request.headers.get('authorization')}
    },{
      VITE_SUPABASE_URL:Deno.env.get('SUPABASE_URL'),
      VITE_SUPABASE_PUBLISHABLE_KEY:Deno.env.get('SUPABASE_ANON_KEY'),
      GEMINI_API_KEY:Deno.env.get('GEMINI_API_KEY'),
      GEMINI_MODEL:Deno.env.get('GEMINI_MODEL')
    })
    return Response.json(result.body,{status:result.status,headers})
  }catch{return Response.json({error:'Invalid request.'},{status:400,headers})}
})
