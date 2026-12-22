import {useEffect,useRef} from 'react'

// Coordinates stay in specimen space so the cloud follows the responsive art.
const W=240,H=265
function sample(image){
 const source=document.createElement('canvas')
 source.width=W
 source.height=H
 const ctx=source.getContext('2d')
 ctx.drawImage(image,0,0,W,H)
 const pixels=ctx.getImageData(0,0,W,H).data
 const points=[]
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const i=4*(x+y*W)
   if(pixels[i+3]<130)continue
   const edge=x===W-1||Math.abs(pixels[i+1]-pixels[i+5])>42||pixels[i+7]<120
   if(!edge && (x+y)%2)continue
   const a=Math.random()*Math.PI*2
   const distance=20+Math.random()*120
   points.push({x:x-W/2,y:y-H/2,depth:Math.random()-.5,
     dx:Math.cos(a)*distance,dy:Math.sin(a)*distance,
     tone:edge?3:Math.min(2,Math.floor(pixels[i+1]/85))})
 }
 return points.sort((a,b)=>a.tone-b.tone)
}

export function useDust(stage,scan,paused){
 const engine=useRef(null)
 useEffect(()=>{
   const host=stage.current,canvas=host.querySelector('canvas'),image=host.querySelector('img')
   let ctx,loading=false
   function syncPortrait(){
     if(image.currentSrc)host.style.setProperty('--portrait','url("'+image.currentSrc+'")')
   }
   syncPortrait()
   image.addEventListener('load',syncPortrait)
   const motion=matchMedia('(prefers-reduced-motion: reduce)')
   let points=[],frame=0,start=0,visible=false,disposed=false
   const state={scan:false,paused:false}
   const mouse={x:0,y:0,force:0,target:0}
   const palette=['#007258','#08b97c','#57fe9e','#d3ffe7']
   function draw(now){
     frame=0
     const progress=start?Math.max(0,Math.min(1,(now-start)/1450)):1
     const wave=Math.sin(progress*Math.PI)**2
     const blend=state.scan?progress:1-progress
     // Disperse along curved paths, then refocus at the other end.
     host.style.setProperty('--photo',Math.max(0,1-blend*2.8))
     ctx.clearRect(-W,-H,W*2,H*2)
     if(blend===0&&progress===1){start=0;return}
     ctx.globalAlpha=Math.min(1,blend*4)
     mouse.force+=(mouse.target-mouse.force)*.16
     const radius=42
     let tone=-1
     for(const p of points){
       if(p.tone!==tone){tone=p.tone;ctx.fillStyle=palette[tone]}
       const ux=p.x-mouse.x,uy=p.y-mouse.y
       const repel=Math.max(0,1-(ux*ux+uy*uy)/(radius*radius))**2*mouse.force
       const spin=wave*(1+p.depth*3)+repel*1.5
       const c=Math.cos(spin),s=Math.sin(spin)
       const perspective=1/(1+p.depth*wave)
       const x=p.x+wave*(p.dx*c-p.dy*s)+repel*(ux-uy)
       const y=p.y+wave*(p.dy*c+p.dx*s)+repel*(uy+ux)
       const size=(tone===3?1.22:.83)*perspective
       ctx.fillRect(x*perspective,y*perspective,size,size)
     }
     if(progress>=1)start=0
     if(start||Math.abs(mouse.target-mouse.force)>.005)schedule()
   }
   function schedule(){
     if(!frame&&visible&&points.length&&!disposed)frame=requestAnimationFrame(draw)
   }
   function update(scan,paused){
     const still=paused||motion.matches
     if(scan&&!loading)prepare()
     if(still){start=0;mouse.target=mouse.force=0}
     else if(scan!==state.scan){
       const now=performance.now()
       start=start?now-Math.max(0,1450-(now-start)):now
     }
     if(!scan)mouse.target=mouse.force=0
     state.scan=scan
     state.paused=paused
     schedule()
   }
   function move(e){
     if(!state.scan||state.paused||motion.matches)return
     mouse.x=(e.offsetX/host.clientWidth-.5)*W
     mouse.y=(e.offsetY/host.clientHeight-.5)*H
     mouse.target=1
     schedule()
   }
   function leave(){mouse.target=0;schedule()}
   function reduce(){update(state.scan,state.paused)}
   const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)schedule()})
   observer.observe(host)
   engine.current=update
   motion.addEventListener('change',reduce)
   host.addEventListener('pointermove',move)
   host.addEventListener('pointerleave',leave)
   async function prepare(){
     loading=true
     try{await image.decode()}catch{loading=false;return}
     if(disposed)return
     canvas.width=Math.min(1280,Math.round(host.clientWidth*2*Math.min(devicePixelRatio,1.5)))
     canvas.height=Math.round(canvas.width*H/W)
     ctx=canvas.getContext('2d')
     if(!ctx)return
     points=sample(image)
     ctx.setTransform(canvas.width/(2*W),0,0,canvas.height/(2*H),canvas.width/2,canvas.height/2)
     host.dataset.sampled='true'
     schedule()
   }
   return ()=>{
     disposed=true
     image.removeEventListener('load',syncPortrait)
     cancelAnimationFrame(frame)
     observer.disconnect()
     motion.removeEventListener('change',reduce)
     host.removeEventListener('pointermove',move)
     host.removeEventListener('pointerleave',leave)
     engine.current=null
   }
 },[stage])
 useEffect(()=>engine.current?.(scan,paused),[scan,paused])
}

