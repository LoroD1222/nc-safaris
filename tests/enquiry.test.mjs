import test from 'node:test'
import assert from 'node:assert/strict'
import {submit,configured} from '../app/api/enquiry/service.mjs'
const env={ENQUIRY_FROM:'from@example.invalid',ENQUIRY_TO:'to@example.invalid',RESEND_API_KEY:'test-only',UPSTASH_REDIS_REST_URL:'https://test.upstash.io',UPSTASH_REDIS_REST_TOKEN:'test-only'}
const valid={guest:'Test Guest',email:'guest@example.invalid',plans:'2 guests\nJanuary',trip:'Serengeti',website:''}
const call=(body,transport,settings=env,headers={})=>submit(new Request('https://example.invalid/api/enquiry/',{
  method:'POST',headers:{origin:'https://example.invalid','content-type':'application/json',...headers},body:JSON.stringify(body)
}),settings,transport)
test('delivery disabled unless all server configuration is available',async()=>{
  for(const key of Object.keys(env)) assert.equal(configured({...env,[key]:''}),false)
  assert.equal((await call(valid,assert.fail,{})).status,503)
})
test('Vercel Upstash variables enable delivery without mixing credentials', async () => {
  const { UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, ...sender } = env
  const marketplace = {
    ...sender,
    KV_REST_API_URL: 'https://marketplace-test.upstash.io',
    KV_REST_API_TOKEN: 'marketplace-test-token',
  }

  assert.equal(configured(marketplace), true)
  assert.equal(configured({ ...marketplace, UPSTASH_REDIS_REST_URL }), false)
  assert.equal(configured({ ...marketplace, UPSTASH_REDIS_REST_TOKEN }), false)
  assert.equal(configured({ ...marketplace, KV_REST_API_URL: 'https://example.invalid' }), false)

  const calls = []
  const response = await call(valid, async (url, options) => {
    calls.push(url)
    if (url === marketplace.KV_REST_API_URL) {
      assert.equal(options.headers.Authorization, 'Bearer ' + marketplace.KV_REST_API_TOKEN)
      return Response.json({ result: 1 })
    }
    assert.equal(url, 'https://api.resend.com/emails')
    return Response.json({ id: 'mock-id' })
  }, marketplace)

  assert.equal(response.status, 202)
  assert.deepEqual(calls, [marketplace.KV_REST_API_URL, 'https://api.resend.com/emails'])
})

test('same origin, JSON, length, required fields, spam and header injection',async()=>{
  let calls=0
  for(const change of [{email:'nope'},{email:'a@a.a\nBcc:x'},{guest:' '},{plans:'x'.repeat(601)},{trip:'a\rb'},{website:'spam'},{to:valid.email},{plans:[]},{guest:'https://example.invalid'},{trip:'x'.repeat(9000)}]){
    assert.equal((await call({...valid,...change},()=>calls++)).status,400)
  }
  for(const [header,status] of [[{origin:'https://other.invalid'},403],[{'sec-fetch-site':'cross-site'},403],[{'content-type':'text/plain'},415],[{'content-length':'10000'},413]])
    assert.equal((await call(valid,()=>calls++,env,header)).status,status)
  assert.equal(calls,0)
})
test('the full planner accepts notes plus a bounded trip summary',async()=>{
  const planner = {...valid,trip:'Tanzania trip planner',plans:'Dates: Flexible\nNotes: '+'a'.repeat(2000)}
  assert.equal((await call(planner,assert.fail,{})).status,503)
  assert.equal((await call({...planner,plans:'a'.repeat(3001)},assert.fail,{})).status,400)
})
test('rate limit and provider failure fail safely',async()=>{
  assert.equal((await call(valid,async()=>Response.json({result:0}))).status,429)
  assert.equal((await call(valid,async()=>{throw Error('upstream')})).status,503)
  assert.equal((await call(valid,async url=>url.includes('upstash')?Response.json({result:1}):new Response(null,{status:401}))).status,503)
})
test('fixed addresses, plain text, reply-to and duplicate protection with mock transports',async()=>{
  const messages=[]
  const mock=async (url,opts)=>{
    if(url===env.UPSTASH_REDIS_REST_URL){
      assert(!opts.body.includes(valid.email))
      assert.equal(JSON.parse(opts.body)[0],'EVAL')
      return Response.json({result:1})
    }
    assert.equal(url,'https://api.resend.com/emails')
    messages.push(opts)
    return Response.json({id:'mock-id'})
  }
  for(const data of [valid,valid,{...valid,plans:'New dates'}])assert.equal((await call(data,mock)).status,202)
  const keys=messages.map(m=>m.headers['Idempotency-Key'])
  assert.equal(keys[0],keys[1])
  assert.notEqual(keys[0],keys[2])
  const message=JSON.parse(messages[0].body)
  assert.equal(message.from,env.ENQUIRY_FROM)
  assert.deepEqual(message.to,[env.ENQUIRY_TO])
  assert.equal(message.reply_to,valid.email)
  for (const value of Object.values(valid))assert(message.text.includes(value))
})

test('normalised internal URL still requires the genuine browser host',async()=>{
  const post=(origin)=>submit(new Request('http://localhost:3000/api/enquiry/',{
    method:'POST',headers:{origin,host:'127.0.0.1:3000','content-type':'application/json'},body:JSON.stringify(valid)
  }),{},assert.fail)
  assert.equal((await post('http://127.0.0.1:3000')).status,503)
  assert.equal((await post('http://localhost:3000')).status,403)
})
