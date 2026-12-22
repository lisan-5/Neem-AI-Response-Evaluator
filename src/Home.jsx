import React,{useEffect,useState} from 'react'
import {ArrowUpRight,ArrowDown,ArrowRight,ChevronLeft,ChevronRight,Plus,X,Scan,Play,Menu} from 'lucide-react'
import {Specimen,Logo} from './Specimen'
import {demo} from './evaluation'
import {Playground,Samples} from './Playground'
import './signal.css'
import './motion.css'

function Waitlist(){
  const [state,setState]=useState('idle')
  const [error,setError]=useState('')
  async function join(event){
    event.preventDefault()
    if(state==='sending')return
    const fields=new FormData(event.currentTarget)
    setState('sending')
    setError('')
    try{
      const response=await fetch('/api/waitlist',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({email:fields.get('email').trim(),website:fields.get('website')}),
        signal:AbortSignal.timeout(12000)
      })
      if(response.ok && (await response.json()).joined===true){
        setState('joined')
        return
      }
      setError(response.status===400?'Enter a valid email address.':response.status===429?'Too many attempts. Please try again in a few minutes.':'We couldn’t save your email. Please try again.')
    }catch{
      setError('We couldn’t confirm your signup. Please try again.')
    }
    setState('idle')
  }
  return <section className="waitlist" id="waitlist" aria-labelledby="waitlist-title">
    <div className="invitation"><span className="kicker">Early access</span>
    {state==='joined'?<div role="status">
      <h2 id="waitlist-title">You’re on <em>the list.</em></h2>
      <p>We’ll email you when early access opens.</p>
      <a className="primary" href="#new">Start evaluating</a>
    </div>:<>
      <h2 id="waitlist-title">Join the <em>waitlist.</em></h2>
      <p>Be among the first to try new ways to test your AI.</p>
      <form onSubmit={join} aria-label="Join the Neem waitlist">
        <input name="website" hidden autoComplete="off" tabIndex="-1"/>
        <input required type="email" name="email" aria-label="Email address" placeholder="you@example.com" maxLength={254} autoComplete="email" autoCapitalize="none" spellCheck="false" readOnly={state==='sending'}/>
        <button className="primary" type="submit" disabled={state==='sending'}>{state==='sending'?'Joining…':'Join the waitlist'}</button>
      </form>
      {error&&<div role="alert">{error}</div>}
      <small>Only for early access updates. Signups are sent via <a href="https://formsubmit.co/" target="_blank" rel="noopener noreferrer">FormSubmit</a>.</small>
    </>}
    </div>
  </section>
}
const faq=[
  ['How do I test my own AI application?', 'Run the same prompts through two versions of your application. Paste their responses and your reference answers into Neem, or import a CSV with prompt, reference, baseline and candidate columns. You can compare up to 100 cases at a time.'],
  ['Can I try Neem without an API key?', 'Yes. Open the demo to explore a sample evaluation, or start a new one with your own responses. The AI similarity check downloads a small model and runs in your browser.'],
  ['Can Neem detect hallucinations?', 'A low similarity score can help you find responses worth investigating. A high score can still hide an incorrect date, amount or negation. Verify important claims against a trusted source and record your decision in the report.'],
  ['Where are my evaluations stored?', 'Scoring runs in this browser. If you choose cloud features, saving uploads the run to your account and Gemini review sends the selected prompt, reference and candidate to Google. By default, new runs stay in memory until you reload or close the page. Choose Save on device to keep a run in this browser, or download the results as a CSV. You can remove saved runs from History.'],
  ['Can I compare responses in different languages?', 'The AI similarity model is intended for short English answers. For other languages, use exact match or check for a specific piece of text. Match the language of your references to the responses.']
]
const pad=n=>String(n).padStart(2,'0')
function Console({index,select}){
 const row=demo.rows[index], result=demo.results[index]
 return <aside className="trace" id="case-log" aria-label="Demo evaluation log">
  <div className="trace-head"><span>Demo / exact match</span><b>●</b></div>
  <div className="log">
   {demo.results.map((r,i)=><button key={i} onClick={()=>select(i)} aria-label={'Show case '+(i+1)+', '+r.change} aria-pressed={i===index}>
    <span>{pad(i+1)}</span><code>test<span>(</span>{pad(i+1)}<span>)</span></code>
    <b className={r.pass?r.basePass?'pass':'better':'miss'}>{r.pass?r.basePass?'pass':'fixed':r.basePass?'regress':'fail'}</b>
   </button>)}
  </div>
  <div className="trace-info" aria-live="polite">
   <div className="switcher"><span>Case_{pad(index+1)}</span>
   <button aria-label="Previous case" onClick={()=>select((index+24)%25)}><ChevronLeft/></button>
   <button aria-label="Next case" onClick={()=>select((index+1)%25)}><ChevronRight/></button></div>
   <a className="case-question" href={'#demo/cases/'+index}>{row.prompt} <ArrowUpRight size={15}/></a>
   <div className="answers">before <strong>{row.baseline}</strong>after <strong className={result.pass?'pass':'miss'}>{row.candidate}</strong></div>
   <code>expect <b>{row.reference}</b></code>
  </div>
 </aside>
}

function Report({index,select}){
 const result=demo.results[index],row=demo.rows[index]
 const [filter,filterBy]=useState('All')
 const categories=['All','Improved','Regressed','Stable pass','Stable fail']
 const active=filter===result.change?filter:'All'
 const cases=demo.results.map((r,i)=>i).filter(i=>active==='All'||demo.results[i].change===active)
 const step=delta=>select(cases[(cases.indexOf(index)+delta+cases.length)%cases.length])
 const sorted=key=>[...demo.results].sort((a,b)=>b[key]-a[key])
 const a=sorted('basePass'),b=sorted('pass')
 return <section id="report" className="block">
  <div className="cap">Support assistant demo <span>25 test cases</span></div>
  <h2>Five answers improved.<br/>One got worse.</h2>
  <div className="filters" role="group" aria-label="Filter demo results">{categories.map(category=>{
    const rows=demo.results.filter(r=>category==='All'||r.change===category)
    return <button key={category} aria-pressed={category===active} onClick={()=>{
      filterBy(category)
      if(category!=='All')select(demo.results.indexOf(rows[0]))
    }}>{category}<sup>{rows.length}</sup></button>
  })}</div>
  <div className="flow">
   <div>Before<b>76%</b></div>
   <svg viewBox="0 0 900 264" preserveAspectRatio="none" aria-label="Pass rates by case. Use the controls below to inspect each answer.">
    {demo.results.map((r,i)=>{
      const l=6+a.indexOf(r)*10+(r.basePass?0:12),t=6+b.indexOf(r)*10+(r.pass?0:12)
      const curve='M0 '+l+' C420 '+l+' 480 '+t+' 900 '+t
      return <g key={i}>
       <path className={index===i?'selected':''} onClick={()=>{if(!cases.includes(i))filterBy('All');select(i)}} d={curve}
        stroke={r.pass===r.basePass?'#89928b':r.pass?'#63ff96':'#ff6637'} strokeWidth={index===i?9:5} opacity={index===i?1:cases.includes(i)?.7:.12}>
         <title>{'Case '+(i+1)+' · '+r.change+' · '+demo.rows[i].prompt}</title>
       </path>
       {index===i&&<path d={curve} className="tracer" pathLength="100" stroke="white" strokeWidth="3" strokeLinecap="round"/>}
      </g>
    })}
   </svg>
   <div>After<b>92%</b></div>
  </div>
  <div className="strip">
   <div><button aria-label="Inspect previous answer" disabled={cases.length===1} onClick={()=>step(-1)}><ChevronLeft/></button>
    Case {pad(index+1)}<button aria-label="Inspect next answer" disabled={cases.length===1} onClick={()=>step(1)}><ChevronRight/></button></div>
   <div aria-live="polite"><small>{result.change} · Expected {row.reference}</small>{row.prompt}</div>
   <div key={index} className="answer-transition">{row.baseline} <ArrowRight/> {row.candidate}</div>
   <a href={'#demo/cases/'+index}>Inspect <ArrowUpRight/></a>
  </div>
  <div className="report-actions"><a className="launch" href="#demo"><Play size={16} fill="currentColor"/>Try the live demo</a>
   <a href="#new/demo">Edit all 25 cases <ArrowUpRight size={18}/></a></div>
 </section>
}

const steps=[
 ['Import','Paste answers or import a CSV. Give each question a reference answer, a baseline and a candidate.'],
 ['Score','Choose a scoring method. Neem checks both sets of answers against the same reference.'],
 ['Review','Inspect changes, record your judgment and download a CSV with the scores and your review.']
]
const methods=[
 ['AI similarity','Delivery takes two days.','It arrives in 48 hours.','Compare the meaning of short English answers. Check numbers yourself, even when the score is high.'],
 ['Exact match','14 days','30 days','Compare the whole answer, ignoring case and extra whitespace. Useful for prices, dates and labels.'],
 ['Contains text','Billing','Visit Billing to download it.','Check whether the response includes a required word or phrase.']
]
function Guide({paused}){
 const [method,set]=useState(1)
 const [,ref,answer,detail]=methods[method]
 return <>
  <section className="block procedure" id="workflow">
   <div className="cap">How it works <span>Local processing</span></div>
   <div className="manual"><div className="detail-art"><img src="/echo-640.webp" srcSet="/echo-640.webp 640w, /echo-982.webp 982w" sizes="(max-width: 700px) 72vw, 35vw" alt="" loading="lazy"/></div><div><h2>From prompt<br/>to proof.</h2>
   {steps.map(([title,body],i)=><div className="step" key={title}><code>0{i+1}</code><h3>{title}</h3><p>{body}</p></div>)}
   <a className="launch" href="#new/demo">Open sample in editor <ArrowUpRight/></a></div></div>
  </section>
  <section id="checks" className="block">
   <div className="cap">Scoring methods <a href="#guide">Read the guide ↗</a></div>
   <h2>What counts as a match?</h2>
   <div className="chooser"><div>{methods.map(([name],i)=><button key={name} aria-pressed={method===i} onClick={()=>set(i)}>{name}<ArrowRight/></button>)}</div>
    <div aria-live="polite" key={method}><small>Reference</small>{ref}<small>Response</small>{answer}<p>{detail}</p></div>
   </div>
  </section>
  <Playground paused={paused}/>
  <Samples/>
  <section id="pricing" className="block lime">
   <svg className="filament" viewBox="0 0 640 600" fill="none" stroke="currentColor" aria-hidden="true">
    {Array.from({length:55},(_,i)=><path key={i} transform={'rotate('+(i*1.25)+' 460 270)'} d="M860 -180C90 -160 -185 546 365 295S345 -78 370 280S750 798 865 705"/>)}
   </svg><div className="cap">Pricing</div><h2>Free in your browser.</h2>
   <p>Compare up to 100 cases per run. No API key or account required.</p><a className="launch" href="#new">Start evaluating <ArrowUpRight/></a></section>
  <section id="faq" className="block"><div className="cap">FAQ</div><h2>Common questions</h2>
   {faq.map(([q,a])=><details key={q}><summary>{q}<Plus/></summary><p>{a}</p></details>)}
  </section>
 </>
}

export default function Home(){
 const [paused,pause]=useState(false)
 const [index,select]=useState(16),[menu,toggle]=useState(false),[open,show]=useState(false)
 const close=()=>{toggle(false);show(false)}
 useEffect(()=>{
   const escape=e=>{if(e.key==='Escape')close()}
   window.addEventListener('keydown',escape)
   window.addEventListener('hashchange',close)
   return ()=>{window.removeEventListener('keydown',escape);window.removeEventListener('hashchange',close)}
 },[])
 return <div className={paused?'signal paused':'signal'}>
   <header>
    <a className="identity" href="#top" aria-label="Neem home"><Logo/>Neem</a>
    <nav className={menu?'expanded':''} onClick={close} aria-label="Main">
      <a href="#report">Demo</a><a href="#workflow">How it works</a><a href="#checks">Scoring</a><a href="#lab">Playground</a><a href="#pricing">Pricing</a><a href="#faq">FAQ</a><a href="#guide">Guide ↗</a>
    </nav>
    <button className="log-button" aria-label="Eval.log" aria-expanded={open} onClick={()=>{show(!open);toggle(false)}}>{open?<X/>:<Scan/>}<span>Eval.log</span></button>
    <a className="start" href="#new">Start evaluating <ArrowUpRight/></a>
    <button className="toggle" aria-label="Navigation menu" aria-expanded={menu} onClick={()=>{toggle(!menu);show(false)}}>{menu?<X/>:<Menu/>}</button>
   </header>
   {open&&<Console index={index} select={select}/>}
   <main onClick={close}><Specimen paused={paused} onPause={()=>pause(!paused)}/><Report index={index} select={select}/><Guide paused={paused}/><Waitlist/></main>
   <a className="closing" href="#top" aria-label="Back to top">Neem<ArrowUpRight strokeWidth={1.5}/></a>
   <footer><a href="#top"><Logo/>Neem ↑</a><a href="#samples">Sample files</a><a href="#history">Saved runs</a><a href="#guide">Guide</a><a href="#waitlist">Waitlist</a></footer>
 </div>
}
