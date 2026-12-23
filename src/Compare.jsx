import React,{useEffect,useRef,useState} from 'react'
import {Play,Plus,Trash2,Save} from 'lucide-react'
import {Usage,useAccount} from './Cloud'
import {evaluate} from './evaluation'

const blank=()=>({prompt:'',reference:''})
const initial={project:'My project',name:'First comparison',model:'gemini-3.5-flash',a:'',b:'',cases:[blank()]}
const example={...initial,project:'Customer support',name:'Returns policy',
  a:'Help customers with returns. Our store accepts returns within 30 days.',
  b:'Our store accepts returns within 30 days. Answer only from this policy. State when a detail is unknown. Never assume shipping is free.',
  cases:[{prompt:'Can I return something after six weeks?',reference:'No. The return window is 30 days.'},
    {prompt:'Who pays for return shipping?',reference:'The policy does not say who pays for return shipping.'}]}

export default function Compare({source,setId,finish,memory}){
  const account=useAccount()
  const [draft,set]=useState(()=>memory.current.get(location.hash)??(source?.setup?
    {...source.setup,cases:source.rows.map(({prompt,reference})=>({prompt,reference}))}:initial))
  const savedId=setId
  const [completed,keep]=useState([])
  const [status,tell]=useState(''),[error,fail]=useState('')
  const [busy,wait]=useState(false),[revision,refresh]=useState(0)
  const [loaded,ready]=useState(!setId)
  const active=useRef(true)
  useEffect(()=>()=>{active.current=false},[])
  useEffect(()=>{
    if(!account||!setId||loaded)return
    let valid=true
    account.db.from('neem_sets').select('draft').eq('id',setId).single().then(({data,error})=>{
      if(!valid)return
      if(error)return fail('Test set unavailable. Open My workspace and choose another set.')
      set(data.draft)
      ready(true)
    })
    return ()=>{valid=false}
  },[account,setId,loaded])
  useEffect(()=>{if(loaded)memory.current.set(location.hash,draft)},[draft,loaded])
  function patch(values){
    set({...draft,...values})
    keep([]);tell('');fail('')
  }
  const {project,name,cases,model,a,b}=draft
  async function submit(event){
    event.preventDefault()
    const mode=event.nativeEvent.submitter?.value||'run'
    if(!account)return
    const clean={project:project.trim(),name:name.trim(),a,b,model}
    if(!clean.project||!clean.name||![a,b,...cases.flatMap(c=>[c.prompt,c.reference])].every(v=>v.trim()))
      return fail('Enter a project, test set, both prompts and a reference for every question.')
    const {db,user}=account
    wait(true);fail('');tell('')
    try{
      if(mode==='save'||mode==='copy'){
        const {data,error}=await db.from('neem_sets').upsert({
          owner:user.id,id:mode==='copy'?undefined:savedId,project:clean.project,name:clean.name,
          draft:{...clean,cases},updated_at:new Date().toISOString()
        }).select('id').single()
        if(error)throw Error('Could not save your test set. Check your connection.')
        if(mode==='copy'||savedId!==data.id){
          memory.current.delete(location.hash)
          location.hash='compare/set/'+data.id
        }
        tell('Test set saved in My workspace.')
        return
      }
      const {data:{session}}=await db.auth.getSession()
      if(session?.user.id!==user.id)throw Error('Sign in again to run this test.')
      const rows=[...completed]
      for(let i=rows.length;i<cases.length;i++){
        if(!active.current)return
        tell('Generating and checking case '+(i+1)+' of '+cases.length+'…')
        const response=await fetch('/api/review',{method:'POST',headers:{
          Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
          body:JSON.stringify({action:'compare',model,a,b,...cases[i]})})
        const result=await response.json()
        if(!response.ok||!result.finding)throw Error(result.error||'Could not verify this answer. Try again.')
        rows.push({...cases[i],...result})
        keep([...rows])
      }
      const bytes=new TextEncoder().encode(JSON.stringify(cases.map(c=>[c.prompt,c.reference])))
      const signature=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('-')
      const setup={...clean,created:Date.now(),signature,rate:Math.round(rows.filter(r=>r.finding.candidatePass).length*100/rows.length)}
      const run=evaluate({name:clean.name,method:'gemini',setup,rows})
      const id='run-'+crypto.getRandomValues(new Uint32Array(4)).join('-')
      tell('Saving your report…')
      const {error}=await db.from('neem_runs').insert({owner:user.id,id,name:run.name,snapshot:run})
      if(active.current)finish({...run,uploadFailed:!!error},id)
    }catch(e){
      tell('');fail(e instanceof TypeError?'Connection interrupted. Retry to continue.':e.message)
    }finally{wait(false);refresh(n=>n+1)}
  }
  return <form className="editor compare" onSubmit={submit}>
    <h1>Compare prompts</h1>
    <div className="mode"><b>Compare prompts</b><a href="#new">Use existing answers</a></div>
    <p>Give two system prompts the same questions. Gemini answers separately, then checks both against your references.</p>
    <Usage account={account} refresh={revision}/>
    {!account&&setId&&<a className="text-link" href="/login">Sign in to open saved sets</a>}<fieldset disabled={busy||!loaded}>
      <div className="settings">
        <label>Project<input required maxLength="60" value={project} onChange={e=>patch({project:e.target.value})}/></label>
        <label>Test set<input required maxLength="60" value={name} onChange={e=>patch({name:e.target.value})}/></label>
        <label>Model<select value={model} onChange={e=>patch({model:e.target.value})}><option value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite</option><option value="gemini-3.5-flash">Gemini 3.5 Flash</option></select></label>
      </div>
      <div className="tools"><button type="button" className="text-link" onClick={()=>{
        if((a||b||cases.some(c=>c.prompt||c.reference))&&!confirm('Replace this draft with the example?'))return
        if(savedId){memory.current.set('#compare',example);location.hash='compare'}else patch(example)
      }}>Load returns example</button></div>
      <div className="pair prompts">{['a','b'].map((k,i)=><label key={k}><span>{i?'B   Candidate prompt':'A   Baseline prompt'}</span>
        <textarea required maxLength="4000" rows="5" placeholder={i?'Your revised instructions':'Your current instructions'} value={draft[k]} onChange={e=>patch({[k]:e.target.value})}/>
      </label>)}</div>
      <div className="row"><h2>Test cases</h2><button className="lite" type="button" disabled={cases.length>=5} onClick={()=>patch({cases:[...cases,blank()]})}><Plus/>Add case</button></div>
      {cases.map((row,i)=><div key={i} className="question">
        <div className="row"><b>Case {i+1}{completed[i]?' · Checked':''}</b>
        {cases.length>1&&<button type="button" aria-label={'Remove case '+(i+1)} onClick={()=>patch({cases:cases.filter((_,j)=>j!==i)})}><Trash2/></button>}</div>
        <div className="pair">{['prompt','reference'].map((k,n)=><label key={k}>{n?'Reference answer':'Question'}
          <textarea required maxLength="4000" rows="2" value={row[k]} onChange={e=>patch({cases:cases.map((c,j)=>j===i?{...c,[k]:e.target.value}:c)})}/>
        </label>)}</div>
        {completed[i]&&<details><summary>Review completed answers</summary><p>A · {completed[i].baseline}</p><p>B · {completed[i].candidate}</p><p>{completed[i].finding.reason}</p></details>}
      </div>)}
      <p className="explain">Running sends prompts, questions, answers and references to Google and saves results to your account. Avoid sensitive data. Each case uses one attempt, including failed requests. Edits reset progress.</p>
      {account?<div className="tools">
        <button className="dark" value="run"><Play/>{completed.length?'Resume':'Run comparison'} · {cases.length-completed.length} {cases.length-completed.length===1?'attempt':'attempts'}</button>
        <button className="lite" value="save"><Save/>{savedId?'Update test set':'Save test set'}</button>
        {savedId&&<button className="lite" value="copy">Save a copy</button>}
      </div>:<div className="tools"><a className="dark" href="/login?run=compare">Log in to compare</a><a className="lite" href="/signup?run=compare">Create account</a></div>}
    </fieldset>
    <p role="status">{status}</p>{error&&<p role="alert">{error}</p>}
  </form>
}
