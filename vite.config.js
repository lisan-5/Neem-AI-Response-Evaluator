import { defineConfig,loadEnv } from 'vite'
import { serveWaitlist } from './server/waitlist.js'

function attach(server){
  const waitlist=serveWaitlist(loadEnv(server.config.mode,process.cwd(),'NEEM_'))
  server.middlewares.use('/api/waitlist', waitlist.handle)
  server.httpServer?.once('close',waitlist.close)
}

// Include the lazy worker imports up front so the first AI run does not
// invalidate the dev server's dependency cache and reload the user's form.
export default defineConfig({
  plugins:[{name:'neem-waitlist',configureServer:attach,configurePreviewServer:attach}],
  server:{
    fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/.neem-private/**','**/*.sqlite*']},
    watch:{ignored:['**/.neem-private/**']}
  },
  optimizeDeps: { include: ['@huggingface/tokenizers','onnxruntime-web/wasm'] }
})
