// The interface's small pictures are drawn many to a sheet and read back from the graphics card
// together (web/v02/weekend/ui-art.js). Each must still be exactly the picture the card drew,
// whatever its place on the sheet, be drawn only once, and survive the loss of the graphics context.
// Pictures in view come first, in one reading, without waiting for the hidden ones.
import assert from 'node:assert/strict';
import {launchBrowser} from './browser.mjs';
import {serve} from './serve.mjs';
import {ASSETS} from '../web/v02/library/catalog.js';
import {CAST} from '../web/v02/residents/roster.js';

const server=await serve(),browser=await launchBrowser();
const root='http://127.0.0.1:'+server.address().port+'/v2/';
const errors=[];
// More than one sheet's worth, of every kind of picture.
const ids=[...ASSETS.map(a=>a.id).filter((_,i)=>i%8===0),...CAST.slice(0,3),'resource-water','resource-seasoned','craft-icon-hoe'];
// An empty page that can load the game's modules, with the import map the game itself is served.
// The menu and the game both draw a village, and under software rendering every read from the
// graphics card would wait minutes for that.
const importMap=(await (await fetch(root)).text()).match(/<script type="importmap">[\s\S]*?<\/script>/)[0];
const few=ids.slice(0,10),lostLater=ids.slice(10,18),lostAtOnce=ids.slice(18,26),crowd=ids.slice(26);
assert(crowd.length>48,'the crowd of pictures should need more than one sheet');
// In view: eight pictures on the page, asked for after fifty hidden ones, and one frame used again.
const inView=ids.slice(0,8),behind=ids.slice(8,58),reused=ids[58];
assert(behind.length===50&&reused,'the pictures behind should overfill a sheet with those in view');

async function open(){
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='warning'&&message.text().includes('UI illustration'))errors.push(message.text());});
  page.setDefaultTimeout(120000);
  // Watch the graphics card from outside: which canvases draw, how many pictures were copied to a
  // sheet, and a way to lose the context at the very moment a sheet is read back.
  await page.addInitScript(()=>{
    const watch=window.__art={canvases:[],copies:0,reads:[],lulls:0,shortTurns:false,loseOnRead:false};
    const getContext=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...rest){
      const context=getContext.call(this,kind,...rest);
      if(context&&kind==='webgl2'&&!watch.canvases.includes(this))watch.canvases.push(this);
      return context;
    };
    const small=gl=>gl.canvas.width===192&&gl.canvas.height===144;
    const copy=WebGL2RenderingContext.prototype.copyTexSubImage2D;
    WebGL2RenderingContext.prototype.copyTexSubImage2D=function(...args){
      if(small(this))watch.copies++;
      return copy.apply(this,args);
    };
    const read=WebGL2RenderingContext.prototype.readPixels;
    WebGL2RenderingContext.prototype.readPixels=function(...args){
      if(small(this)){
        // How many pictures had been copied to a sheet at each reading.
        watch.reads.push(watch.copies);
        if(watch.loseOnRead){watch.loseOnRead=false;this.getExtension('WEBGL_lose_context').loseContext();}
      }
      return read.apply(this,args);
    };
    // Idle turns as short as a busy game leaves them, so that a handful of pictures takes several.
    const idle=window.requestIdleCallback;
    window.requestIdleCallback=(turn,options)=>idle.call(window,deadline=>turn(watch.shortTurns?
      {didTimeout:deadline.didTimeout,timeRemaining:()=>Math.min(2,deadline.timeRemaining())}:deadline),options);
    // The wait for a lull before a sheet with room left is read.
    const later=window.setTimeout;
    window.setTimeout=function(turn,...rest){
      if(turn?.name==='schedule')watch.lulls++;
      return later.call(window,turn,...rest);
    };
    watch.small=()=>watch.canvases.filter(canvas=>canvas.width===192&&canvas.height===144);
    watch.until=async(test,what)=>{
      for(const start=performance.now();!test();){
        if(performance.now()-start>60000)throw new Error('timed out waiting for '+what);
        await new Promise(resolve=>setTimeout(resolve,1));
      }
    };
  });
  await page.route('**/v2/pictures-only.html',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><title>Pictures</title>${importMap}<body></body>`}));
  await page.goto(root+'pictures-only.html');
  return page;
}

try {
  // Asked for one at a time and in view, a picture is alone on its sheet, and the picture's own
  // canvas still holds it: the browser's reading of that canvas says what the picture should be.
  const single=await open();
  const alone=new Map(await single.evaluate(async ids=>{
    const {illustrate}=await import('/v2/ui-art.js'),watch=window.__art,out=[];
    for(const id of ids){
      const img=new Image();document.body.append(img);illustrate(img,id);
      await watch.until(()=>img.classList.contains('ready'),id);
      const canvases=watch.small();
      out.push([id,img.src,canvases.length===1&&canvases[0].toDataURL('image/png')]);
    }
    return out;
  },ids).then(list=>list.map(([id,src,drawn])=>{
    assert(src.startsWith('data:image/png;base64,')&&src.length>400,`${id} came out empty`);
    assert.equal(src,drawn,`${id} is not the picture that the graphics card drew`);
    return [id,src];
  })));
  assert(new Set(alone.values()).size>ids.length*.8,'the pictures should not all look alike');
  await single.close();

  const page=await open();
  const result=await page.evaluate(async({few,crowd,lostLater,lostAtOnce})=>{
    const {illustrate}=await import('/v2/ui-art.js'),watch=window.__art;
    // Out of sight, so that nothing hurries the sheet: it is read when full, or after a lull.
    const box=document.createElement('div');box.hidden=true;document.body.append(box);
    const ask=id=>{const img=new Image();box.append(img);illustrate(img,id);return img;};
    const ready=imgs=>watch.until(()=>imgs.every(img=>img.classList.contains('ready')),'pictures');
    const out={},before=watch.copies;

    // A picture asked for again while it waits on the sheet is not drawn again.
    const first=few.map(ask);
    await watch.until(()=>watch.copies>before,'the first drawing');
    out.waiting=!first[0].classList.contains('ready');
    const again=ask(few[0]);
    await ready([...first,again]);
    out.few=first.map(img=>img.src);out.again=again.src;out.fewDrawn=watch.copies-before;

    // More than a sheet holds, some asked for twice in one go.
    const many=crowd.map(ask),twice=crowd.filter((_,i)=>i%7===0).map(ask);
    await ready([...many,...twice]);
    out.crowd=many.map(img=>img.src);out.twice=twice.map(img=>img.src);out.crowdDrawn=watch.copies-before-out.fewDrawn;
    out.renderers=watch.small().length;

    // The context is lost, and is back again, while pictures wait on the sheet: nothing says so
    // at the time the sheet would be read, yet the sheet is gone.
    const mark=watch.copies,later=lostLater.map(ask);
    await watch.until(()=>watch.copies>mark,'a drawing to lose');
    const canvas=watch.small()[0],lose=canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    const event=name=>new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('no '+name)),30000);
      canvas.addEventListener(name,()=>{clearTimeout(timer);resolve();},{once:true});
    });
    const lost=event('webglcontextlost'),restored=event('webglcontextrestored');
    lose.loseContext();await lost;
    // A context may be restored only once its loss has been announced to everyone.
    await new Promise(resolve=>setTimeout(resolve));
    lose.restoreContext();await restored;
    out.lostWhileWaiting=!later.some(img=>img.classList.contains('ready'));
    await ready(later);
    out.lostLater=later.map(img=>img.src);out.renderersAfterLoss=watch.small().length;

    // The context is lost at the very moment the sheet is read back.
    watch.loseOnRead=true;
    const atOnce=lostAtOnce.map(ask);
    await ready(atOnce);
    out.lostAtOnce=atOnce.map(img=>img.src);out.renderersAfterSecondLoss=watch.small().length;out.lostOnRead=!watch.loseOnRead;
    return out;
  },{few,crowd,lostLater,lostAtOnce});

  await page.close();

  // In view. Hidden catalogue entries were asked for first and would fill a sheet, yet the pictures
  // on the page are drawn first and read as soon as the last of them is drawn: once, with no lull
  // and without waiting for the sheet to fill.
  const view=await open();
  const seen=await view.evaluate(async({inView,behind,reused})=>{
    const {illustrate}=await import('/v2/ui-art.js'),watch=window.__art;
    watch.shortTurns=true;
    const box=document.createElement('div');box.hidden=true;document.body.append(box);
    const ask=(id,parent)=>{const img=new Image();parent.append(img);illustrate(img,id);return img;};
    const back=behind.map(id=>ask(id,box)),front=inView.map(id=>ask(id,document.body));
    await watch.until(()=>front.every(img=>img.classList.contains('ready')),'the pictures in view');
    const out={reads:[...watch.reads],lulls:watch.lulls,front:front.map(img=>img.src),backShown:back.filter(img=>img.classList.contains('ready')).length};
    await watch.until(()=>back.every(img=>img.classList.contains('ready')),'the pictures behind');
    out.back=back.map(img=>img.src);out.allReads=watch.reads.length;out.drawn=watch.copies;
    // A frame in view that showed one thing and is asked to show another, not yet drawn.
    const frame=front[0],reads=watch.reads.length,lulls=watch.lulls;
    illustrate(frame,reused);
    out.stale=frame.classList.contains('ready')||frame.hasAttribute('src');
    await watch.until(()=>frame.classList.contains('ready'),'the frame used again');
    out.reused=frame.src;out.reusedReads=watch.reads.length-reads;out.reusedLulls=watch.lulls-lulls;
    // And back to what it showed before, which is kept.
    illustrate(frame,inView[0]);out.backAgain=frame.classList.contains('ready')&&frame.src;
    return out;
  },{inView,behind,reused});

  const same=(got,wanted,what)=>wanted.forEach((id,i)=>assert.equal(got[i],alone.get(id),`${id} ${what}`));
  same(seen.front,inView,'changed when drawn first for the page');
  assert.equal(seen.reads.length,1,`the pictures in view should come in one reading, not ${seen.reads.length}`);
  assert(seen.reads[0]>=inView.length&&seen.reads[0]<48,`the pictures in view waited for a full sheet (${seen.reads[0]} pictures drawn)`);
  assert.equal(seen.lulls,0,'the pictures in view waited for a lull');
  assert(seen.backShown<behind.length,'hidden pictures came before those in view');
  same(seen.back,behind,'changed when drawn behind the pictures in view');
  assert.equal(seen.drawn,inView.length+behind.length,'every picture is drawn once');
  assert(seen.allReads<=3,`${seen.allReads} readings for ${seen.drawn} pictures`);
  assert(!seen.stale,'a frame used again goes on showing its old picture');
  assert.equal(seen.reused,alone.get(reused),'a frame used again shows the wrong picture');
  assert.equal(seen.reusedReads,1);
  assert.equal(seen.reusedLulls,0,'a frame used again in view waited for a lull');
  assert.equal(seen.backAgain,alone.get(inView[0]),'a picture already drawn is shown at once');
  assert(result.waiting,'the first picture was shown before the sheet was read');
  same(result.few,few,'changed when drawn among a few others');
  assert.equal(result.again,alone.get(few[0]),'a picture asked for again while on the sheet came out wrong');
  assert.equal(result.fewDrawn,few.length,'a picture asked for again while on the sheet was drawn twice');
  same(result.crowd,crowd,'changed with its place on a full sheet');
  same(result.twice,crowd.filter((_,i)=>i%7===0),'came out wrong when asked for twice');
  assert.equal(result.crowdDrawn,crowd.length,'every picture of the crowd should be drawn once');
  assert.equal(result.renderers,1,'the pictures share one renderer');
  assert(result.lostWhileWaiting,'the context should be lost while pictures wait on the sheet');
  same(result.lostLater,lostLater,'was spoilt by losing the graphics context while it waited');
  assert.equal(result.renderersAfterLoss,2,'a lost context is replaced by a new renderer');
  assert(result.lostOnRead,'the context should be lost as the sheet is read');
  same(result.lostAtOnce,lostAtOnce,'was spoilt by losing the graphics context as the sheet was read');
  assert.equal(result.renderersAfterSecondLoss,3,'a context lost while reading is replaced too');
  assert.deepEqual(errors,[]);
  console.log(`PASS interface pictures: ${ids.length} pictures are what the card drew, alone or ${crowd.length} to a batch, each drawn once, those in view first and in one reading, and come back after the context is lost while waiting or while being read`);
} finally {
  await browser.close();server.close();
}
