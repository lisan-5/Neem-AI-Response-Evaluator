import { createServer,defineConfig,loadEnv } from 'vite'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { handle } from './server/judge.js'
import { serveWaitlist } from './server/waitlist.js'

function attach(server){
  const env=loadEnv(server.config.mode,process.cwd(),['GEMINI_','VITE_SUPABASE_'])
  server.middlewares.use('/api/review',(req,res)=>handle(req,res,env))
  const waitlist=serveWaitlist(loadEnv(server.config.mode,process.cwd(),'NEEM_'))
  server.middlewares.use('/api/waitlist', waitlist.handle)
  server.httpServer?.once('close',waitlist.close)
}

// Include the lazy worker imports up front so the first AI run does not
// invalidate the dev server's dependency cache and reload the user's form.
export default defineConfig({
  plugins:[{name:'neem-waitlist',configureServer:attach,configurePreviewServer:attach},{
    name:'neem-static-home',
    apply:'build',
    generateBundle:{order:'post',handler(_,bundle){
      const index=bundle['index.html'].source
      const source=index.replace(/<div id="root">[\s\S]*<\/div>/,'<div id="root"></div>')
        .replace(/<title>.*?<\/title>/,'<title>Neem account</title><meta name="robots" content="noindex"/>')
      this.emitFile({type:'asset',fileName:'account.html',source})
    }},
    async transformIndexHtml(html){
      // Render once at build time so the browser can paint before JS starts.
      const server=await createServer({
        configFile:false,appType:'custom',
        server:{middlewareMode:true,hmr:false,watch:null},
        optimizeDeps:{noDiscovery:true,include:[]}
      })
      try{
        const {default:Home}=await server.ssrLoadModule('/src/Home.jsx')
        const markup=renderToString(createElement(Home))
        return html.replace('<div id="root"></div>',()=>'<div id="root">'+markup+'</div>')
      }finally{await server.close()}
    }
  }],
  server:{
    fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/.neem-private/**','**/*.sqlite*']},
    watch:{ignored:['**/.neem-private/**']}
  },
  optimizeDeps: { include: ['@huggingface/tokenizers','onnxruntime-web/wasm'] }
})
