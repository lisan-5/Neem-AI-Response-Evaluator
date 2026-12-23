import React,{useEffect,useRef,useState} from 'react'
import {ArrowUpRight,Check,X} from 'lucide-react'
import {projectUrl,publishableKey} from './project'
import './pricing.css'

const offers=[
  {name:'Free',price:0,description:'Check a new prompt against the version you use today.',label:'Available now',includes:'Included today',items:[
    'Unlimited local runs, up to 100 cases each',
    'Paste answers or import a CSV',
    'Exact match, text checks and AI similarity',
    'See regressions and flag changed numbers',
    'Record decisions and export scores as CSV',
    'Save private cloud snapshots with an account',
    '5 daily Gemini attempts for comparisons or reviews',
    'Reusable test sets, projects and pass-rate trends',
    'Evidence checks and prompt suggestions'
  ]},
  {name:'Pro',price:7,description:'Run larger test sets and track changes across releases.',label:'Early access',includes:'Everything in Free, plus',items:[
    'Up to 1,000 cases per run',
    '100 extra Gemini reviews each month',
    'Review selected cases together in a batch',
    'Version history for shared test sets',
    'Compare releases across multiple projects',
    'Group failures by topic or model version',
    'Download a PDF summary for each release'
  ]},
  {name:'Team',price:19,description:'Give developers and reviewers one place to sign off on a release.',label:'Early access',includes:'Everything in Pro, plus',items:[
    'A shared workspace for up to 5 people',
    '500 extra Gemini reviews per month, shared',
    'Shared test sets and reference answers',
    'Assign failed cases to individual reviewers',
    'Discuss decisions alongside each answer',
    'Control who can edit tests or approve results',
    'Run checks from your CI pipeline via API'
  ]}
]

function Pattern({index}){
  return <svg className="plan-art" viewBox="-65 -55 130 110" fill="none" stroke="currentColor" strokeWidth="1.1" aria-hidden="true">
    {Array.from({length:22},(_,i)=><ellipse key={i} rx={index===1?18:14} ry={index===2?29:42}
      transform={index===0?'translate('+(i-11)*2+' 0) rotate(32)':index===1?'rotate('+i*8+')':'rotate('+i*16+') translate(18 0)'}/>)}
  </svg>
}

function Request({initial,onClose}){
  const dialog=useRef(null)
  const [plan,choose]=useState(initial)
  const [state,set]=useState('ready')
  useEffect(()=>{dialog.current.showModal()},[])
  async function submit(event){
    event.preventDefault()
    if(state==='pending')return
    const fields=new FormData(event.currentTarget)
    if(fields.get('website'))return
    set('pending')
    try{
      const url=import.meta.env.VITE_SUPABASE_URL||projectUrl
      const response=await fetch(url+'/rest/v1/rpc/request_neem_access',{
        method:'POST',signal:AbortSignal.timeout(15000),
        headers:{apikey:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||publishableKey,'Content-Type':'application/json'},
        body:JSON.stringify({plan,email:fields.get('email').trim(),message:fields.get('message').trim()})
      })
      if(!response.ok)throw Error()
      set(await response.json()===true?'sent':'limit')
    }catch{set('error')}
  }
  return <dialog className="access" ref={dialog} onClose={onClose} aria-labelledby="access-heading">
    <button className="dismiss" aria-label="Close" onClick={()=>dialog.current.close()}><X/></button>
    <span className="cap">Neem / Early access</span>
    {state==='sent'?<div role="status">
      <h3 id="access-heading">Request received</h3>
      <p>You're on the {plan} list. We'll email you when we have a spot. You can keep using Free in the meantime.</p>
      <button className="primary" onClick={()=>dialog.current.close()}>Done</button>
    </div>:<form onSubmit={submit}>
      <h3 id="access-heading">Request early access</h3>
      <p>We'll use your email for {plan} availability and feedback. No payment or subscription.</p>
      <fieldset disabled={state==='pending'}>
        <input name="website" hidden tabIndex="-1" autoComplete="off"/>
        <label>Plan<select value={plan} onChange={e=>choose(e.target.value)}>
          {offers.slice(1).map(o=><option key={o.name} value={o.name}>{o.name} &middot; ${o.price}/month proposed</option>)}
        </select></label>
        <label>Email<input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@company.com" pattern=".+@.+[.].+"/></label>
        <label>Message (optional)<textarea name="message" maxLength={600} rows={3} placeholder="What are you trying to test?"/></label>
        {['error','limit'].includes(state)&&<div role="alert">{state==='limit'?'Please try again in ten minutes.':'Could not confirm your request. Check your email address and try again.'}</div>}
        <button className="primary">{state==='pending'?'Sending...':'Send request'} <ArrowUpRight size={18}/></button>
      </fieldset>
    </form>}
  </dialog>
}

export function Pricing(){
  const [selected,select]=useState(null)
  return <section className="block offers" id="pricing">
    <div className="cap">Pricing <span>USD / Monthly</span></div>
    <h2>Start with Free.</h2>
    <p>Compare up to 100 cases per run without an account. Pro and Team are in development. Join the early access list to help shape them.</p>
    <div className="plans">{offers.map(({name,price,description,label,includes,items},index)=>
      <article key={name} className={'offer '+name.toLowerCase()}>
        <Pattern index={index}/>
        <span className="cap">{label}</span>
        <h3>{name}</h3>
        <p>{description}</p>
        <div className="cost"><strong>${price}</strong> / month{name==='Team'?' per team':''}</div>
        {price?<button aria-label={'Request '+name+' early access'} onClick={()=>select(name)}>Request early access <ArrowUpRight/></button>
          :<a href="/signup">Create free account <ArrowUpRight/></a>}
        <small>{price?'Proposed price. No payment today.':'No credit card needed.'}</small>
        <h4>{includes}{price?' (planned)':''}</h4>
        <ul>{items.map(item=><li key={item}><Check size={17}/>{item}</li>)}</ul>
      </article>
    )}</div>
    <div className="plan-note">Prefer to keep your data on this device? <a href="#new">Run a local evaluation <ArrowUpRight size={16}/></a></div>
    {selected&&<Request initial={selected} onClose={()=>select(null)}/>}
  </section>
}
