import React from 'react'
import { ArrowRight, Play } from 'lucide-react'

export function Mark(){
  return <svg aria-hidden="true" viewBox="0 0 40 40" fill="currentColor" width="32" height="32">
    <path d="M18.4 38C7 37.6 1.5 30.6 1 20c9.5.1 17.1 5.4 17.4 18Z"/>
    <path d="M18.4 23.4C9.2 22 4 15.5 4.2 5.6 14.9 6.8 19 14.5 18.4 23.4Z"/>
    <path d="M21 38c-.3-10.8 6.3-18.5 18-20.1C38.6 29.2 32.3 37 21 38Z"/>
    <path d="M21 21.6C20 10.7 25.4 3.8 36.8 1 37 11.8 31.2 19.7 21 21.6Z"/>
  </svg>
}
export function Brand(){
  return <a className="brand" href="#top" aria-label="Neem home"><Mark/>Neem</a>
}
export function Actions(){
  return <div className="actions">
    <a className="primary" href="#new">Start evaluating <ArrowRight size={18}/></a>
    <a className="secondary" href="#demo"><Play size={15} fill="currentColor" strokeWidth={1.5}/>Try the live demo</a>
  </div>
}
export function download(filename, data){
  const a=document.createElement('a')
  const url=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8;'}))
  a.href=url
  a.download=filename
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
