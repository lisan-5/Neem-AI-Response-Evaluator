import React,{useEffect,useRef} from 'react'

// All three surfaces share a parameter grid, so a point keeps its neighbours
// when the user changes examples. Coordinates are in object space.
function surfaces(){
 const shapes=[[],[],[]]
 const tau=2*Math.PI
 for(let i=0;i<152;i++)for(let j=0;j<36;j++){
   const u=tau*i/152,v=tau*j/36
   const r=.69+.23*Math.cos(v)+.07*Math.sin(5*u+v)
   shapes[0].push([r*Math.cos(u),r*Math.sin(u),.22*Math.sin(v)+.29*Math.sin(3*u)])
   const theta=u*2.1+(j%2)*Math.PI
   const d=.45+.14*Math.cos(v)
   shapes[1].push([d*Math.sin(theta),1.72*(u/tau-.5)+.14*Math.sin(v),d*Math.cos(theta)])
   const lat=Math.PI*(j/35-.5),radius=.78+.1*Math.sin(7*lat+3*u)*Math.cos(lat)
   shapes[2].push([radius*Math.cos(lat)*Math.sin(u),radius*Math.sin(lat),radius*Math.cos(lat)*Math.cos(u)])
 }
 return shapes
}

export default function Orbit({shape,pass,paused}){
 const ref=useRef(null),engine=useRef(null)
 useEffect(()=>{
   const canvas=ref.current,ctx=canvas.getContext('2d')
   if(!ctx)return
   let data,points
   const buckets=[[],[],[],[]]
   const motion=matchMedia('(prefers-reduced-motion: reduce)')
   let frame=0,visible=false,clock=0,prev=0,x=0,y=0,ax=0,ay=0,pulse=0
   let target=0,success=false,stop=false
   function schedule(){
     if(visible&&!frame)frame=requestAnimationFrame(render)
   }
   function render(now){
     frame=0
     if(!data){
       data=surfaces()
       points=data[target].map(p=>p.slice())
     }
     const still=stop||motion.matches
     if(!still&&now-prev<30){schedule();return}
     const dt=Math.min(.05,(now-prev)/1000)
     prev=now
     if(!still)clock+=dt
     const mix=still?1:1-Math.exp(-dt*6)
     ax+=((still?0:x)-ax)*mix
     ay+=((still?0:y)-ay)*mix
     pulse=still?0:pulse*Math.exp(-dt*3)
     const a=.64+clock*.32+ax,b=.6+.25*Math.sin(clock*.7)+ay
     const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b)
     const size=canvas.width
     ctx.clearRect(0,0,size,size)
     const palette=success?['#157557','#24dd93','#72ffb8','#e0fff4']:['#266469','#3bd7bf','#90ffdf','#fff']
     for(const bucket of buckets)bucket.length=0
     for(let k=0;k<points.length;k++){
       const p=points[k],q=data[target][k]
       for(let n=0;n<3;n++)p[n]+=(q[n]-p[n])*mix
       const px=p[0]*ca+p[2]*sa,pz=p[2]*ca-p[0]*sa
       const py=p[1]*cb-pz*sb,z=p[1]*sb+pz*cb
       const scale=size*.394*(1+.12*pulse*Math.sin(k*.17))/(1-z*.19)
       const layer=Math.max(0,Math.min(3,Math.floor(2+z*2)))
       buckets[layer].push(size/2+px*scale,size/2+py*scale)
     }
     buckets.forEach((coords,n)=>{
       ctx.fillStyle=palette[n]
       const d=size*(.0024+.00082*n)
       for(let i=0;i<coords.length;i+=2)ctx.fillRect(coords[i],coords[i+1],d,d)
     })
     if(!still)schedule()
   }
   engine.current=(next,ok,freeze)=>{
     if(next!==target||ok!==success)pulse=1
     target=next;success=ok;stop=freeze;schedule()
   }
   function move(e){x=(e.offsetX/canvas.clientWidth-.5)*2;y=e.offsetY/canvas.clientHeight-.5}
   function leave(){x=y=0}
   const view=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()})
   view.observe(canvas)
   canvas.addEventListener('pointermove',move)
   canvas.addEventListener('pointerleave',leave)
   motion.addEventListener('change',schedule)
   return ()=>{
     cancelAnimationFrame(frame);view.disconnect();engine.current=null
     canvas.removeEventListener('pointermove',move)
     canvas.removeEventListener('pointerleave',leave)
     motion.removeEventListener('change',schedule)
   }
 },[])
 useEffect(()=>engine.current?.(shape,pass,paused),[shape,pass,paused])
 return <canvas ref={ref} className="orbit" width="950" height="950" aria-hidden="true"/>
}
