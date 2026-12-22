import React, {useState, useRef, useEffect, useLayoutEffect} from 'react'
import { createRoot } from 'react-dom/client'
import { Plus, Upload, X, ArrowRight, Trash2, Download, Play, ChevronRight } from 'lucide-react'
import '@fontsource-variable/inter/index.css'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import '@fontsource/newsreader/latin-400.css'
import '@fontsource/newsreader/latin-400-italic.css'
import './styles.css'
import './workspace.css'
import { demo, methods, validate, fromCSV, defaults, evaluate, blank, fields, toCSV } from './evaluation'
import Home from './Home'
import { Dashboard, Shell } from './Dashboard'
import { download } from './ui'

const sample=[
  {prompt:'How can I get a copy of my receipt?',reference:'Download your receipt from the billing page.',baseline:'Go to your billing page to download the receipt.',candidate:'Please call the local store for help.'},
  {prompt:'Can I pause my membership?',reference:'You can pause your membership from settings.',baseline:'Log out and clear the cache.',candidate:'Your settings let you pause your membership.'},
  {prompt:'How long will it take?',reference:'The order takes 5 days to arrive.',baseline:'The order takes 5 days to arrive.',candidate:'The order takes 7 days to arrive.'}
]
function Editor({source,finish,memory}){
  const [draft,update]=useState(()=>memory.current.get(location.hash)??(source?{name:source.name,rows:source.rows,method:source.method,threshold:source.threshold}:defaults()))
  useEffect(()=>{memory.current.set(location.hash,draft)},[draft,memory])
  const [error,setError]=useState(''), [progress,show]=useState(null)
  const [index,select]=useState(0)
  const worker=useRef(null),file=useRef(null)
  const {rows,method,threshold}=draft
  const incomplete=rows.findIndex(row=>fields.some(key=>!row[key].trim()))
  const ready=rows.filter(row=>fields.every(key=>row[key].trim())).length
  const patch=obj=>{update(prev=>({...prev,...obj}));setError('')}
  const load=(rows,info)=>{select(0);patch({rows,...info})}
  useEffect(()=>()=>worker.current?.terminate(),[])
  function stop(){worker.current?.terminate();worker.current=null;show(null)}
  async function upload(e){
    const csv=e.target.files[0]
    e.target.value=''
    if(!csv)return
    try{
      if(csv.size>2000000) throw Error('Choose a CSV smaller than 2 MB.')
      load(fromCSV(await csv.text()),{name:csv.name.replace(/\.csv$/i,'').slice(0,60)})
    }catch(err){setError(err.message)}
  }
  function run(e){
    e.preventDefault()
    try{
      if(incomplete!==-1)select(incomplete)
      validate(rows)
      if(method!=='semantic') return finish(evaluate(draft))
      setError('');show(0)
      const w=worker.current=new Worker(new URL('./similarity.worker.js',import.meta.url),{type:'module'})
      w.onerror=()=>{stop();setError('Could not load the local model. Try reloading this page.')}
      w.onmessage=({data})=>{
        if(data.error){stop();setError(data.error)}
        else if(data.scores){
          stop()
          try{finish(evaluate(draft,data.scores))}catch(e){setError(e.message)}
        }else show(data.done)
      }
      w.postMessage(rows)
    }catch(e){stop();setError(e.message)}
  }
  const labels=['Prompt','Reference answer','Baseline response','Candidate response']
  return <Shell view="new">
    <form className="editor" onSubmit={run}>
      <h1>New evaluation</h1>
      <p>Compare two versions against the same reference answers. Your data stays in this browser.</p>
      <fieldset disabled={progress!==null}>
        <div className="tools">
          <button type="button" className="lite" onClick={()=>file.current.click()}><Upload/>Import CSV</button>
          <input type="file" hidden accept=".csv,text/csv" ref={file} onChange={upload}/>
          <button type="button" className="lite" onClick={()=>download('neem-template.csv',toCSV(sample))}><Download/>CSV template</button>
          <button type="button" className="text-link" onClick={()=>load(sample,{name:'Support sample',method:'semantic',threshold:80})}>Load example <ArrowRight/></button>
        </div>
        <small>Importing or loading an example replaces the current cases.</small>
        <div className="readiness">
          <span>{ready} of {rows.length} cases ready</span>
          <progress aria-label="Completed cases" value={ready} max={rows.length}/>
          {incomplete!==-1&&incomplete!==index&&<button type="button" onClick={()=>select(incomplete)}>Go to case {incomplete+1} <ArrowRight size={15}/></button>}
        </div>
        <div className="settings">
          <label>Run name<input maxLength="60" value={draft.name} onChange={e=>patch({name:e.target.value})}/></label>
          <label>Scoring method<select value={method} onChange={e=>patch({method:e.target.value})}>{Object.entries(methods).map(([key,name])=><option key={key} value={key}>{name}</option>)}</select></label>
          {method==='semantic'&&<label>Threshold · {(threshold/100).toFixed(2)}<input type="range" min="1" max="100" value={threshold} onChange={e=>patch({threshold:+e.target.value})}/></label>}
        </div>
        <p className="explain">{method==='semantic'?'MiniLM compares short English answers locally. Similarity can miss wrong numbers or negations. The first run loads about 35 MB of model and runtime files.':method==='exact'?'Both responses must match the full reference to pass. Case and extra spaces are ignored.':'A response passes if it includes the reference text. Case and extra spaces are ignored.'} <a href="#guide" target="_blank" rel="noopener">Scoring guide ↗</a></p>
        <div className="card">
          <div className="row tools">
            <select aria-label="Selected case" value={index} onChange={e=>select(+e.target.value)}>{rows.map((r,i)=><option key={i} value={i}>Case {i+1} of {rows.length}</option>)}</select>
            {rows.length>1&&<button type="button" aria-label="Remove case" onClick={()=>{patch({rows:rows.filter((_,i)=>index!==i)});select(Math.max(0,index-1))}}><Trash2/></button>}
            <button type="button" className="lite" disabled={rows.length>=100} onClick={()=>{patch({rows:[...rows,blank()]});select(rows.length)}}><Plus/>Add case</button>
          </div>
          <div className="pair">
            {fields.map((key,i)=><label key={key}>{labels[i]}
              <textarea aria-label={labels[i]} maxLength="4000" rows="3" placeholder={sample[0][key]} value={rows[index][key]} onChange={e=>patch({rows:rows.map((r,j)=>index===j?{...r,[key]:e.target.value}:r)})}/>
            </label>)}
          </div>
        </div>
      </fieldset>
      {error&&<p className="error" role="alert">{incomplete!==-1?'Case '+(incomplete+1)+' \u00b7 ':''}{error}</p>}
      <div className="tools after">
        {progress!==null?<><span role="status">{progress?'Scoring '+progress+' of '+rows.length:'Loading the local AI model…'}</span><button className="lite" type="button" onClick={stop}><X/>Cancel</button></>:<button type="submit" className="dark"><Play/>Run evaluation</button>}
      </div>
    </form>
  </Shell>
}

function Guide(){
  return <Shell view="guide"><article className="guide">
    <h1>Evaluation guide</h1>
    <p>Start with questions you can answer reliably. Keep the prompts fixed and change one thing, such as a system instruction or a model version.</p>
    <h2>1. Collect the responses</h2>
    <p>Add up to 100 cases manually or upload a UTF-8 CSV. Each row needs four nonempty fields of up to 4,000 characters each.</p>
    <ul><li><b>prompt</b> — The question both versions received.</li><li><b>reference</b> — The trusted answer or required phrase.</li><li><b>baseline</b> — The earlier response.</li><li><b>candidate</b> — The new response.</li></ul>
    <button className="lite" onClick={()=>download('neem-template.csv',toCSV(sample))}><Download/>Get CSV example</button>
    <h2>2. Pick a test</h2>
    <p><b>AI similarity</b> uses <a href="https://huggingface.co/Xenova/all-MiniLM-L6-v2">MiniLM</a> locally. It converts each short English response and reference into vectors, then measures cosine similarity from −1 to 1. Scores at or above your threshold pass. Each answer must fit within 256 tokens including special tokens.</p>
    <p>0.80 is a starting threshold. Calibrate it on examples you have labeled. The model compares the answers without the prompt. It cannot verify facts. Even opposite answers can score highly.</p>
    <p><b>Number warnings</b> flag differing digits in the candidate and reference during AI similarity checks. They do not change the score. A warning can reflect an equivalent unit conversion. The check ignores the order of the numbers and cannot detect numbers written as words.</p>
    <p><b>Exact match</b> checks the entire response. <b>Contains text</b> checks for a substring, so “10” also matches “100”. Both ignore capitalization and normalize whitespace. Their CSV scores are 1 for a match and 0 otherwise.</p>
    <h2>3. Review the changes</h2>
    <p>The pass rate is the fraction of candidate responses that pass. The change is measured in percentage points (pp) from the baseline. Each chart point uses the selected number of cases ending at that row, or all available cases if fewer.</p>
    <p>An improvement turns a fail into a pass. A regression does the opposite. Click any row to compare answers and record whether you agree with the candidate score. Reviews leave automated scores intact.</p>
    <h2>4. Keep your findings</h2>
    <p>Download the CSV report or select Save on device before reloading. Saved evaluations are stored in this browser on this device, accessible to anyone using the same browser profile. Clearing site data removes them.</p>
    <a className="dark" href="#new">New evaluation <ArrowRight/></a>
  </article></Shell>
}
const storage='neem:saved:v1'
function getSaved(){
  try{return JSON.parse(localStorage.getItem(storage))||{}}catch{return {}}
}
function App(){
  const memory=useRef(new Map())
  const [url,route]=useState(location.hash), [runs,setRuns]=useState({demo}), [saved,save]=useState(getSaved)
  const [message,tell]=useState(''),[deleting,confirm]=useState(null)
  const segments=url.slice(1).split('/'), [key,child]=segments
  const all={...saved,...runs}
  const run=Object.hasOwn(all,key)?all[key]:null
  const home=!run&&!['new','history','guide'].includes(key)&&!key.startsWith('run-')
  useEffect(()=>{
    const change=()=>{route(location.hash);tell('');confirm(null)}
    window.addEventListener('hashchange',change)
    return ()=>window.removeEventListener('hashchange',change)
  },[])
  useLayoutEffect(()=>{
    if(home&&key&&key!=='top') document.getElementById(key)?.scrollIntoView()
    else window.scrollTo({top:0,behavior:'instant'})
    document.title=home?'Neem — AI reliability testing':(run?.name||'Workspace')+' · Neem'
  },[url])
  function persist(values){
    try{localStorage.setItem(storage,JSON.stringify(values));save(values);tell('');return true}
    catch{tell('Browser storage unavailable or full. Export your results as CSV instead.');return false}
  }
  function finish(value){
    memory.current.delete(url)
    const id='run-'+crypto.getRandomValues(new Uint32Array(4)).join('-')
    setRuns({...runs,[id]:{...value,id,date:Date.now()}})
    location.hash=id
  }
  function review(index,value){
    const updated={...run,reviews:{...run.reviews,[index]:run.reviews[index]===value?'':value}}
    setRuns({...runs,[key]:updated})
    if(saved[key]&&!persist({...saved,[key]:updated})) window.alert('Review kept in memory only. Export a CSV to keep your changes.')
  }
  if(home) return <Home/>
  if(key==='new')return <Editor key={url} source={all[child]?.rows?all[child]:null} memory={memory} finish={finish}/>
  if(key==='guide')return <Guide/>
  if(run)return <Dashboard run={run} segments={segments} message={message} onReview={review} saved={!!saved[key]} onSave={()=>{if(persist({...saved,[key]:run}))tell('Saved in this browser. Reviews will update automatically.')}}/>
  const history=Object.values(all).filter(r=>r.date).sort((a,b)=>b.date-a.date)
  return <Shell view="history">
    <h1>Run history</h1>
    {key!=='history'&&<p>This run is no longer available in this browser.</p>}
    <p>Unsaved runs disappear when you reload or close the page.</p>
    {message&&<p role="alert">{message}</p>}
    {!history.length&&<p>You have no evaluations yet. <a className="text-link" href="#demo">Explore the demo</a></p>}
    {history.map(({id,date,name,rows,method})=><div key={id} className="card history">
      <a href={'#'+id}><b>{name} <ChevronRight/></b><small>{new Date(date).toLocaleString()} · {methods[method]} · {rows.length} cases · {saved[id]?'Saved':'Unsaved'}</small></a>
      {deleting===id?<div className="tools"><button className="lite" onClick={()=>confirm(null)}>Cancel</button><button className="dark" onClick={()=>{
        const copy={...saved},mem={...runs};delete copy[id];delete mem[id]
        if(!saved[id]||persist(copy))setRuns(mem)
        confirm(null)
      }}>Confirm removal</button></div>:<button aria-label={'Remove '+name} onClick={()=>confirm(id)}><Trash2/></button>}
    </div>)}
    <a className="dark after" href="#new"><Plus/>New evaluation</a>
  </Shell>
}
createRoot(document.getElementById('root')).render(<App/>)
