import { openWaitlist, notify } from '../server/waitlist.js'

const command=process.argv[2]
if(command==='activate'){
  const ok=await notify(process.env.NEEM_WAITLIST_TO||'',process.env.NEEM_PUBLIC_URL||'http://127.0.0.1:5173',{message:'Email forwarding setup for Neem. This is not a visitor signup.'})
  console.log(ok?'Relay accepted the request. Check the destination inbox for activation.':'Request not confirmed. Check the destination inbox and relay status.')
  if(!ok)process.exitCode=1
}else{
  const db=openWaitlist()
  const total=db.prepare('SELECT count(*) AS total,count(accepted) AS accepted FROM signups').get()
  console.log(total.total+' signups, '+total.accepted+' accepted by the relay, '+(total.total-total.accepted)+' pending.')
  if(command==='list')console.table(db.prepare('SELECT email,created,attempts,accepted FROM signups ORDER BY created').all())
  db.close()
}
