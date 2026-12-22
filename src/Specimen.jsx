import React,{useRef,useState} from 'react'
import {ArrowDown,ArrowUpRight,ScanLine,Pause,Play} from 'lucide-react'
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

export function Specimen({paused,onPause}){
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
  <div className="exhibit">
   <svg className="trajectory" viewBox="0 0 1000 550" aria-hidden="true">
    {[0,1,2].map(i=><g key={i} transform={'rotate('+(-22+i*21)+' 500 275)'}>
      <ellipse cx="500" cy="275" rx="435" ry={90+i*14} pathLength="1"/>
      <ellipse className="beam" cx="500" cy="275" rx="435" ry={90+i*14} pathLength="1"/>
    </g>)}
   </svg>
   <h1 aria-label="Neem, AI response evaluation">
    <svg viewBox="0 0 1000 245" preserveAspectRatio="none" aria-hidden="true" fill="currentColor">
     <path d="M0 245V0H72L167 142V0H232V245H166L65 94V245Z"/>
     {[244,462].map(x=><path key={x} transform={'translate('+x+')'} d="M0 0H206V55H69V94H195V147H69V190H206V245H0Z"/>)}
     <path d="M680 245V0H784L840 152L896 0H1000V245H933V88L876 245H804L747 88V245Z"/>
    </svg>
   </h1>
   <div ref={stage} className={'specimen'+(scan?' scanning':'')} onPointerMove={inspect}>
     <img src="/echo-640.webp" srcSet="/echo-640.webp 640w, /echo-982.webp 982w" sizes="(max-width: 700px) 72vw, 35vw" alt="Echo, twin profiles in emerald glass with a neem sprig at the temple" width="982" height="1086" fetchPriority="high"/>
     <div className="sweep" aria-hidden="true"/>
     <div className="negative" aria-hidden="true"/>
     <canvas aria-hidden="true" width="1" height="1"/>
   </div>
  </div>
  <div className="telemetry" aria-hidden="true">
   <span>AI response testing</span>
   <span><i/> Browser mode</span>
  </div>
  <div className="legend-left">
   <p>Compare AI responses.<br/>Catch what changed.</p>
   <div className="hero-paths"><a href="#demo">Explore the demo <ArrowUpRight size={17}/></a><a href="#lab">Try a prompt <ArrowDown size={16}/></a></div>
  </div>
  <a className="descend" href="#report" aria-label="Scroll to evaluation results"><ArrowDown size={32} strokeWidth={1.4}/></a>
  <div className="legend-right">
   <div className="view-tools">
    <button className="motion" aria-label={paused?'Play motion':'Pause motion'} onClick={onPause}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>
    <button aria-pressed={scan} onClick={()=>set(!scan)}><ScanLine size={18}/>{scan?'Original view':'X-ray view'}</button>
   </div>
   <span>Fig. 01 / Echo</span>
  </div>
 </section>
}
