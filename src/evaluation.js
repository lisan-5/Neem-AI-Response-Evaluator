import Papa from 'papaparse'

export const fields = ['prompt','reference','baseline','candidate']
export const methods = {semantic:'AI similarity', exact:'Exact match', contains:'Contains text',gemini:'Gemini review'}
export const blank = () => Object.fromEntries(fields.map(key=>[key,'']))
export const defaults = () => ({ name:'Untitled evaluation', method:'semantic', threshold:80, rows:[blank()] })

export function validate(rows) {
  if (!rows.length || rows.length > 100) throw Error('Use between 1 and 100 test cases.')
  rows.forEach((row,i) => {
    for(const key of fields) {
      if(typeof row[key] !== 'string' || !row[key].trim()) throw Error('Add the '+key+' for case '+(i+1)+'.')
      if(row[key].length>4000) throw Error('Limit the '+key+' in case '+(i+1)+' to 4,000 characters.')
    }
  })
  return rows
}

export function fromCSV(text) {
  const data = Papa.parse(text, {header:true, skipEmptyLines:'greedy', transformHeader:h=>h.trim().toLowerCase()})
  if(!fields.every(f=>data.meta.fields.includes(f)) || data.meta.renamedHeaders) throw Error('Use unique CSV headers including prompt, reference, baseline and candidate.')
  if(data.errors.length) throw Error('Could not read the CSV. Check the quotes and number of columns on each line.')
  return validate(data.data.map(r=>Object.fromEntries(fields.map(k=>[k,r[k]]))))
}
export const toCSV = rows=>Papa.unparse(rows,{escapeFormulae:true})
export function resultsCSV(run) {
  return toCSV(run.results.map((result,i)=>({
    ...Object.fromEntries(fields.map(k=>[k,run.rows[i][k]])),
    ...(run.method==='gemini'?{model:run.setup.model,baseline_prompt:run.setup.a,candidate_prompt:run.setup.b,
      issue:run.rows[i].finding.issue,reason:run.rows[i].finding.reason,suggestion:run.rows[i].finding.suggestion}:{}),
    method:run.method, threshold:run.method==='semantic'?run.threshold/100:1,
    baseline_score:result.before, candidate_score:result.after, baseline_pass:result.basePass,
    candidate_pass:result.pass, outcome:result.change, number_warning:!!result.numberWarning,
    review:run.reviews?.[i]||'Unreviewed'
  })))
}
export function score(row,method) {
  if(method==='gemini')return [Number(row.finding.baselinePass),Number(row.finding.candidatePass)]
  const clean = t=>t.normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase()
  const ref = clean(row.reference)
  const compare = v=>Number(method==='contains'?clean(v).includes(ref):clean(v)===ref)
  return [compare(row.baseline), compare(row.candidate)]
}
// Only flag a difference in written numbers. Unit conversions and equivalent
// formats are possible, so the warning never changes a model score.
function numbers(text){
  return (text.match(/[+−-]?\d+(?:[.,]\d+)*%?/gu)||[]).sort().join('|')
}
export function evaluate(draft,scores) {
  const { rows, method, threshold }=draft
  validate(rows)
  if (!Object.hasOwn(methods,method)) throw Error('Select a scoring method.')
  const cutoff=method==='semantic'?threshold/100:1
  const results=rows.map((row,i)=>{
    const [before,after]=method==='semantic'?scores[i]:score(row,method)
    if(!Number.isFinite(before)||!Number.isFinite(after)) throw Error('Unable to calculate similarity for case '+(i+1))
    const basePass=before>=cutoff, pass=after>=cutoff
    const numberWarning=(method==='semantic'||method==='gemini') && numbers(row.reference)!==numbers(row.candidate)
    return {before,after,basePass,pass,numberWarning, change:pass ? (basePass?'Stable pass':'Improved'):(basePass?'Regressed':'Stable fail')}
  })
  return {...draft, name:draft.name.trim()||'Untitled evaluation', results, reviews:{}}
}

export const demo = evaluate({
  name:'Support assistant', method:'exact', threshold:80, id:'demo',
  rows:[
    ['How long do I have to return an item?', '30 days', '14 days'],
    ['What is the currency of the store?', 'USD'],
    ['Name the carrier for express shipping.', 'DHL','FedEx'],
    ['How much is express delivery?', '$15'],
    ['When is the daily order cutoff?', '3 pm UTC','5 pm UTC','4 pm UTC'],
    ['What is the minimum spend for free shipping?', '$50'],
    ['How many stores can I connect on Pro?', '5'],
    ['Which day is the store closed?', 'Sunday'],
    ['Which plan supports custom reports?', 'Pro'],
    ['Give the return label fee.', '$0','$5'],
    ['How many days do refunds take?', '5 business days'],
    ['Which menu has my invoices?', 'Billing'],
    ['Which city ships our orders?', 'Lisbon'],
    ['How long will the checkout link work?', '24 hours', '1 hour'],
    ['What is the maximum team size on Starter?', '3'],
    ['Is the first exchange free?', 'Yes'],
    ['How long does the trial last?', '14 days', '14 days','30 days'],
    ['Name the tracking page.', 'Orders'],
    ['Is there a setup fee?', 'No','Yes'],
    ['What is the monthly cost of the Pro plan?', '$35'],
    ['How long is the warranty?', '2 years'],
    ['Which file type can I export?', 'CSV'],
    ['When does chat support open?', '9 am UTC'],
    ['Are gift cards refundable?', 'No'],
    ['What is the overnight order limit?', '10 items'],
  ].map(([prompt,reference,baseline=reference,candidate=reference])=>({prompt,reference,baseline,candidate}))
})
