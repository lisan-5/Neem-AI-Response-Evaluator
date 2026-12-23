import React,{useEffect,useState} from 'react'
import {CloudUpload,Cloud,Trash2} from 'lucide-react'
import {evaluate} from './evaluation'
import {configured,connect} from './accountClient'

export function Usage({account,refresh=0}){
  const [used,set]=useState(null)
  useEffect(()=>{
    if(!account)return
    let active=true
    account.db.rpc('neem_usage').then(({data})=>{if(active)set(data)})
    return ()=>{active=false}
  },[account,refresh])
  return account&&<small className="quota">Free · {used==null?'Usage unavailable':(5-used)+' of 5 attempts left'} · Resets at 00:00 UTC</small>
}

export function useAccount(){
  const [account,set]=useState(null)
  useEffect(()=>{
    if(!configured)return
    let active=true,subscription
    connect().then(db=>{
      if(active)subscription=db.auth.onAuthStateChange((_,session)=>{
        set(session?{db,user:session.user}:null)
      }).data.subscription
    }).catch(()=>set(null))
    return ()=>{active=false;subscription?.unsubscribe()}
  },[])
  return account
}

function Archive({account,restore}){
  const {db,user}=account
  const [sets,update]=useState([])
  const [project,choose]=useState('')
  const [problem,warn]=useState('')
  const [items,list]=useState([])
  const projects=[...new Set([...sets.map(s=>s.project),...items.map(i=>i.setup?.project).filter(Boolean)])]
  const visible=items.filter(i=>!project||i.setup?.project===project)
  const groups=new Map()
  for(const item of visible){
    const s=item.setup
    if(!s?.signature)continue
    const key=JSON.stringify([s.project,s.name,s.signature,s.model])
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(item)
  }
  async function removeSet(item){
    if(!window.confirm('Delete this test set? Past runs will remain.'))return
    const {error}=await db.from('neem_sets').delete().eq('id',item.id)
    if(error)warn('Could not delete this set.')
    else update(sets.filter(s=>s.id!==item.id))
  }
  const [message,set]=useState('Loading snapshots...')
  const [busy,wait]=useState(false)
  useEffect(()=>{
    let active=true
    db.from('neem_sets').select('id,project,name').order('updated_at',{ascending:false}).then(({data,error})=>{
      if(!active)return
      if(error)warn('Could not load saved sets.')
      else update(data)
    })
    db.from('neem_runs').select('id,name,updated_at,setup:snapshot->setup').order('updated_at',{ascending:false}).then(({data,error})=>{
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
        const run=evaluate({name,method,threshold,rows,setup:snapshot.setup},results.map(r=>[r.before,r.after]))
        restore({...run,reviews:reviews||{}},id)
      }
    }catch{set('Could not access that snapshot. Refresh history and try again.')}
    finally{wait(false)}
  }
  return <section className="neem-cloud archive">
    <div className="owner-panel"><div className="row"><b><Cloud size={18}/> {user.email}</b><button className="lite" onClick={async()=>{
      const {error}=await db.auth.signOut({scope:'local'})
      if(error)set('Sign out failed. Try again.')
      else location.reload()
    }}>Sign out</button></div>
    <Usage account={account}/>
    <div className="tools"><a href="/forgot-password" className="text-link">Reset password</a><a href="#pricing" className="text-link">Plans and early access</a></div></div>
    <div className="workspace-totals">
      {[[projects.length,'project'],[sets.length,'saved set'],[items.length,'cloud run']].map(([count,label])=><span key={label}><strong>{count}</strong>{label}{count===1?'':'s'}</span>)}
    </div>
    <div className="row"><h2>Projects</h2><select aria-label="Filter by project" value={project} onChange={e=>choose(e.target.value)}><option value="">All projects</option>{projects.map(p=><option key={p}>{p}</option>)}</select></div>
    {problem&&<p role="alert">{problem}</p>}
    {sets.length===0&&<p>Choose Compare prompts and save a test set to start a project.</p>}
    {sets.filter(s=>!project||s.project===project).map(s=><div className="row set-line" key={s.id}>
      <a href={'#compare/set/'+s.id}><small>{s.project}</small><b>{s.name}</b></a>
      <a className="lite" href={'#compare/set/'+s.id}>Open test set</a>
      <button aria-label={'Delete '+s.name} onClick={()=>removeSet(s)}><Trash2/></button>
    </div>)}
    <h2>Candidate pass rate</h2>
    <small>Oldest to newest for each test set, with matching questions, references and model.</small>
    {!groups.size&&<p>Run a prompt comparison to see its results here.</p>}
    {Array.from(groups,([key,series])=><div className="trend" key={key}>
      <b>{series[0].setup.project} / {series[0].name}</b><small>{series[0].setup.model}</small>
      <div>{series.slice().sort((a,b)=>a.setup.created-b.setup.created).map(i=><button key={i.id} disabled={busy} title={new Date(i.setup.created||i.updated_at).toLocaleString()} onClick={()=>action(i.id,false)}>
        {i.setup.rate}%<i style={{height:2+0.46*i.setup.rate}}/><small>{new Date(i.setup.created||i.updated_at).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</small>
      </button>)}</div>
    </div>)}
    <h2>Cloud history</h2>
    <p>Open a run to inspect the answers or change a prompt. Signing out clears unsaved runs in this tab.</p>
    {visible.map(item=><div className="row" key={item.id}>
      <button className="text-link" disabled={busy} onClick={()=>action(item.id,false)}>{item.setup?.project&&item.setup.project+" / "}{item.name}</button>
      <small>{new Date(item.updated_at).toLocaleString()}</small>
      <button disabled={busy} aria-label={'Delete cloud snapshot '+item.name} onClick={()=>action(item.id,true)}><Trash2 size={16}/></button>
    </div>)}
    <small role="status">{message}</small>
  </section>
}

export function CloudHistory({restore}){
  const account=useAccount()
  if(!configured)return null
  return account?<Archive key={account.user.id} account={account} restore={restore}/>:<div className="guest-space">
    <img src="/echo-640.webp" alt=""/>
    <h2>Keep your tests together.</h2>
    <p>Sign in to save prompts, compare runs and pick up where you left off on another device.</p>
    <div className="tools"><a className="dark" href="/login">Log in</a><a className="lite" href="/signup">Create account</a></div>
  </div>
}

export function CloudSave({run}){
  const account=useAccount()
  const [busy,wait]=useState(false)
  const [message,set]=useState('')
  if(!configured)return null
  if(!account)return <a href={"/login?run="+run.id} className="lite">Sign in to save online</a>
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
    {account?<button className="dark" disabled={busy} onClick={review}>{busy?'Checking answer...':'Review with Gemini'}</button>:<a className="text-link" href={"/login?run="+encodeURIComponent(location.hash.slice(1))}>Sign in to review</a>}
    {result&&<p role="status">{result.error||<><strong>{result.verdict} </strong>{result.reason}</>}</p>}
  </section>
}
