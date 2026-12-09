const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {mkdtemp,rm,mkdir}=require('node:fs/promises');const {tmpdir}=require('node:os');const {join,resolve}=require('node:path');const {spawn}=require('node:child_process');const {randomUUID}=require('node:crypto');const assert=require('node:assert/strict');
(async()=>{
 const dir=await mkdtemp(join(tmpdir(),'babymia-ui-refresh-'));const port=26000+Math.floor(Math.random()*1000);const base='http://127.0.0.1:'+port;
 const server=spawn(process.execPath,['server.mjs'],{cwd:resolve(__dirname,'..'),env:{...process.env,PORT:String(port),HOST:'127.0.0.1',DATA_DIR:dir,ANDROID_UPDATE_ENABLED:'false'},stdio:'ignore'});let browser;
 try{
  let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(base+'/api/status')).ok}catch{}if(ready)break;await new Promise(r=>setTimeout(r,100));}assert(ready);
  const response=await fetch(base+'/api/setup',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:JSON.stringify({mutationId:randomUUID(),babyName:'界面测试',birthDate:'2026-04-01',caregiverName:'测试',password:'local-test-pass'})});assert.equal(response.status,201);
  browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||undefined,headless:true});
  const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'America/Los_Angeles'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/videos',route=>route.fulfill({json:{videos:Array.from({length:227},(_,i)=>({id:'video-'+i,title:'Song '+(i+1),stream:'/fixture.mp4',size_bytes:1234567})),directory_hint:'test/videos'}}));
  await page.addInitScript(()=>{
   localStorage.setItem('babymia:companion-progress',JSON.stringify({last:'video',video:{id:'video-1',time:42}}));localStorage.setItem('babymia:video-mode','single');
   Object.defineProperty(HTMLMediaElement.prototype,'src',{get(){return this._src||''},set(value){this._src=value}});Object.defineProperty(HTMLMediaElement.prototype,'duration',{get(){return 120}});
   HTMLMediaElement.prototype.load=function(){setTimeout(()=>this.dispatchEvent(new Event('loadedmetadata')),0)};HTMLMediaElement.prototype.play=function(){this.dispatchEvent(new Event('playing'));return Promise.resolve()};HTMLMediaElement.prototype.pause=function(){this.dispatchEvent(new Event('pause'))};
  });
  await page.goto(base);await page.locator('#loginForm').waitFor({state:'visible'});await page.locator('#loginForm [name=password]').fill('local-test-pass');await page.locator('#loginForm button').click();await page.locator('#app').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('#videoSelect').options.length===227);await page.waitForFunction(()=>document.querySelector('#videoPlayer').currentTime===42);
  await page.locator('#themeToggle').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');await page.locator('#themeToggle').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
  await page.locator('#caregiverChip').click();await page.locator('[data-caregiver-preset="爸爸"]').click();await page.waitForFunction(()=>document.querySelector('#caregiverChipName').textContent.includes('爸爸'));
  await page.locator('#quickActions [data-type=sleep]').click();await page.waitForFunction(()=>document.querySelector('#quickActions [data-type=sleep]').classList.contains('is-active'));
  await page.locator('[data-view=history]').click();await page.locator('[data-history-filter=sleep]').click();assert.match(await page.locator('#historyList').innerText(),/睡眠/);assert(await page.locator('#activeStrip').isVisible());
  await page.locator('[data-view=companion]').click();await page.locator('[data-companion-go=video]').click();assert.equal(await page.locator('#videoPlaybackMode').inputValue(),'single');assert(await page.locator('#videoPlayer').evaluate(v=>v.loop));assert.equal(await page.locator('#videoList').isVisible(),false);
  await page.locator('#videoNext').click();assert.equal(await page.locator('#videoSelect').inputValue(),'2');await page.locator('#videoPrev').click();assert.equal(await page.locator('#videoSelect').inputValue(),'1');
  await page.evaluate(()=>{const v=document.querySelector('#videoPlayer');v.currentTime=120;v.dispatchEvent(new Event('ended'))});assert.equal(await page.locator('#videoPlayer').evaluate(v=>v.currentTime),0);assert.equal(await page.locator('#videoSelect').inputValue(),'1');
  await page.evaluate(()=>{const v=document.querySelector('#videoPlayer');v.currentTime=35;v.dispatchEvent(new Event('pause'))});assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('babymia_companion_resume')).time),35);
  await page.locator('[data-companion-page=video] [data-companion-go=hub]').click();await page.locator('[data-companion-go=stories]').click();assert(await page.locator('#storySegments').isVisible());await page.locator('#storyNext').click();assert.match(await page.locator('#storyCount').innerText(),/^2 /);
  await page.locator('[data-view=album]').click();assert(await page.locator('#familyMediaInput').count());
  await page.locator('[data-view=health]').click();await page.locator('[data-health-tab=food]').click();assert(await page.locator('#foodCalGrid').isVisible());await page.locator('[data-health-add=food]').click();assert(await page.locator('#healthDialog').isVisible());
  const day=new Date(Date.now()-2*86400000).toISOString().slice(0,10);await page.locator('#foodForm [name=food_name]').fill('南瓜小米粥');await page.locator('#foodForm [name=start]').fill(day+'T12:30');await page.locator('#foodForm [name=amount_text]').fill('50 g');await page.locator('#foodForm button.primary').click();await page.locator('#healthDialog').waitFor({state:'hidden'});
  const recorded=await page.request.get(base+'/api/state');const food=(await recorded.json()).health.food.find(e=>e.details.food_name==='南瓜小米粥');assert(food);assert.equal(food.start_at,new Date(day+'T12:30:00+08:00').toISOString());await page.locator('.food-cal-cell').filter({hasText:'南瓜小米粥'}).click();assert.match(await page.locator('#foodDayDetail').innerText(),/50 g/);
  // API records arrive newest-first; calendar pills and day details must both run earliest-first.
  for(const [time,name] of [['15:45','下午米粉'],['10:10','上午米粉猪肉泥']]){const response=await page.request.post(base+'/api/events',{headers:{origin:base},data:{mutationId:randomUUID(),type:'food',start_at:new Date(day+'T'+time+':00+08:00').toISOString(),end_at:null,details:{food_name:name},note:''}});assert.equal(response.status(),201);}
  await page.reload();await page.locator('#app').waitFor({state:'visible'});await page.locator('[data-view=health]').click();await page.locator('[data-health-tab=food]').click();
  const foodCell=page.locator('.food-cal-cell').filter({hasText:'上午米粉猪肉泥'});await foodCell.waitFor();await foodCell.click();
  assert.deepEqual(await foodCell.locator('.food-cal-pill').allTextContents(),['上午米粉猪肉泥','南瓜小米粥','下午米粉']);
  const detailText=await page.locator('#foodDayDetail').innerText();assert(detailText.indexOf('上午米粉猪肉泥')<detailText.indexOf('南瓜小米粥'));assert(detailText.indexOf('南瓜小米粥')<detailText.indexOf('下午米粉'));
  assert(detailText.indexOf('10:10')<detailText.indexOf('12:30'));assert(detailText.indexOf('12:30')<detailText.indexOf('15:45'));
  for(const width of [320,390,1280]){await page.setViewportSize({width,height:900});for(const view of ['home','history','album','companion','health','settings']){await page.locator('[data-view='+view+']').click();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),view+' fits '+width);}}
  await page.locator('[data-theme-choice=dark]').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');await page.locator('[data-theme-choice=light]').click();
  if(process.env.SCREENSHOT_DIR){await mkdir(process.env.SCREENSHOT_DIR,{recursive:true});await page.setViewportSize({width:390,height:844});await page.locator('[data-view=home]').click();await page.locator('#toast').evaluate(e=>e.style.display='none');await page.screenshot({path:join(process.env.SCREENSHOT_DIR,'home.png'),fullPage:true});}
  assert.deepEqual(errors,[]);console.log('Updated UI browser checks passed');
 }finally{if(browser)await browser.close();server.kill();await new Promise(r=>{if(server.exitCode!==null)return r();server.once('exit',r);setTimeout(r,2000)});await rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
