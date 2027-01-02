import {createHmac} from 'node:crypto'
const email = /^[^\s@<>;,:"\\]+@[^\s@<>;,:"\\]+\.[^\s@<>;,:"\\]+$/u
const controls = /[\u0000-\u001f\u007f]/
const max = { trip:120, guest:80, email:180, plans:600 }
const validEmail = v => typeof v === 'string' && !controls.test(v) && email.test(v)
function deliveryConnection(env) {
  const hasDirectRedisConfig = env.UPSTASH_REDIS_REST_URL || env.UPSTASH_REDIS_REST_TOKEN
  const redisUrl = hasDirectRedisConfig ? env.UPSTASH_REDIS_REST_URL : env.KV_REST_API_URL
  const redisToken = hasDirectRedisConfig ? env.UPSTASH_REDIS_REST_TOKEN : env.KV_REST_API_TOKEN
  if (!env.RESEND_API_KEY || !validEmail(env.ENQUIRY_FROM) || !validEmail(env.ENQUIRY_TO) ||
    !redisToken || !/^https:\/\/[a-z0-9.-]+\.upstash\.io\/?$/i.test(redisUrl)) return null
  return { redisUrl, redisToken }
}
export function configured(env) {
  return deliveryConnection(env) !== null
}
function reply(status,code) {
  const headers = {'Cache-Control':'no-store'}
  if(status===429) headers['Retry-After']='600'
  return Response.json({code},{status,headers})
}
async function readBody(req) {
  const input = req.body?.getReader()
  if (!input) throw Error()
  let size=0
  const chunks=[]
  while(true){
    const {value,done}=await input.read()
    if(done)break
    size+=value.length
    if(size>8192){await input.cancel();throw Error()}
    chunks.push(value)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
// One atomic window per network address and per email across all function instances.
const limiter = `
for i=1,#KEYS do
  local count=redis.call("INCR",KEYS[i])
  if count==1 then redis.call("EXPIRE",KEYS[i],600) end
  if count>tonumber(ARGV[i]) then return 0 end
end
return 1`
export async function submit(req,env,send) {
  const origin=req.headers.get('origin')
  const url=new URL(req.url)
  // Next may normalize the internal URL to localhost. Compare the browser's origin
  // with the actual HTTP Host. Never accept a client-provided forwarding host.
  const host=req.headers.get('host') || url.host
  const protocol=env.VERCEL==='1'?'https:':url.protocol
  if(!origin || origin!==protocol+'//'+host || (req.headers.get('sec-fetch-site')||'same-origin')!=='same-origin')
    return reply(403,'origin')
  if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return reply(415,'format')
  if(Number(req.headers.get('content-length'))>8192)return reply(413,'size')
  let body
  try{body=await readBody(req)}catch{return reply(400,'invalid')}
  if(!body || Array.isArray(body) || typeof body!=='object' || body.website ||
    Object.keys(body).some(k=>!Object.hasOwn(max,k)&&k!=='website'))return reply(400,'invalid')
  const values={}
  for(const [k,defaultLimit] of Object.entries(max)){
    // The trip planner includes a structured summary alongside up to 2,000 characters of notes.
    const limit=k==='plans' && body.trip==='Tanzania trip planner' ? 3000 : defaultLimit
    const v=body[k]
    if(typeof v!=='string'||!v.trim()||v.length>limit||controls.test(k==='plans'?v.replace(/[\n\r\t]/g,''):v))
      return reply(400,'invalid')
    values[k]=v.trim()
  }
  const {trip,guest,email:address,plans}=values
  if(!validEmail(address)||/https?:\/\/|www\./i.test(guest+' '+trip))return reply(400,'invalid')
  const connection = deliveryConnection(env)
  if (!connection) return reply(503, 'disabled')
  const { redisUrl, redisToken } = connection
  const digest = s => createHmac('sha256', redisToken).update(s).digest('hex')
  const ip=env.VERCEL==='1' ? req.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() : 'local'
  const bucket='nc:enquiry:'+(env.VERCEL_ENV||'local')+':'
  try{
    const quota=await send(redisUrl,{
      method:'POST',headers:{Authorization:'Bearer '+redisToken,'Content-Type':'application/json'},
      cache:'no-store',redirect:'error',signal:AbortSignal.timeout(3500),
      body:JSON.stringify(['EVAL',limiter,2,bucket+digest('ip:'+(ip||'unknown')),bucket+digest('address:'+address.toLowerCase()),10,4])
    })
    if(!quota.ok)throw Error()
    const {result}=await quota.json()
    if(result===0)return reply(429,'limit')
    if(result!==1)throw Error()
    const payload=JSON.stringify({from:env.ENQUIRY_FROM,to:[env.ENQUIRY_TO],reply_to:address,
      subject:'NC Safaris enquiry — '+trip,text:['Trip: '+trip,'Guest: '+guest,'Reply to: '+address,'',plans].join('\n')})
    const sent=await send('https://api.resend.com/emails',{
      method:'POST',body:payload,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json',
        'Idempotency-Key':'nc-'+digest(payload)}
    })
    if(!sent.ok||!(await sent.json()).id)throw Error()
    return reply(202,'accepted')
  }catch{return reply(503,'unavailable')}
}
