const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { mkdtemp, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os'); const { join, resolve } = require('node:path');
const { spawn } = require('node:child_process'); const { randomUUID } = require('node:crypto'); const assert = require('node:assert/strict');
(async () => {
  const dir = await mkdtemp(join(tmpdir(),'babymia-upload-browser-')); const port=28000+Math.floor(Math.random()*1000); const base='http://127.0.0.1:'+port;
  let server, browser; let serverOutput='';
  async function start() {
    server=spawn(process.execPath,['server.mjs'],{cwd:resolve(__dirname,'..'),env:{...process.env,PORT:String(port),HOST:'127.0.0.1',DATA_DIR:dir,ANDROID_UPDATE_ENABLED:'false'},stdio:['ignore','pipe','pipe']});
    server.stdout.on('data',x=>serverOutput+=x);server.stderr.on('data',x=>serverOutput+=x);
    for(let i=0;i<100;i++){try{if((await fetch(base+'/api/status')).ok)return}catch{} await new Promise(r=>setTimeout(r,80));}throw Error(serverOutput);
  }
  async function stop(){if(server&&server.exitCode===null){server.kill();await new Promise(r=>server.once('exit',r));}}
  try {
    await start();
    const setup=await fetch(base+'/api/setup',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:JSON.stringify({mutationId:randomUUID(),babyName:'上传测试',birthDate:'2026-04-01',caregiverName:'测试',password:'local-test-pass'})});assert.equal(setup.status,201);
    const jpg=join(dir,'photo.jpg'),mp4=join(dir,'large.mp4');await writeFile(jpg,Buffer.from([255,216,255,1,2,3]));const video=Buffer.alloc(10*1024*1024,3);Buffer.from('ftypisom').copy(video,4);await writeFile(mp4,video);
    browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||undefined,headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
    // LAN HTTP does not expose randomUUID; uploads must generate valid IDs without it.
    await page.addInitScript(()=>{Object.defineProperty(Crypto.prototype,'randomUUID',{value:undefined,configurable:true})});
    await page.goto(base);await page.locator('#loginForm [name=password]').fill('local-test-pass');await page.locator('#loginForm button').click();await page.locator('#app').waitFor({state:'visible'});await page.locator('[data-view=album]').click();
    let fail=true;let rejected=0;
    await page.route('**/api/family-media/uploads/*',async route=>{const req=route.request();if(fail&&req.method()==='PUT'&&Number(req.headers()['upload-offset'])===8*1024*1024){rejected++;await route.abort('failed')}else await route.continue()});
    await page.locator('#familyMediaInput').setInputFiles([jpg,mp4]);await page.locator('#familyMediaDescription').fill('同一次上传的照片和视频');await page.locator('#albumComposerSave').click();
    await page.waitForFunction(()=>document.querySelector('#albumComposerSave').textContent==='继续上传');assert.equal(rejected,3);
    const cache=await page.evaluate(()=>JSON.parse(localStorage.getItem('babymia:album-uploads')));const pending=Object.values(cache).find(r=>!r.completed);assert(pending);
    let status=await page.request.get(base+'/api/family-media/uploads/'+pending.uploadId);assert.equal((await status.json()).offset,8*1024*1024);
    let list=await page.request.get(base+'/api/family-media');assert.equal((await list.json()).items.length,1);
    await stop();await start();fail=false;await page.reload();await page.locator('#app').waitFor({state:'visible'});await page.locator('[data-view=album]').click();
    const offsets=[];page.on('request',req=>{if(req.method()==='PUT'&&req.url().includes('/uploads/'))offsets.push(Number(req.headers()['upload-offset']))});
    await page.locator('#familyMediaInput').setInputFiles([jpg,mp4]);await page.locator('#familyMediaDescription').fill('同一次上传的照片和视频');await page.locator('#albumComposerSave').click();await page.locator('#albumComposer').waitFor({state:'hidden'});
    assert.deepEqual(offsets,[8*1024*1024]);list=await page.request.get(base+'/api/family-media');const items=(await list.json()).items;assert.equal(items.length,2);assert.equal(new Set(items.map(i=>i.batchId)).size,1);assert(items.every(i=>i.description==='同一次上传的照片和视频'));
    const saved=items.find(i=>i.kind==='video');const download=await page.request.get(base+saved.mediaUrl);assert((await download.body()).equals(video));
    const secondVideo=join(dir,'pause.mp4');const pauseData=Buffer.from(video);pauseData[pauseData.length-1]=8;await writeFile(secondVideo,pauseData);
    await page.locator('#familyMediaInput').setInputFiles(secondVideo);
    // Pause immediately, before the first chunk; retry must keep the selected file and publish once.
    await page.evaluate(()=>{document.querySelector('#albumComposerSave').click();document.querySelector('#albumComposerCancel').click()});
    await page.waitForFunction(()=>document.querySelector('#familyMediaUploadStatus').textContent.includes('上传已暂停'));
    assert.equal(await page.locator('#albumComposerSave').textContent(),'继续上传');
    await page.locator('#albumComposerSave').click();await page.locator('#albumComposer').waitFor({state:'hidden'});
    list=await page.request.get(base+'/api/family-media');assert.equal((await list.json()).items.length,3);
    const oversizedError=await page.evaluate(async()=>{const file=new File(['x'],'oversized.mp4');Object.defineProperty(file,'size',{value:2147483649});try{await BabyMiaUploads.upload(file,{request:()=>{throw Error('unexpected request')},signal:new AbortController().signal,onProgress:()=>{}})}catch(e){return e.message}});assert.match(oversizedError,/2 GB/);
    for(const width of [320,390,1280]){await page.setViewportSize({width,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
    assert.deepEqual(errors,[]);console.log('Upload browser checks passed: automatic retries, 8 MiB resume after server/page restart, batch grouping, byte-perfect video and HTTP UUID fallback');
  } finally {if(browser)await browser.close();await stop();await rm(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1});
