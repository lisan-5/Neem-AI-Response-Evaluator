import React,{useState} from 'react'
import {ArrowUpRight,ChevronLeft,ChevronRight} from 'lucide-react'

function priority(r){
  if(r.change==='Regressed')return 0
  if(!r.pass||r.numberWarning)return 1
  return 2
}

export function CaseExplorer({run}){
  const {results,rows,reviews,id}=run
  const [cursor,move]=useState(()=>results.reduce((best,r,i)=>priority(r)<priority(results[best])?i:best,0))
  const selected=results[cursor]
  const href='#'+id+'/cases/'
  function jump(e,i){
    const next={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:rows.length-1}[e.key]
    if(!Number.isInteger(next))return
    e.preventDefault()
    e.currentTarget.parentElement.children[(next+rows.length)%rows.length].focus()
  }
  return <section className="explorer" aria-label="Case explorer">
    <div className="row"><b>Case explorer</b><span>{results.filter((_,i)=>reviews[i]).length} / {rows.length} reviewed</span></div>
    <div className="ribbon" style={{'--count':Math.min(rows.length,25)}}>
      {results.map((result,i)=><a key={i} href={href+i} tabIndex={i===cursor?0:-1}
        aria-label={'Case '+(i+1)+', '+result.change+(result.numberWarning?', check numbers':'')}
        aria-current={cursor===i?'true':undefined} data-kind={result.change} style={{'--order':i%25}}
        onFocus={()=>move(i)} onPointerEnter={e=>{if(e.pointerType==='mouse')move(i)}} onKeyDown={e=>jump(e,i)}>
          {result.numberWarning?'!':reviews[i]?'✓':''}
      </a>)}
    </div>
    <div className="focus-case">
      <div>
        <button aria-label="Previous preview" onClick={()=>move((cursor+rows.length-1)%rows.length)}><ChevronLeft/></button>
        <code>{String(cursor+1).padStart(2,'0')}</code>
        <button aria-label="Next preview" onClick={()=>move((cursor+1)%rows.length)}><ChevronRight/></button>
      </div>
      <a aria-live="polite" href={href+cursor}>
        <span>{rows[cursor].prompt}</span>
        <strong>{selected.numberWarning?'Check numbers':selected.change} <ArrowUpRight/></strong>
      </a>
    </div>
    <a className="answer-glance" href={href+cursor}>
      {['baseline','candidate'].map((field,i)=><span key={field}>
        <small>{i?'Candidate':'Baseline'} <b data-pass={i?selected.pass:selected.basePass}>{(i?selected.pass:selected.basePass)?'Pass':'Fail'}</b></small>
        <strong>{rows[cursor][field]}</strong>
      </span>)}
    </a>
  </section>
}
