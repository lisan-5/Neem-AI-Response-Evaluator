import React,{useState} from 'react'
import {ArrowUpRight,Check,Download,RotateCcw,X} from 'lucide-react'
import {score,toCSV,resultsCSV,demo} from './evaluation'
import {download} from './ui'
import Orbit from './Orbit'

const examples=[
 {name:'Support',prompt:'How long does the free trial last?',reference:'14 days',baseline:'14 days',candidate:'30 days',method:'exact'},
 {name:'Routing',prompt:'Which team handles a duplicate charge?',reference:'Billing',baseline:'Returns',candidate:'Send this to Sales.',method:'contains'},
 {name:'Extraction',prompt:'Extract the order ID from “Order NM-704 ships Friday.”',reference:'NM-704',baseline:'NM-740',candidate:'NM-740',method:'exact'}
]
export function Playground({paused}){
 const [active,choose]=useState(0)
 const [drafts,write]=useState(()=>examples.map(e=>e.candidate))
 const example=examples[active],answer=drafts[active]
 const [,pass]=score({...example,candidate:answer},example.method)
 const change=value=>write(old=>old.map((s,i)=>i===active?value:s))
 return <section className="lab block" id="lab">
   <div className="cap">Live playground <span>Runs in your browser</span></div>
   <div className="experiment">
     <div>
       <h2>Can you fix<br/>the answer?</h2>
       <div className="scenarios">{examples.map((e,i)=><button key={e.name} aria-pressed={active===i} onClick={()=>choose(i)}>{e.name}</button>)}</div>
       <div key={active} className="trial">
        <p>{example.prompt}</p>
        <label htmlFor="trial-response">Edit the AI response</label>
        <div className="entry">
         <input id="trial-response" value={answer} autoComplete="off" name="response" spellCheck={false} maxLength={120} onChange={e=>change(e.target.value)}/>
         <button aria-label="Reset answer" onClick={()=>change(example.candidate)}><RotateCcw size={19}/></button>
        </div>
        <div className="rule">{example.method==='exact'?'Must match':'Must include'} <b>{example.reference}</b></div>
        <button className="repair" onClick={()=>change(active===1?'Send this to Billing.':example.reference)}>Try a passing answer <ArrowUpRight size={17}/></button>
       </div>
     </div>
     <div className="instrument">
       <Orbit shape={active} pass={!!pass} paused={paused}/>
       <div role="status" className={pass?'ok':'retry'}>{pass?<Check/>:<X/>}{pass?'Passed':'Failed'} · {example.method==='exact'?'Exact match':'Contains text'}</div>
     </div>
   </div>
 </section>
}

export function Samples(){
 return <section className="samples block" id="samples">
   <div className="cap">Sample files <span>CSV / 25 cases</span></div>
   <h2>Take a test run.</h2>
   <p>Download the fictional support cases from the demo. Replace the answers with yours, then import the file into a new evaluation.</p>
   <div className="files">
    <button onClick={()=>download('neem-support.csv',toCSV(demo.rows))}>Input template <Download/></button>
    <button onClick={()=>download('neem-results.csv',resultsCSV(demo))}>Scored report <Download/></button>
    <a href="#new">Open editor <ArrowUpRight/></a>
   </div>
 </section>
}
