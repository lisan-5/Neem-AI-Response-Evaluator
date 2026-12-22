import { handle } from './judge.js'
import { createServer } from 'node:http'
import sirv from 'sirv'
import { serveWaitlist } from './waitlist.js'

const assets=sirv('dist',{etag:true})
const waitlist=serveWaitlist()
const port=Number(process.env.PORT||3000)
const host=process.env.HOST||'127.0.0.1'
const server=createServer((req,res)=>{
  if(req.url==='/api/review')return handle(req,res)
  if(req.url==='/api/waitlist')return waitlist.handle(req,res)
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
  if(/^\/(login|signup|forgot-password|reset-password|confirm)\/?$/.test(req.url.split('?')[0]))req.url='/account.html'
  assets(req,res)
})
server.on('close',waitlist.close)
server.listen(port,host,()=>console.log('Neem listening on http://'+host+':'+port))
