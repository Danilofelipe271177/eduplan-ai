const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const root = path.join(process.cwd(), 'public');
const mime = {'.html':'text/html','.css':'text/css','.js':'application/javascript','.jsx':'text/plain','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon'};
const server = http.createServer((req,res)=>{
  let p = decodeURIComponent(req.url.split('?')[0]);
  if(p==='/') p='/index.html';
  const fp = path.join(root, p);
  if(!fp.startsWith(root)){res.writeHead(403);return res.end();}
  fs.readFile(fp,(e,d)=>{
    if(e){
      if(p.startsWith('/api')){res.writeHead(200,{'Content-Type':'application/json'});return res.end('{}');}
      return fs.readFile(path.join(root,'index.html'),(e2,d2)=>{ if(e2){res.writeHead(404);return res.end('nf');} res.writeHead(200,{'Content-Type':'text/html'}); res.end(d2); });
    }
    res.writeHead(200,{'Content-Type': mime[path.extname(fp)]||'application/octet-stream'});
    res.end(d);
  });
});
(async()=>{
  await new Promise(r=>server.listen(4174,r));
  const browser = await chromium.launch();
  const out = path.join('_qa_screenshots','phase2');
  fs.mkdirSync(out,{recursive:true});
  async function shot(name, {dark=false, mobile=false}={}){
    const ctx = await browser.newContext({viewport: mobile?{width:390,height:844}:{width:1440,height:900}});
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e=>errors.push(String(e)));
    await page.addInitScript(([d])=>{ try{ localStorage.setItem('eduplan_theme', d?'dark':'light'); }catch(e){} }, [dark]);
    await page.goto('http://127.0.0.1:4174/', {waitUntil:'networkidle', timeout:45000}).catch(()=>{});
    await page.waitForTimeout(2500);
    await page.screenshot({path: path.join(out, name+'.png'), fullPage:false});
    // checa fonte e cor primária computada
    const info = await page.evaluate(()=>{
      const b = getComputedStyle(document.body);
      const btn = document.querySelector('button');
      return {
        font: b.fontFamily,
        bg: b.backgroundColor,
        color: b.color,
        htmlClass: document.documentElement.className,
        btnBg: btn ? getComputedStyle(btn).backgroundColor : null
      };
    }).catch(e=>({err:String(e)}));
    console.log(name, JSON.stringify(info), errors.length?('ERRORS:'+errors.slice(0,3).join(' | ')):'');
    await ctx.close();
  }
  await shot('explorer-light-desktop');
  await shot('explorer-dark-desktop', {dark:true});
  await shot('explorer-light-mobile', {mobile:true});
  await browser.close();
  server.close();
})().catch(e=>{console.error(e); process.exit(1);});
