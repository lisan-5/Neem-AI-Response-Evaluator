import React,{useRef,useState} from 'react'
import {ArrowRight,ArrowUpRight,ChevronLeft,ChevronRight,ScanLine,Pause,Play} from 'lucide-react'
import {demo} from './evaluation'
import {useDust} from './useDust'

export {Mark as Logo} from './ui'

const Currents=React.memo(function Currents(){
 return <svg className="currents" viewBox="0 0 1200 750" preserveAspectRatio="none" fill="none" aria-hidden="true">
   {[0,1].map(side=><g key={side} transform={side?'translate(1200 750) rotate(180)':undefined}>
    {Array.from({length:32},(_,i)=>
     <path key={i} d={'M-120 '+(140+i*6)+' C280 '+(90-i*7)+' 215 '+(870-i*15)+' 650 412 S800 250 1350 '+(125+i*8)}/>
    )}
   </g>)}
 </svg>
})

function ExampleLine(){
 const [position,move]=useState(0)
 const examples=[16,0,4,2,6]
 const index=examples[position]
 const row=demo.rows[index],result=demo.results[index]
 return <div className="sample-line">
   <div className="sample-control">
     <button aria-label="Previous example" onClick={()=>move((position+examples.length-1)%examples.length)}><ChevronLeft size={18}/></button>
     <span>Demo {String(position+1).padStart(2,'0')} / {String(examples.length).padStart(2,'0')}</span>
     <button aria-label="Next example" onClick={()=>move((position+1)%examples.length)}><ChevronRight size={18}/></button>
   </div>
   <a href={'#demo/cases/'+index} aria-live="polite">
     <span>{row.prompt}</span>
     <span className="example-pair"><span>{row.baseline}</span><ArrowRight size={19}/><strong>{row.candidate}</strong></span>
     <span className={result.pass?'gain':'risk'}>{result.change}<ArrowUpRight size={17}/></span>
   </a>
 </div>
}

export function Specimen({paused,onPause,watch}){
 const [scan,set]=useState(false)
 const stage=useRef(null)
 useDust(stage,scan,paused)
 function inspect(e){
   if(scan||paused||e.pointerType!=='mouse')return
   stage.current.style.setProperty('--x',e.nativeEvent.offsetX+'px')
   stage.current.style.setProperty('--y',e.nativeEvent.offsetY+'px')
 }
 return <section id="top" className={'intro'+(scan?' spectral':'')}>
  <Currents/>
   <button className="film-trigger" type="button" aria-haspopup="dialog" onClick={watch}>
     <i><img src="/neem-preview.webp" alt="" width="256" height="144"/><Play size={14} fill="currentColor"/></i>
     <span>Watch film<small>00:48</small></span>
   </button>
  <div className="exhibit">
   <svg className="trajectory" viewBox="0 0 1000 550" aria-hidden="true">
    {[0,1,2].map(i=><g key={i} transform={'rotate('+(-22+i*21)+' 500 275)'}>
      <ellipse cx="500" cy="275" rx="435" ry={90+i*14} pathLength="1"/>
      <ellipse className="beam" cx="500" cy="275" rx="435" ry={90+i*14} pathLength="1"/>
    </g>)}
   </svg>
   <svg className="dial" viewBox="-250 -250 500 500" aria-hidden="true">
     <circle r="234" strokeDasharray="0.8 5.326" strokeWidth="7"/>
     <circle r="234" strokeDasharray="1 121.52" strokeWidth="19"/>
     <circle r="212" strokeWidth=".45"/>
   </svg>
   <h1 aria-label="Neem, AI response evaluation">
    <svg viewBox="0 0 1000 245" preserveAspectRatio="none" aria-hidden="true" fill="currentColor">
     <path d="M0 245V0H72L167 142V0H232V245H166L65 94V245Z"/>
     {[244,462].map(x=><path key={x} transform={'translate('+x+')'} d="M0 0H206V55H69V94H195V147H69V190H206V245H0Z"/>)}
     <path d="M680 245V0H784L840 152L896 0H1000V245H933V88L876 245H804L747 88V245Z"/>
    </svg>
   </h1>
   <div ref={stage} className={'specimen'+(scan?' scanning':'')} onPointerMove={inspect}>
     <img src="/echo-640.webp" srcSet="/echo-640.webp 640w, /echo-982.webp 982w" sizes="(max-width: 700px) 70vw, 40vw" alt="Echo, twin profiles in emerald glass with a neem sprig at the temple" width="982" height="1086" fetchPriority="high"/>
     <div className="sweep" aria-hidden="true"/>
     <div className="negative" aria-hidden="true"/>
     <canvas aria-hidden="true" width="1" height="1"/>
   </div>
   <div className="legend-right">
   <div className="view-tools">
    <button className="motion" aria-label={paused?'Play motion':'Pause motion'} onClick={onPause}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>
    <button aria-pressed={scan} onClick={()=>set(!scan)}><ScanLine size={18}/>{scan?'Original view':'X-ray view'}</button>
   </div>
   </div>
  </div>
  <div className="intro-copy">
   <p>Run two prompts on the same questions. See which answers improved and where the facts changed.</p>
   <div className="intro-actions">
     <a href="#compare">Compare prompts <ArrowUpRight size={20}/></a>
     <a href="#new">Import answers <ArrowRight size={18}/></a>
   </div>
  </div>
  <ExampleLine/>
 </section>
}
