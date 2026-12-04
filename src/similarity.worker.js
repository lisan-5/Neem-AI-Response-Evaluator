import { Tokenizer } from '@huggingface/tokenizers'
import * as ort from 'onnxruntime-web/wasm'
import wasmURL from '../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url'

// A single worker also runs on hosts without cross-origin isolation.
ort.env.wasm.numThreads = 1
ort.env.wasm.wasmPaths = {wasm: wasmURL}
async function load(){
  const get = file => fetch('/model/'+file).then(r=>r.json())
  const [vocab, config, session] = await Promise.all([
    get('tokenizer.json'), get('tokenizer_config.json'),
    ort.InferenceSession.create('/model/model_quantized.onnx',{executionProviders:['wasm']})
  ])
  const tokenizer = new Tokenizer(vocab,config)
  return async (text,i)=>{
    const {ids} = tokenizer.encode(text.trim(),{add_special_tokens:true})
    if(ids.length>256) throw Error('Shorten the answers in case '+(i+1)+' to 256 tokens or fewer for AI similarity.')
    const n=ids.length
    const input = data=> new ort.Tensor('int64',BigInt64Array.from(data,BigInt),[1,n])
    const tensors = await session.run({input_ids:input(ids),attention_mask:input(ids.map(()=>1)),token_type_ids:input(ids.map(()=>0))})
    const output=tensors.last_hidden_state
    const v=new Float64Array(output.dims[2])
    // Mean pool unpadded token vectors and unit normalize for cosine similarity.
    for(let j=0;j<output.data.length;j++) v[j%v.length]+=output.data[j]/n
    const length=Math.hypot(...v)
    return v.map(x=>x/length)
  }
}
let encoder
const cosine=(a,b)=>a===b?1:Math.min(1,Math.max(-1,a.reduce((sum,x,i)=>sum+x*b[i],0)))
self.onmessage=async({data:rows})=>{
  try {
    const encode=await (encoder??=load())
    const scores=[], cache=new Map()
    for (const [i,row] of rows.entries()){
      const vectors=[]
      for(const key of ['reference','baseline','candidate']){
        const text=row[key]
        if(!cache.has(text)) cache.set(text,await encode(text,i))
        vectors.push(cache.get(text))
      }
      const [r,a,b]=vectors
      scores.push([cosine(r,a),cosine(r,b)])
      self.postMessage({done:i+1})
    }
    self.postMessage({scores})
  } catch(e) {
    console.error(e)
    encoder=undefined
    self.postMessage({error: e.message.startsWith('Shorten') ? e.message : 'The local AI model could not run. Retry in a current desktop browser or choose a text check.'})
  }
}
