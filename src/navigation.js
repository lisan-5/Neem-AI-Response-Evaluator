const pages=['/login','/signup','/forgot-password','/reset-password','/confirm']
export function currentRoute(){
  const path=location.pathname.replace(/\/$/,'')
  if(pages.includes(path))return path
  if(['#history/login','#history/signup'].includes(location.hash)){
    const page=location.hash.slice(8)
    history.replaceState(null,'',page)
    return page
  }
  return location.hash
}

export function navigate(path,replace=false){
  history[replace?'replaceState':'pushState'](null,'',path)
  window.dispatchEvent(new Event('neem-route'))
}

export function listen(change){
  function follow(e){
    const link=e.target.closest?.('a[href]')
    if(!link||e.defaultPrevented||e.button!==0||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey||link.target)return
    if(link.origin!==location.origin||!pages.includes(link.pathname)&&!pages.includes(location.pathname))return
    if(!link.getAttribute('href').startsWith('/'))return
    e.preventDefault()
    navigate(link.pathname+link.search+link.hash)
  }
  const events=['hashchange','popstate','neem-route']
  events.forEach(event=>window.addEventListener(event,change))
  document.addEventListener('click',follow)
  return ()=>{
    events.forEach(event=>window.removeEventListener(event,change))
    document.removeEventListener('click',follow)
  }
}
