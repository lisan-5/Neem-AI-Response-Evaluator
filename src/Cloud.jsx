import React,{useEffect,useState} from 'react'
import {CloudUpload,Cloud,Trash2} from 'lucide-react'
import {evaluate} from './evaluation'

import {projectUrl,publishableKey} from './project'

const production=typeof location!=='undefined'&&location.hostname==='neem-ai.vercel.app'
const url=import.meta.env.VITE_SUPABASE_URL||(production&&projectUrl)
const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||(production&&publishableKey)
export const configured=Boolean(url&&key)
let client
function connect(){
  return client??=import('@supabase/supabase-js').then(({createClient})=>
    createClient(url,key,{auth:{detectSessionInUrl:false}}))
}

function useAccount(){
  const [account,set]=useState(null)
  useEffect(()=>{
    if(!configured)return
    let active=true,subscription
    connect().then(db=>{
      if(active)subscription=db.auth.onAuthStateChange((_,session)=>{
        if(session&&['#history/signup','#history/login'].includes(location.hash))location.replace('#history')
        set(session?{db,user:session.user}:null)
      }).data.subscription
    }).catch(()=>set(null))
    return ()=>{active=false;subscription?.unsubscribe()}
  },[])
  return account
}

function SignIn({mode}){
  const signup=mode==='signup'
  const [message,set]=useState('')
  const [busy,wait]=useState(false)
  async function submit(event){
    event.preventDefault()
    const form=new FormData(event.currentTarget)
    set('')
    const credentials={email:form.get('email').trim(),password:form.get('password')}
    wait(true)
    try{
      const {auth}=await connect()
      const {data,error}=signup?await auth.signUp({...credentials,options:{emailRedirectTo:location.origin}}):await auth.signInWithPassword(credentials)
      if(error)set(error.message)
      else if(!data.session)set('Check your email to confirm your account, then sign in here.')
    }catch{set('Unable to reach Supabase. Try again.')}
    finally{wait(false)}
  }
  return <form className="neem-cloud" onSubmit={submit}>
    <b><Cloud size={18}/> Cloud history</b>
    <p>Save a snapshot across devices or ask Gemini about a case. Local runs stay on this device until you upload them.</p>
    <div className="tools">
      <label>Email<input name="email" type="email" required autoComplete="username"/></label>
      <label>Password<input name="password" type="password" required minLength="8" autoComplete={signup?"new-password":"current-password"}/></label>
      <button className="dark" disabled={busy}>{busy?'Please wait...':signup?'Create account':'Log in'}</button>
      <a className="lite" href={signup?'#history/login':'#history/signup'}>{signup?'Log in':'Create account'}</a>
    </div>
    <small role="status">{message}</small>
  </form>
}

function Archive({account:{db,user},restore}){
  const [items,list]=useState([])
  const [message,set]=useState('Loading snapshots...')
  const [busy,wait]=useState(false)
  useEffect(()=>{
    let active=true
    db.from('neem_runs').select('id,name,updated_at').order('updated_at',{ascending:false}).then(({data,error})=>{
      if(!active)return
      if(data)list(data)
      set(error?'Could not load cloud history.':data.length?'':'Choose Save to cloud from an evaluation to add a snapshot.')
    })
    return ()=>{active=false}
  },[db])
  async function action(id,remove){
    if(remove&&!window.confirm('Delete this cloud snapshot? Device copies will remain.'))return
    wait(true)
    try{
      const table=db.from('neem_runs')
      if(remove){
        const {error}=await table.delete().eq('id',id)
        if(error)throw error
        list(items.filter(item=>item.id!==id))
        set('Cloud snapshot deleted.')
      }else{
        const {data:{snapshot},error}=await table.select('snapshot').eq('id',id).single()
        if(error)throw error
        const {name,method,threshold,rows,reviews,results}=snapshot
        const run=evaluate({name,method,threshold,rows},results.map(r=>[r.before,r.after]))
        restore({...run,reviews:reviews||{}})
      }
    }catch{set('Could not access that snapshot. Refresh history and try again.')}
    finally{wait(false)}
  }
  return <section className="neem-cloud">
    <div className="row"><b><Cloud size={18}/> {user.email}</b><button className="lite" onClick={async()=>{
      const {error}=await db.auth.signOut({scope:'local'})
      if(error)set('Sign out failed. Try again.')
    }}>Sign out</button></div>
    <p>Opening a snapshot creates a local copy for this tab. It stays open after sign-out.</p>
    {items.map(item=><div className="row" key={item.id}>
      <button className="text-link" disabled={busy} onClick={()=>action(item.id,false)}>{item.name}</button>
      <small>{new Date(item.updated_at).toLocaleString()}</small>
      <button disabled={busy} aria-label={'Delete cloud snapshot '+item.name} onClick={()=>action(item.id,true)}><Trash2 size={16}/></button>
    </div>)}
    <small role="status">{message}</small>
  </section>
}

export function CloudHistory({restore,mode}){
  const account=useAccount()
  if(!configured)return null
  return account?<Archive key={account.user.id} account={account} restore={restore}/>:<SignIn key={mode} mode={mode}/>
}

export function CloudSave({run}){
  const account=useAccount()
  const [busy,wait]=useState(false)
  const [message,set]=useState('')
  if(!configured)return null
  if(!account)return <a href="#history" className="lite">Sign in to save online</a>
  async function save(){
    if(!window.confirm('Upload all cases and reviews to '+account.user.email+'? This replaces the previous cloud snapshot of this run.'))return
    wait(true)
    try{
      const {error}=await account.db.from('neem_runs').upsert({
        owner:account.user.id,id:run.id,name:run.name,snapshot:run,updated_at:new Date().toISOString()
      })
      set(error?'Upload failed. Check the 2 MB limit.':'Snapshot saved')
    }catch{set('Upload failed. Try again.')}
    finally{wait(false)}
  }
  return <><button className="lite" disabled={busy} onClick={save}><CloudUpload/>Save to cloud</button><small role="status">{message}</small></>
}

export function SecondOpinion({row}){
  const account=useAccount()
  const [busy,wait]=useState(false)
  const [result,set]=useState(null)
  if(!configured)return null
  async function review(){
    wait(true)
    try{
      const {data:{session}}=await account.db.auth.getSession()
      if(!session)throw Error()
      const {prompt,reference,candidate}=row
      const response=await fetch('/api/review',{method:'POST',
        headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
        body:JSON.stringify({prompt,reference,candidate})})
      set(await response.json())
    }catch{set({error:'Review unavailable. Check your connection and sign-in.'})}
    finally{wait(false)}
  }
  return <section className="neem-cloud">
    <b>Gemini second opinion</b>
    <p>Send only this prompt, reference and candidate to Google Gemini. The original score stays unchanged. Avoid sensitive data.</p>
    {account?<button className="dark" disabled={busy} onClick={review}>{busy?'Checking answer...':'Review with Gemini'}</button>:<a className="text-link" href="#history">Sign in to review</a>}
    {result&&<p role="status">{result.error||<><strong>{result.verdict} </strong>{result.reason}</>}</p>}
  </section>
}
