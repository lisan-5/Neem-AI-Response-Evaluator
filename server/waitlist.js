import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const emailPattern=/^[a-z0-9.!#$%&'*+/=?^_{|}~-]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i
const valid=email=>email.length<=254&&emailPattern.test(email)&&!email.startsWith('.')&&!email.includes('..')&&!email.includes('.@')

export function openWaitlist(folder=process.env.NEEM_DATA_DIR||'.neem-private'){
  mkdirSync(folder,{recursive:true,mode:0o700})
  const db=new DatabaseSync(join(folder,'waitlist.sqlite'))
  db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS signups (email TEXT PRIMARY KEY COLLATE NOCASE, created TEXT NOT NULL, attempts INTEGER DEFAULT 0, retry_at INTEGER DEFAULT 0, accepted TEXT)')
  return db
}

export async function notify(recipient,origin,fields,request=fetch){
  if(!valid(recipient))throw Error('Invalid waitlist recipient')
  const url=new URL(origin)
  const response=await request('https://formsubmit.co/ajax/'+recipient,{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(120000),
    headers:{Accept:'application/json','Content-Type':'application/json',Origin:url.origin,Referer:url.origin+'/'},
    body:JSON.stringify({...fields,_subject:'Neem waitlist signup',_template:'table'})
  })
  if(!response.ok) return false
  const result=await response.json()
  // FormSubmit may return HTTP 200 for a rejected request.
  return result.success===true||result.success==='true'
}

export function createWaitlist({db,recipient,origin,request=fetch}){
  // Claim a row before contacting the relay. An interrupted request is
  // eligible again once its lease expires, even across server restarts.
  const claim=db.prepare('UPDATE signups SET attempts=attempts+1, retry_at=? WHERE email=(SELECT email FROM signups WHERE accepted IS NULL AND retry_at<=? ORDER BY created LIMIT 1) RETURNING email,created,attempts')
  const accept=db.prepare('UPDATE signups SET accepted=? WHERE email=?')
  const defer=db.prepare('UPDATE signups SET retry_at=? WHERE email=?')
  const insert=db.prepare('INSERT OR IGNORE INTO signups (email,created) VALUES (?,?)')
  let busy=false,closed=false
  async function flush(){
    if(!recipient||closed||busy)return
    busy=true
    try{
      while(!closed){
        const now=Date.now()
        const row=claim.get(now+180000,now)
        if(!row) break
        let ok=false
        try{
          ok=await notify(recipient,origin,{email:row.email,joined:row.created},request)
        }catch{ /* Retain transport failures for later delivery. */ }
        if(closed)break
        if(ok) accept.run(new Date().toISOString(),row.email)
        else{
          const delay=Math.min(86400000,300000*2**Math.min(9,row.attempts-1))
          defer.run(Date.now()+delay,row.email)
          console.warn('Neem waitlist notification pending. Check the relay and inbox activation.')
          break
        }
      }
    }catch{console.error('Neem waitlist queue unavailable.')}
    finally{busy=false}
  }
  const limits=new Map()
  let resetAt=0
  async function handle(req,res){
    const respond=status=>{
      res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(JSON.stringify({joined:status===200}))
    }
    if(req.method!=='POST')return respond(405)
    if(req.headers['sec-fetch-site']==='cross-site')return respond(403)
    if(req.headers['content-type']?.split(';')[0]!=='application/json')return respond(415)
    if(Date.now()>resetAt){limits.clear();resetAt=Date.now()+300000}
    const ip=req.socket.remoteAddress
    if((limits.get(ip)||0)>=20)return respond(429)
    limits.set(ip,(limits.get(ip)||0)+1)
    let body='',payload
    try{
      req.setEncoding('utf8')
      for await(const chunk of req){
        body+=chunk
        if(body.length>2048)return respond(413)
      }
      payload=JSON.parse(body)
    }catch{return respond(400)}
    const email=typeof payload?.email==='string'?payload.email.trim():''
    if(!valid(email)||payload.website)return respond(400)
    try{insert.run(email,new Date().toISOString())}
    catch{return respond(503)}
    respond(200)
    void flush()
  }
  const timer=setInterval(flush,60000)
  timer.unref()
  void flush()
  return {handle,flush,close(){closed=true;clearInterval(timer);db.close()}}
}

export function serveWaitlist(env=process.env){
  if(!env.NEEM_WAITLIST_TO) console.warn('Waitlist storage only. Configure NEEM_WAITLIST_TO to enable email.')
  return createWaitlist({db:openWaitlist(env.NEEM_DATA_DIR),recipient:env.NEEM_WAITLIST_TO,origin:env.NEEM_PUBLIC_URL||'http://127.0.0.1:5173'})
}
