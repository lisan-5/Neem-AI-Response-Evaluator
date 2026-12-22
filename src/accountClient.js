import {projectUrl,publishableKey} from './project'

const production=typeof location!=='undefined'&&location.hostname==='neem-ai.vercel.app'
const url=import.meta.env.VITE_SUPABASE_URL||(production&&projectUrl)
const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||(production&&publishableKey)
export const configured=Boolean(url&&key)
let client
export function connect(){
  return client??=import('@supabase/supabase-js').then(({createClient})=>
    createClient(url,key,{auth:{detectSessionInUrl:false}}))
}
