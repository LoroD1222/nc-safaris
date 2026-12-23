import {launch, store} from './browser.mjs'
import assert from 'node:assert/strict'
const host=await launch(), results=[]
try {
  const origin=host.base,endpoint=origin+'/api/enquiry/'
  const status=await fetch(endpoint)
  assert.deepEqual(await status.json(),{enabled:false})
  const input={guest:'QA Visitor',email:'guest@example.invalid',trip:'Serengeti',plans:'May, two adults',website:''}
  const post=async(data)=>fetch(endpoint,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(data)})
  const bad=await post({...input,guest:''}),disabled=await post(input)
  console.log('Invalid and disabled HTTP statuses',bad.status,disabled.status)
  assert.equal(bad.status,400)
  assert.equal(disabled.status,503)
  for(const width of [320,390,820,1512]){
    const p=await host.browser.newPage({viewport:{width,height:740},reducedMotion:'reduce'})
    p.setDefaultTimeout(6500)
    let count=0, state=429
    await p.route('**/api/enquiry/',async route=>{
      if(route.request().method()==='GET')return route.fulfill({json:{enabled:true}})
      count++
      const payload=route.request().postDataJSON()
      assert.equal(payload.guest,input.guest)
      assert.equal(payload.email,input.email)
      assert.equal(payload.plans,input.plans)
      assert(payload.trip.includes('Ngorongoro'))
      await new Promise(resolve=>setTimeout(resolve,450))
      await route.fulfill({status:state,json:{code:state===202?'accepted':'error'}})
    })
    await p.goto(origin+'/safaris/')
    await p.waitForSelector('html[data-ready]')
    await p.locator('[data-name="Trip / Ngorongoro and Tarangire"]').click()
    await p.waitForSelector('html[data-ready]')
    await p.locator('#price .journey-cta').click()
    await p.getByRole('button',{name:'Send enquiry',exact:true}).waitFor()
    const button=p.locator('.submit')
    await button.click()
    assert.equal(count,0)
    for (const key of ['guest','email','plans'])await p.locator('[name='+key+']').fill(input[key])
    for(const [http,txt] of [[429,'Too many'],[503,'could not confirm'],[202,'accepted for delivery']]){
      state=http
      const before=count
      await button.click()
      await p.getByText('Sending…',{exact:true}).waitFor()
      assert(await button.isDisabled())
      await p.locator('form').evaluate(f=>f.requestSubmit())
      await p.locator('form [role=status]').filter({hasText:txt}).waitFor()
      assert.equal(count,before+1)
      const bounds=await p.locator('dialog[open]').evaluate(d=>[d.scrollWidth,d.clientWidth])
      assert(bounds[0]<=bounds[1]+1)
      await p.locator('form [role=status]').scrollIntoViewIfNeeded()
      await p.screenshot({path:'results/local/mock-'+width+'-'+http+'.png'})
    }
    assert(await button.isDisabled())
    await p.keyboard.press('Escape')
    await p.locator('#price .journey-cta').click()
    assert.equal(await p.locator('input[name=email]').inputValue(),'')
    await p.close()
    results.push({width,network:'mocked',states:[429,503,202],submissions:count})
  }
  store('results/local/forms.json',{bad:bad.status,disabled:disabled.status,results})
  console.log(results)
}finally{await host.close()}
