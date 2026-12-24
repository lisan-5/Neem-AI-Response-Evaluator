import React,{useEffect,useState,useRef} from 'react'
import {ArrowUpRight,ArrowDown,ArrowRight,ChevronLeft,ChevronRight,Plus,X,Scan,Play,Menu} from 'lucide-react'
import {Film,FilmPoster} from './Film'
import {Specimen,Logo} from './Specimen'
import {demo} from './evaluation'
import {Playground,Samples} from './Playground'
import './signal.css'
import './motion.css'
import './landing.css'

import {Pricing} from './Pricing'

const faq=[
  ['What can I do without an account?', 'Run as many local evaluations as you like, compare up to 100 cases per run, review individual answers and download CSV reports. Create a free account for cloud snapshots and Gemini reviews.'],
  ['How does a Gemini review work?', 'Open a case and select Review with Gemini. Google receives the prompt, reference and candidate. The verdict explains whether the answer matches your reference and leaves your original score untouched. Avoid sending sensitive data.'],
  ['When do free reviews reset?', 'Each account can request up to five Gemini attempts per day, shared between prompt comparisons and reviews. Neem currently has a shared limit of 100 daily requests. Both reset at midnight UTC. Failed attempts can count toward the limit. Local scoring has no daily limit.'],
  ['Will I be charged for requesting early access?', 'No. Pro and Team are planned subscriptions. The prices are estimates in US dollars. Requesting access only adds you to the list for that plan. We will email you before you decide whether to subscribe.'],
  ['How do I test my own AI application?', 'Choose Compare prompts to generate both answers with Gemini. To evaluate your own application, run the same questions through both versions. Paste their responses and your reference answers into Neem, or import a CSV with prompt, reference, baseline and candidate columns. You can compare up to 100 cases at a time.'],
  ['Can I try Neem without an API key?', 'Yes. Open the demo to explore a sample evaluation, or start a new one with your own responses. The AI similarity check downloads a small model and runs in your browser.'],
  ['Can Neem detect hallucinations?', 'A low similarity score can help you find responses worth investigating. A high score can still hide an incorrect date, amount or negation. Verify important claims against a trusted source and record your decision in the report.'],
  ['Where are my evaluations stored?', 'Manual scoring runs in this browser. Prompt comparisons send instructions, questions, answers and references to Google and save results in your account. For manual runs, saving uploads the run to your account and Gemini review sends the selected prompt, reference and candidate to Google. By default, new runs stay in memory until you reload or close the page. Choose Save on device to keep a run in this browser, or download the results as a CSV. You can remove saved runs from History.'],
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
 ['Compare','Write two prompts and add questions with trusted answers. You can also import responses from a CSV.'],
 ['Score','Choose a scoring method. Neem checks both sets of answers against the same reference.'],
 ['Review','Open a regression to see exactly what changed. Ask Gemini for a second opinion or record your own judgment. Export your decisions as CSV.']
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
   <div className="cap">How it works <span>From prompts to review</span></div>
   <div className="manual"><div className="detail-art"><img src="/echo-640.webp" srcSet="/echo-640.webp 640w, /echo-982.webp 982w" sizes="(max-width: 700px) 72vw, 35vw" alt="" loading="lazy"/></div><div><h2>One question.<br/>Two answers.</h2>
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
  <Pricing/>
  <section id="faq" className="block"><div className="cap">FAQ</div><h2>Common questions</h2>
   {faq.map(([q,a])=><details key={q}><summary>{q}<Plus/></summary><p>{a}</p></details>)}
  </section>
 </>
}

export default function Home(){
 const [paused,pause]=useState(false)
 const [watching,setWatching]=useState(false)
 const player=useRef(null)
 function watch(){
   const dialog=player.current
   dialog.showModal()
   setWatching(true)
   const video=dialog.querySelector('video')
   video.src='/neem-film.mp4'
   video.play().catch(()=>{})
 }
 const [index,select]=useState(16),[menu,toggle]=useState(false),[open,show]=useState(false)
 const close=()=>{toggle(false);show(false)}
 useEffect(()=>{
   const escape=e=>{if(e.key==='Escape')close()}
   window.addEventListener('keydown',escape)
   window.addEventListener('hashchange',close)
   return ()=>{window.removeEventListener('keydown',escape);window.removeEventListener('hashchange',close)}
 },[])
 return <div className={paused||watching?'signal paused':'signal'}>
   <header>
    <a className="identity" href="#top" aria-label="Neem home"><Logo/>Neem</a>
    <nav className={menu?'expanded':''} onClick={close} aria-label="Main">
      <a href="#report">Demo</a><a href="#workflow">How it works</a><a href="#checks">Scoring</a><a href="#lab">Playground</a><a href="#pricing">Pricing</a><a href="#faq">FAQ</a><a href="#history">Workspace ↗</a>
    </nav>
    <button className="log-button" aria-label="Eval.log" aria-expanded={open} onClick={()=>{show(!open);toggle(false)}}>{open?<X/>:<Scan/>}<span>Eval.log</span></button>
    <a className="login" href="/login">Log in</a>
    <a className="start" href="/signup">Create account <ArrowUpRight/></a>
    <button className="toggle" aria-label="Navigation menu" aria-expanded={menu} onClick={()=>{toggle(!menu);show(false)}}>{menu?<X/>:<Menu/>}</button>
   </header>
   {open&&<Console index={index} select={select}/>}
   <main onClick={close}><Specimen watch={watch} paused={paused||watching} onPause={()=>pause(!paused)}/>
    <FilmPoster watch={watch}/><Report index={index} select={select}/><Guide paused={paused}/></main>
   <a className="closing" href="#top" aria-label="Back to top">Neem<ArrowUpRight strokeWidth={1.5}/></a>
   <Film player={player} onClose={()=>setWatching(false)}/>
   <footer><a href="#top"><Logo/>Neem ↑</a><a href="#samples">Sample files</a><a href="#history">My workspace</a><a href="#guide">Guide</a><a href="#pricing">Pricing</a><a href="#faq">FAQ</a><a href="/login">Log in</a><a href="/signup">Create account</a>
     <div className="creator" id="contact">
       <span>Built by Lisanegebriel Abay <a href="https://github.com/lisan-5">@lisan-5 on GitHub</a></span>
       <span>Questions, feedback, or just want to talk? Reach me on <a href="https://www.linkedin.com/in/lisanegebriel-abay/">LinkedIn</a> or <a href="https://t.me/ligator">Telegram</a>.</span>
     </div>
   </footer>
 </div>
}
