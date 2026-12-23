import {SecondOpinion,CloudSave} from './Cloud'
import React, {useState} from 'react'
import { LayoutGrid, Plus, ListChecks, History, BookOpen, Download, ArrowUpRight, ChevronRight, ChevronLeft, Save, SquarePen, CircleCheck, FlaskConical, PanelLeft, Search, ChevronDown, GitCompareArrows, CircleAlert, Expand, X } from 'lucide-react'
import { methods, resultsCSV } from './evaluation'
import { Brand, download } from './ui'
import { CaseExplorer } from './CaseExplorer'
import { compareText } from './compareText'

export function Shell({children,run,view,preview=false}){
  const [hidden,setHidden]=useState(false)
  const root='#'+(run?.id||'demo')
  return <div className={'board '+(hidden?'collapsed':'')}>
    <aside>
      <Brand/>
      <small>Workspace</small>
      {run&&<><a href={root} className={view==='overview'?'active':''}><LayoutGrid/>Overview</a>
      <a href={root+'/cases'} className={view==='cases'?'active':''}><ListChecks/>Test cases</a></>}
      <a href="#compare" className={view==='compare'?'active':''}><GitCompareArrows/>Compare prompts</a>
      <a href="#history" className={view==='history'?'active':''}><History/>My workspace</a>
      <small>Tools</small>
      <a href="#new" className={view==='new'?'active':''}><FlaskConical/>New evaluation</a>
      <a href="#guide" className={view==='guide'?'active':''}><BookOpen/>Guide</a>
      <a className="echo-link" href="#lab"><img src="/echo-640.webp" alt=""/>Playground <ArrowUpRight/></a>
      <div className="aside-foot"><div>Personal workspace<small>Free plan</small></div></div>
    </aside>
    <div className="body">
      <header>
        <button className="sidebar-toggle" onClick={()=>setHidden(!hidden)} aria-label="Toggle sidebar"><PanelLeft/></button>
        <Brand/>
        <span className="crumb">{run?run.name:'Workspace'}</span><ChevronRight/><strong>{{overview:'Overview', cases:'Test cases',new:'New evaluation',guide:'Guide',history:'My workspace',compare:'Compare prompts'}[view]}</strong>
        {run?.id==='demo'&&<span className="demo-tag">Demo</span>}
        {preview?<a href="#demo" className="end" aria-label="Expand demo"><Expand/></a>:<a href="#top" className="end" aria-label="Return home"><X/></a>}
      </header>
      <nav className="app-nav">{run&&<><a href={root}>Overview</a><a href={root+'/cases'}>Test cases</a></>}<a href="#compare">Compare</a><a href="#history">History</a><a href="#new">New</a><a href="#guide">Guide</a></nav>
      <div className="work">{children}</div>
    </div>
  </div>
}
const percent=(a,b)=>Number((100*a/b).toFixed(1))+'%'
function Chart({results}){
  const [size,setSize]=useState(10)
  const n=results.length
  function series(key){
    return results.map((_,i)=>{
      const segment=results.slice(Math.max(0,i-size+1),i+1)
      const count=segment.filter(r=>r[key]).length
      return {x:n===1?300:600*i/(n-1),y:150*(1-count/segment.length),title:percent(count,segment.length)}
    })
  }
  const candidate=series('pass'), baseline=series('basePass')
  const points=s=>s.map(p=>p.x+','+p.y).join(' ')
  const ticks=[...new Set(Array.from({length:Math.min(7,n)},(_,i)=>1+Math.round((n-1)*i/Math.min(6,n-1||1))))]
  return <div className="chart card">
    <div className="row"><b>Rolling pass rate</b>
      <label className="selector"><select aria-label="Rolling window" value={size} onChange={e=>setSize(+e.target.value)}>
        {[5,10,20].map(x=><option key={x} value={x}>Last {x} cases</option>)}
      </select><ChevronDown/></label>
    </div>
    <div className="legend"><span>Candidate</span><span>Baseline</span></div>
    <div className="graph">
      {[100,75,50,25,0].map(x=><div key={x} style={{top:(100-x)+'%'}}><span>{x}%</span></div>)}
      <svg viewBox="0 0 600 150" preserveAspectRatio="none" aria-label="Rolling pass rates in test case order">
        <defs><linearGradient x1="0" x2="0" y1="0" y2="1" id="fill"><stop stopColor="#439963" stopOpacity=".22"/><stop offset="1" stopColor="#7fba64" stopOpacity=".01"/></linearGradient></defs>
        {n>1&&<polygon points={'0,150 '+points(candidate)+' 600,150'} fill="url(#fill)"/>}
        {[baseline,candidate].map((s,j)=><g key={j} stroke={j?'var(--c0)':'#be8b48'} strokeWidth="2">
          <polyline points={points(s)} fill="none" strokeDasharray={j?'':'5 4'} vectorEffect="non-scaling-stroke"/>
          {s.map(({x,y,title},i)=><circle key={i} cx={x} cy={y} r={n>50?1.5:3} fill="white" vectorEffect="non-scaling-stroke"><title>{(j?'Candidate':'Baseline')+' · Case '+(i+1)+' · '+title}</title></circle>)}
        </g>)}
      </svg>
      {ticks.map(i=><small key={i} style={{left:(n===1?50:100*(i-1)/(n-1))+'%'}}>{i}</small>)}
    </div>
  </div>
}
const changes=['Stable pass','Improved','Regressed','Stable fail']
const filterNames=['All','Passed','Failed','Number warning',...changes]
function Metrics({run}){
  const {results,id}=run
  const n=results.length, passed=results.filter(r=>r.pass).length, before=results.filter(r=>r.basePass).length
  const values=changes.map(k=>results.filter(r=>r.change===k).length)
  const root='#'+id+'/cases'
  let offset=0
  const segments=values.map((v,i)=>{
    const start=offset
    offset+=100*v/n
    return 'var(--c'+i+') '+start+'% '+offset+'%'
  })
  return <>
    <div className="run-summary">
      <section className="verdict">
        <a className="rate" href={root+'/Passed'}>
          <span>Candidate pass rate <ArrowUpRight/></span>
          <strong>{percent(passed,n)}</strong>
          <small>{passed>before?'+':''}{Number(((passed-before)*100/n).toFixed(1))} pp</small>
        </a>
        {[[before,'Baseline'],[passed,'Candidate']].map(([count,label])=><div className="score-bar" key={label}>
          <span>{label}</span><i><i style={{width:percent(count,n)}}/></i><b>{count}/{n}</b>
        </div>)}
        <div className="counts">
          {[[n,'Test cases','All'],[values[1],'Improvements','Improved'],[values[2],'Regressions','Regressed']].map(([value,label,filter])=>
            <a key={filter} href={root+'/'+filter}><strong>{value}</strong><span>{label}</span></a>)}
        </div>
      </section>
      <CaseExplorer run={run} key={id}/>
    </div>
    <div className="graphs">
      <Chart results={results}/>
      <div className="card distribution">
        <b>Case outcomes</b>
        <div>
          <div className="donut" style={{background:'conic-gradient('+segments+')'}}><div><strong>{n}</strong>Cases</div></div>
          <div>{changes.map((name,i)=><a key={name} href={root+'/'+encodeURIComponent(name)}><i style={{background:'var(--c'+i+')'}}/>{name}<b>{values[i]}</b></a>)}</div>
        </div>
      </div>
    </div>
  </>
}
function Cases({run,all,filter}){
  const [search,setSearch]=useState('')
  const cases=run.rows.map((row,i)=>({...row,i,...run.results[i]}))
  const matches=r=>filter==='All'||filter===r.change||(filter==='Passed'&&r.pass)||(filter==='Failed'&&!r.pass)||(filter==='Number warning'&&r.numberWarning)
  const items=all
    ? cases.filter(r=>matches(r) && [r.prompt,r.reference,r.baseline,r.candidate].join(' ').toLowerCase().includes(search.toLowerCase()))
    : cases.filter(r=>r.numberWarning||!r.pass).sort((a,b)=>Number(b.basePass)-Number(a.basePass)).slice(0,3)
  const url='#'+run.id+'/cases'
  return <section className="card case-list">
    {all?<div className="tools"><label><Search/><input type="search" aria-label="Search cases" placeholder="Search cases" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <select aria-label="Outcome" value={filter} onChange={e=>location.hash=url+'/'+encodeURIComponent(e.target.value)}>{filterNames.map(x=><option key={x}>{x}</option>)}</select></div>
      :<div className="row"><b>Needs attention</b><a href={url}>All test cases <ChevronRight/></a></div>}
    {items.length?<><div className="case-row headings"><span>Prompt</span><span>Baseline</span><span>Candidate</span><span>Outcome</span></div>
    {items.map(r=><a className="case-row" key={r.i} href={url+'/'+r.i}>
      <span>{run.reviews?.[r.i]&&<CircleCheck/>}{r.prompt}</span>
      <span>{r.basePass?'Pass':'Fail'}</span><span>{r.pass?'Pass':'Fail'}</span>
      <span><em className={'status s'+changes.indexOf(r.change)}>{r.change}</em>{r.numberWarning&&<small className="warn">Check numbers</small>}</span><ChevronRight/>
    </a>)}</>:<p>{all?'No cases match these filters.':'Every candidate answer passed the selected check.'}</p>}
  </section>
}
function Detail({run,index,onReview}){
  const row=run.rows[index], result=run.results[index]
  const url='#'+run.id+'/cases'
  const [highlight,toggle]=useState(true)
  const diff=React.useMemo(()=>compareText(row.baseline,row.candidate),[row])
  const pending=run.results.map((r,i)=>({r,i})).filter(({i,r})=>i!==index&&!run.reviews[i]&&(!r.pass||r.numberWarning))
  const next=pending.find(({i})=>i>index)??pending[0]
  return <>
    <div className="row">
      <a href={url}><ChevronLeft/> All cases</a>
      <div className="tools">
        {index>0&&<a href={url+'/'+(index-1)} aria-label="Previous case"><ChevronLeft/></a>}
        {index+1<run.rows.length&&<a href={url+'/'+(index+1)} aria-label="Next case"><ChevronRight/></a>}
      </div>
    </div>
    <div className="details">
      <small>Case {index+1} of {run.rows.length} · {methods[run.method]}</small>
      <h1>{row.prompt}</h1><em className={'status s'+changes.indexOf(result.change)}>{result.change}</em>
      {result.numberWarning&&<div className="warn notice"><CircleAlert/>The numbers in the candidate differ from the reference. Check the values and units before trusting this result.</div>}
      <div className="card"><b>Reference answer</b><p>{row.reference}</p></div>
      <label className="diff-toggle"><input type="checkbox" checked={highlight} onChange={e=>toggle(e.target.checked)}/>Highlight differences between responses</label>
      <div className="pair">
        {['baseline','candidate'].map((key,i)=>{
          const pass=i?result.pass:result.basePass
          return <div className="card" key={key}><div className="row"><b>{i?'Candidate':'Baseline'}</b><em className={'status '+(pass?'s0':'s2')}>{pass?'Pass':'Fail'}</em></div>
            <p className={'response '+key}>{highlight?diff[i].map(({text,changed},n)=>changed?<mark key={n}>{text}</mark>:text):row[key]}</p>
            {run.method==='semantic'&&<small>Cosine similarity {(i?result.after:result.before).toFixed(4)} · Threshold {(run.threshold/100).toFixed(2)}</small>}
          </div>
        })}
      </div>
      {run.method==='gemini'?<section className="finding">
        <b>{row.finding.issue}</b><p>{row.finding.reason}</p>
        <b>Prompt recommendation</b><p>{row.finding.suggestion}</p>
        <a className="text-link" href={'#compare/'+run.id}>Revise prompts</a>
      </section>:<SecondOpinion key={run.id+index} row={row}/>}
      <div className="card">
        <b>Do you agree with the candidate score?</b>
        <p>Record your judgment separately from the automatic result. It will appear in the CSV export.</p>
        <div className="tools">
          {['Agree','Disagree','Unsure'].map(v=><button key={v} className="lite" aria-pressed={run.reviews[index]===v} onClick={()=>onReview(index,v)}>{v}</button>)}
          {next&&<a className="dark next-review" href={url+'/'+next.i}>Next flagged case <ChevronRight/></a>}
        </div>
      </div>
    </div>
  </>
}
function Findings({run}){
  const delta=run.results.reduce((n,r)=>n+r.pass-r.basePass,0)
  const first=run.results.findIndex(r=>!r.pass)
  return <section className="finding">
    <small>{run.setup.project} / {run.setup.model}</small>
    <h2>{delta===0?'Both prompts passed the same number of cases':(delta>0?'Candidate':'Baseline')+' passed '+Math.abs(delta)+' more '+(Math.abs(delta)===1?'case':'cases')}</h2>
    <p>Gemini checked the answers against your references. Inspect its reasoning before deciding.</p>
    {run.rows.map(({finding},i)=>first>=0&&finding.candidatePass?null:<a key={i} href={'#'+run.id+'/cases/'+i}><b>Case {i+1} / {finding.issue}</b> {finding.reason} <strong>{finding.suggestion}</strong></a>)}
    <details><summary>View both prompts</summary><p>Baseline · {run.setup.a}</p><p>Candidate · {run.setup.b}</p></details>
    <a className="text-link" href={'#compare/'+run.id}>Edit prompts and rerun</a>
  </section>
}
export function Dashboard({run,preview,segments=[],onSave,onReview,saved,message}){
  const {id,method,rows,name}=run
  const all=segments[1]==='cases'
  const view=all?'cases':'overview'
  const index=Number(segments[2])
  const filter=filterNames.find(k=>encodeURIComponent(k)===segments[2])||'All'
  const warnings=run.results.filter(r=>r.numberWarning).length
  return <Shell run={run} view={view} preview={preview}>
    {Number.isInteger(index)&&rows[index]?<Detail run={run} index={index} onReview={onReview}/>:<>
      <div className="row dashboard-title"><div>
        <h1>{all?'Test cases':'Evaluation overview'}</h1>
        <small>{name} · {methods[method]}{method==='semantic'?' ≥ '+(run.threshold/100).toFixed(2):''}</small></div>
        <div className="tools">
          {!preview&&id!=='demo'&&<button className="lite" onClick={onSave}><Save/>{saved?'Saved':'Save on device'}</button>}
          {!preview&&id!=='demo'&&<CloudSave key={id} run={run}/>}
          <button className="lite" aria-label="Export CSV" title="Export CSV" onClick={()=>download('neem-report.csv',resultsCSV(run))}><Download/><span>Export</span></button>
          <a className="dark" href="#new"><Plus/>New evaluation</a>
        </div>
      </div>
      {run.uploadFailed&&<p role="alert">Cloud save failed. Save on device or retry Save to cloud before leaving.</p>}
      {message&&<p role="status">{message}</p>}
      {!all&&method==='gemini'&&<Findings run={run}/>}
      {!all&&<Metrics run={run}/>}
      {!all&&warnings>0&&<a className="warn notice" href={'#'+id+'/cases/Number%20warning'}><CircleAlert/>Check the numbers in {warnings} candidate {warnings===1?'response':'responses'} <ChevronRight/></a>}
      <Cases run={run} all={all} filter={filter}/>
      {!preview&&<div className="tools after">
        <a className="lite" href={(method==='gemini'?'#compare/':'#new/')+id}><SquarePen/>Edit & rerun</a>
        <a className="lite" href={all?'#'+id:'#'+id+'/cases'}><GitCompareArrows/>{all?'Overview':'All test cases'}</a>
      </div>}
      {method==='semantic'&&<p className="notice"><CircleAlert/>Similarity measures closeness in meaning. Verify facts and numbers independently.</p>}
    </>}
  </Shell>
}
