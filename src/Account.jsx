import React,{useEffect,useState} from 'react'
import {ArrowLeft,ArrowRight,Eye,EyeOff,MailCheck} from 'lucide-react'
import {Mark} from './ui'
import {configured,connect} from './accountClient'
import {navigate} from './navigation'
import './account.css'

const pages={
  '/login':['Welcome back.','Log in to review your saved evaluations.','Log in'],
  '/signup':['Create account.','Save your test runs and get a second opinion from Gemini.','Create account'],
  '/forgot-password':['Forgot password?','Enter your account email to request a reset link.','Send reset link'],
  '/reset-password':['New password.','Choose a new password for your Neem account.','Update password'],
  '/confirm':['Confirm email.','Checking your confirmation link.','']
}

function Artwork({signup}){
  return <aside className="portrait" aria-hidden="true">
    <div className="plate">
      <svg viewBox="-300 -300 600 600" fill="none" stroke="currentColor" strokeWidth=".75">
        {Array.from({length:32},(_,i)=><ellipse key={i} rx={270-i*1.6} ry={148+i*2.4} transform={'rotate('+(i*3-54)+')'}/>)}
      </svg>
      <span>NEEM</span>
      <img src="/echo-640.webp" srcSet="/echo-640.webp 640w, /echo-982.webp 982w" sizes="40vw" alt="" fetchPriority="high"/>
      <i/>
    </div>
    <div className="plate-caption"><span>FIG. {signup?'02':'01'} / ECHO</span><span>{signup?'CANDIDATE':'BASELINE'}</span></div>
  </aside>
}

function friendly(error){
  if(error.code==='invalid_credentials')return 'Email or password is incorrect. Please try again.'
  if(error.code==='email_not_confirmed')return 'Confirm your email before logging in.'
  if(error.status===429)return 'Too many attempts. Wait a few minutes before trying again.'
  if(error.code==='email_address_not_authorized'||error.code==='unexpected_failure')
    return 'Email delivery is unavailable for this address. You can still run evaluations locally.'
  return error.status&&error.status<500?error.message:'Could not reach Neem. Please try again.'
}

export default function Account({page}){
  const signup=page==='/signup',login=page==='/login',forgot=page==='/forgot-password'
  const reset=page==='/reset-password',callback=reset||page==='/confirm'
  const [title,description,action]=pages[page]
  const [visible,show]=useState(false)
  const [error,report]=useState('')
  const [email,setEmail]=useState('')
  const [sent,setSent]=useState(false)
  const [busy,wait]=useState(false)
  const [verified,verify]=useState(false)
  const [resend,offerResend]=useState(false)
  const run=new URLSearchParams(location.search).get('run')
  const target=/^(compare|demo|run-[0-9-]+)(\/cases\/\d+)?$/.test(run)?'/#'+run:'/#history'
  const suffix=target==='/#history'?'':'?run='+encodeURIComponent(run)

  useEffect(()=>{
    document.title=(login?'Log in':title.replace(/[.]$/,''))+' | Neem'
    window.scrollTo(0,0)
    let active=true
    async function start(){
      if(!configured){report('Cloud accounts are unavailable on this deployment.');return}
      if(callback){
        const params=new URLSearchParams(location.hash.slice(1))
        history.replaceState(null,'',page)
        const access_token=params.get('access_token'),refresh_token=params.get('refresh_token')
        if(!access_token||!refresh_token||(reset&&params.get('type')!=='recovery'))throw Error()
        const {auth}=await connect()
        const {error}=await auth.setSession({access_token,refresh_token})
        if(error)throw error
        if(active){
          if(reset)verify(true)
          else navigate('/#history',true)
        }
      }else if(login||signup){
        const {auth}=await connect()
        const {data}=await auth.getSession()
        if(active&&data.session)navigate(target,true)
      }
    }
    start().catch(()=>{
      if(active)report(callback?'This link is invalid or expired. Request a new link to continue.':'Could not reach Neem. Please try again.')
    })
    return ()=>{active=false}
  },[page])

  async function submit(event,retry=false){
    event.preventDefault()
    if(!configured||busy)return
    const password=event.currentTarget.elements?.password?.value
    const address=email.trim()
    wait(true)
    report('')
    try{
      const {auth}=await connect()
      const options={emailRedirectTo:location.origin+'/confirm'}
      let result
      if(forgot)result=await auth.resetPasswordForEmail(address,{redirectTo:location.origin+'/reset-password'})
      else if(retry)result=await auth.resend({type:'signup',email:address,options})
      else if(reset)result=await auth.updateUser({password})
      else if(signup)result=await auth.signUp({email:address,password,options})
      else result=await auth.signInWithPassword({email:address,password})
      if(result.error)throw result.error
      if(location.pathname.replace(/\/$/,'')!==page)return
      if(reset||result.data?.session)navigate(target,true)
      else {setSent(true);offerResend(false)}
    }catch(err){
      report(friendly(err))
      offerResend(err.code==='email_not_confirmed')
    }finally{wait(false)}
  }

  return <main className={'account'+(signup?' account-new':'')}>
    <Artwork signup={signup}/>
    <section className="account-panel">
      <div className="account-head">
        <a href="/" aria-label="Neem home"><Mark/>Neem</a>
        <a href="/"><ArrowLeft size={16}/> Home</a>
      </div>
      <div className="account-body">
        {sent?<div role="status">
          <MailCheck size={40}/>
          <h1>Check your inbox</h1>
          <p>{forgot?'If there is an account for ':'If confirmation is needed for '}<b>{email}</b>, check your email for a link to {forgot?'reset your password.':'activate your account.'}</p>
          <button type="button" className="account-link" onClick={()=>setSent(false)}>Try another email</button>
          <a className="account-submit" href={'/login'+suffix}>Back to login <ArrowRight/></a>
        </div>:<>
          <h1>{title}</h1>
          {(!callback||verified)&&<p>{description}</p>}
          {callback&&!verified&&!error&&<p role="status">Checking your link...</p>}
          {(!callback||verified)&&<form onSubmit={submit}>
            {!reset&&<label>Email<input required name="email" type="email" autoComplete="email" placeholder="you@company.com" value={email} onChange={e=>{setEmail(e.target.value);offerResend(false);report('')}}/></label>}
            {!forgot&&<div>
              <div className="secret-label"><label htmlFor="password">{reset?'New password':'Password'}</label>
              {login&&<a href="/forgot-password">Forgot password?</a>}</div>
              <div className="secret-field">
                <input required type={visible?'text':'password'} id="password" name="password" minLength={login?1:8} autoComplete={login?'current-password':'new-password'} placeholder={login?'Enter your password':'At least 8 characters'}/>
                <button type="button" aria-label={visible?'Hide password':'Show password'} onClick={()=>show(!visible)}>{visible?<EyeOff/>:<Eye/>}</button>
              </div>
            </div>}
            <button className="account-submit" type="submit" disabled={busy||!configured}>{busy?'Please wait...':action} <ArrowRight size={20}/></button>
          </form>}
          {error&&<p role="alert">{error}</p>}
          {resend&&<button className="account-link" disabled={busy} onClick={e=>submit(e,true)}>Resend confirmation</button>}
          {reset&&error&&!verified&&<a className="account-link" href="/forgot-password">Request a new reset link</a>}
          <div className="account-switch">{login?'New to Neem? ':signup?'Already have an account? ':''}
            <a href={(login?'/signup':'/login')+suffix}>{login?'Create account':signup?'Log in':'Back to login'}</a>
          </div>
        </>}
      </div>
      <div className="account-foot"><a href="/#new">Continue without an account <ArrowRight size={15}/></a><a href="/#pricing">Pricing</a></div>
    </section>
  </main>
}
