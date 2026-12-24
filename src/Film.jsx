import React,{useRef,useState} from 'react'
import {Play,X,ArrowUpRight} from 'lucide-react'
import './film.css'

export function Film({player,onClose}){
  const video=useRef(null)
  const [failed,setFailed]=useState(false)

  function stop(){
    const el=video.current
    el.pause()
    el.removeAttribute('src')
    el.load()
    setFailed(false)
    onClose()
  }
  return <dialog className="cinema" aria-label="Neem film" ref={player} onClose={stop}
    onClick={e=>{if(e.target===e.currentTarget)player.current.close()}}>
    <div className="screen">
      <div className="film-bar">
        <strong>Neem / Film</strong>
        <button type="button" onClick={()=>player.current.close()} aria-label="Close film"><X size={22}/></button>
      </div>
      <video ref={video} playsInline controls preload="none" aria-label="Neem in 48 seconds"
        onError={e=>{if(e.currentTarget.hasAttribute('src'))setFailed(true)}}/>
      {failed&&<p role="alert">Playback interrupted. <a href="/neem-film.mp4">Open the video directly</a></p>}
      <div className="film-bar">
        <span>00:48</span>
        <a href="#demo/cases/16" onClick={()=>player.current.close()}>Explore case 17 <ArrowUpRight size={17}/></a>
      </div>
    </div>
  </dialog>
}

export function FilmPoster({watch}){
  return <button type="button" className="film-poster" id="film" onClick={watch} aria-haspopup="dialog" aria-label="Play the Neem film, 48 seconds">
    <img src="/neem-poster.webp" alt="" width="1600" height="900" loading="lazy"/>
    <span className="film-caption">The story of case 17</span>
    <span className="poster-action"><i><Play fill="currentColor" size={23}/></i>Watch the film <small>00:48</small></span>
  </button>
}