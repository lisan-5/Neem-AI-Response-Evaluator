import React,{useState,useRef,useEffect,useLayoutEffect,lazy,Suspense} from 'react'
import {createRoot,hydrateRoot} from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import './styles.css'
import {demo} from './evaluation'
import Home from './Home'
import {currentRoute,listen} from './navigation'

const Account=lazy(()=>import('./Account'))

const Workspace=lazy(()=>import('./Workspace'))
const storage='neem:saved:v1'
function getSaved(){
  try{return JSON.parse(localStorage.getItem(storage))||{}}catch{return {}}
}
function App({hydrating=false}){
  const firstPaint=useRef(hydrating)
  const memory=useRef(new Map())
  const [url,route]=useState(currentRoute), [runs,setRuns]=useState({demo}), [saved,save]=useState(getSaved)
  const [message,tell]=useState(''),[deleting,confirm]=useState(null)
  const segments=url.slice(1).split('/'), [key,child]=segments
  const all={...saved,...runs}
  const run=Object.hasOwn(all,key)?all[key]:null
  const account=url.startsWith('/')
  const home=!account&&!run&&!['new','compare','history','guide'].includes(key)&&!key.startsWith('run-')
  useEffect(()=>{
    return listen(()=>{route(currentRoute());tell('');confirm(null)})
  },[])
  useLayoutEffect(()=>{
    // The prerendered page may already have been scrolled before React starts.
    if(firstPaint.current){firstPaint.current=false;return}
    if(home&&key&&key!=='top') document.getElementById(key)?.scrollIntoView()
    else window.scrollTo({top:0,behavior:'instant'})
    if(account)return
    document.title=home?'Neem — AI reliability testing':(run?.name||'Workspace')+' · Neem'
  },[url])
  function persist(values){
    try{localStorage.setItem(storage,JSON.stringify(values));save(values);tell('');return true}
    catch{tell('Browser storage unavailable or full. Export your results as CSV instead.');return false}
  }
  function finish(value,existingId){
    memory.current.delete(url)
    const id=existingId||'run-'+crypto.getRandomValues(new Uint32Array(4)).join('-')
    setRuns({...runs,[id]:{...value,id,date:Date.now()}})
    location.hash=id
  }
  function review(index,value){
    const updated={...run,reviews:{...run.reviews,[index]:run.reviews[index]===value?'':value}}
    setRuns({...runs,[key]:updated})
    if(saved[key]&&!persist({...saved,[key]:updated})) window.alert('Review kept in memory only. Export a CSV to keep your changes.')
  }
  function onSave(){
    if(persist({...saved,[key]:run}))tell('Saved in this browser. Reviews will update automatically.')
  }
  if(account)return <Suspense fallback={<p role="status">Opening Neem...</p>}><Account key={url} page={url}/></Suspense>
  if(home) return <Home/>
  return <Suspense fallback={<p role="status">Loading workspace…</p>}>
    <Workspace routeKey={key} {...{child,url,all,runs,memory,finish,run,segments,message,review,onSave,saved,persist,deleting,confirm,setRuns}}/>
  </Suspense>
}
const root=document.getElementById('root')
if(!currentRoute().startsWith('/')&&root.hasChildNodes()&&!/^#(new|compare|demo|history|guide|run-)/.test(location.hash)){
  hydrateRoot(root,<App hydrating/>)
}else{
  createRoot(root).render(<App/>)
}
