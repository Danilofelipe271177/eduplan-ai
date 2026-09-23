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
  const PORT = 4176;
  await new Promise(r=>server.listen(PORT,r));
  const browser = await chromium.launch();
  const out = path.join('_qa_screenshots','after');
  fs.mkdirSync(out,{recursive:true});
  async function shot(name, {dark=false, mobile=false, action}={}){
    const ctx = await browser.newContext({viewport: mobile?{width:390,height:844}:{width:1440,height:900}});
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e=>errors.push(String(e)));
    await page.addInitScript(([d])=>{ try{ localStorage.setItem('eduplan_theme', d?'dark':'light'); }catch(e){} }, [dark]);
    await page.goto(`http://127.0.0.1:${PORT}/`, {waitUntil:'networkidle', timeout:45000}).catch(()=>{});
    await page.waitForTimeout(2200);
    if(action){ try{ await action(page); await page.waitForTimeout(700);}catch(e){ errors.push('action:'+e.message);} }
    const info = await page.evaluate(()=>{
      const b = getComputedStyle(document.body);
      const btn = document.querySelector('button');
      return { font: b.fontFamily.split(',')[0], bg: b.backgroundColor, color: b.color, btnBg: btn?getComputedStyle(btn).backgroundColor:null };
    }).catch(()=>({}));
    await page.screenshot({path: path.join(out, name+'.png'), fullPage:false});
    console.log(name, JSON.stringify(info), errors.length?('ERR:'+errors.slice(0,2).join('|')):'OK');
    await ctx.close();
  }
  // Desktop light/dark
  await shot('explorer-light-desktop');
  await shot('explorer-dark-desktop', {dark:true});
  await shot('saved-light-desktop', { action: async (page)=>{ await page.getByRole('link',{name:/Planos|Salvos/i}).first().click().catch(()=>{}); } });
  await shot('novo-plano-light-desktop', { action: async (page)=>{ await page.getByRole('button',{name:/Novo|Criar/i}).first().click().catch(()=>{}); } });
  await shot('second-brain-light-desktop', { action: async (page)=>{ await page.getByRole('link',{name:/Mente|Brain/i}).first().click().catch(()=>{}); } });
  // Mobile
  await shot('explorer-light-mobile', {mobile:true});
  await shot('explorer-dark-mobile', {mobile:true, dark:true});
  // Modals
  await shot('modal-ai-settings-light', { action: async (page)=>{ await page.getByRole('button',{name:/IA Local/}).click().catch(()=>{}); } });
  await shot('modal-login-dark', {dark:true, action: async (page)=>{ await page.getByRole('button',{name:'Entrar', exact:true}).first().click().catch(()=>{}); } });
  await shot('modal-skill-light', { action: async (page)=>{ await page.getByText('Ver Detalhes').first().click().catch(()=>{}); } });
  // Print media check for LessonPlan
  try {
    const ctx = await browser.newContext({viewport:{width:1200,height:1600}});
    const page = await ctx.newPage();
    await page.goto(`http://127.0.0.1:${PORT}/`, {waitUntil:'networkidle', timeout:45000}).catch(()=>{});
    await page.waitForTimeout(2000);
    await page.emulateMedia({media:'print'});
    await page.screenshot({path: path.join(out,'print-explorer-check.png'), fullPage:false});
    console.log('print-explorer-check OK');
    await ctx.close();
  } catch(e){ console.log('print-check ERR', e.message); }
  await browser.close();
  server.close();
})().catch(e=>{console.error(e); process.exit(1);});
