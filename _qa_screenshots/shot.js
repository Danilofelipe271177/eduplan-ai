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
      // SPA/API fallback silencioso
      if(p.startsWith('/api')){res.writeHead(200,{'Content-Type':'application/json'});return res.end('{}');}
      const idx = path.join(root,'index.html');
      return fs.readFile(idx,(e2,d2)=>{ if(e2){res.writeHead(404);return res.end('nf');} res.writeHead(200,{'Content-Type':'text/html'}); res.end(d2); });
    }
    res.writeHead(200,{'Content-Type': mime[path.extname(fp)]||'application/octet-stream'});
    res.end(d);
  });
});
(async()=>{
  await new Promise(r=>server.listen(4173,r));
  const browser = await chromium.launch();
  const out = path.join('_qa_screenshots','before');
  async function shot(name, {dark=false, mobile=false}={}){
    const ctx = await browser.newContext({viewport: mobile?{width:390,height:844}:{width:1440,height:900}});
    const page = await ctx.newPage();
    await page.addInitScript(([d])=>{ try{ localStorage.setItem('eduplan_theme', d?'dark':'light'); }catch(e){} }, [dark]);
    await page.goto('http://127.0.0.1:4173/', {waitUntil:'networkidle', timeout:45000}).catch(()=>{});
    await page.waitForTimeout(2500);
    await page.screenshot({path: path.join(out, name+'.png'), fullPage:false});
    await ctx.close();
    console.log('ok', name);
  }
  await shot('explorer-light-desktop');
  await shot('explorer-dark-desktop', {dark:true});
  await shot('explorer-light-mobile', {mobile:true});
  // navega para Meus Planos se possível
  const ctx = await browser.newContext({viewport:{width:1440,height:900}});
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4173/', {waitUntil:'networkidle', timeout:45000}).catch(()=>{});
  await page.waitForTimeout(2000);
  try {
    await page.getByText('Meus Planos', {exact:false}).first().click({timeout:5000});
    await page.waitForTimeout(1500);
    await page.screenshot({path: path.join(out,'saved-plans-light-desktop.png')});
    console.log('ok saved-plans');
  } catch(e){ console.log('skip saved', e.message); }
  await ctx.close();
  await browser.close();
  server.close();
})().catch(e=>{console.error(e); process.exit(1);});
