// Helpers compartilhados do diagnóstico/download do Gemini Nano (Prompt API do Chrome).
// Uso: const G = require('./gemini-common');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn, execFileSync } = require('child_process');

const MIN_DISK_GB = 22;   // exigência documentada pelo Chrome para o download do modelo
const MIN_RAM_GB = 16;    // rota CPU (4 núcleos+)
const MIN_VRAM_MB = 4096; // rota GPU precisa de VRAM > 4 GB

function isWindows() {
  return process.platform === 'win32';
}

function chromeCandidates() {
  const list = [];
  if (isWindows()) {
    ['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'].forEach((key) => {
      const base = process.env[key];
      if (base) list.push(path.join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'));
    });
  } else if (process.platform === 'darwin') {
    list.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  } else {
    ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'].forEach((p) => list.push(p));
  }
  return list;
}

function findChrome() {
  return chromeCandidates().find((p) => fs.existsSync(p)) || null;
}

function ps(script) {
  try {
    return execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 15000,
    }).trim();
  } catch (err) {
    return null;
  }
}

function run(cmd, args) {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', windowsHide: true, timeout: 10000 }).trim();
  } catch (err) {
    return null;
  }
}

function chromeProductVersion(exe) {
  if (!exe || !isWindows()) return null;
  const out = ps(`(Get-Item -LiteralPath '${exe.replace(/'/g, "''")}').VersionInfo.ProductVersion`);
  return out || null;
}

function gpuInfo() {
  const smi = run('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits']);
  if (smi) {
    const line = smi.split(/\r?\n/)[0] || '';
    const parts = line.split(',').map((s) => s.trim());
    const vramMb = parts.length > 1 && /^\d+$/.test(parts[1]) ? Number(parts[1]) : null;
    return { name: parts[0] || 'GPU', vramMb, source: 'nvidia-smi' };
  }
  const wmi = ps('Get-CimInstance Win32_VideoController | ForEach-Object { $_.Name + "|" + $_.AdapterRAM }');
  if (wmi) {
    const line = wmi.split(/\r?\n/)[0] || '';
    const [name, raw] = line.split('|');
    let vramMb = null;
    if (raw && /^\d+$/.test(raw.trim())) vramMb = Math.round(Number(raw.trim()) / (1024 * 1024));
    return { name: name || 'GPU', vramMb, source: 'WMI (AdapterRAM pode reportar 4294967295 em GPUs >= 4 GB)' };
  }
  return { name: null, vramMb: null, source: 'indisponível' };
}

function firstExisting(target) {
  let p = path.resolve(target);
  // eslint-disable-next-line no-constant-condition
  while (true) {
    if (fs.existsSync(p)) return p;
    const parent = path.dirname(p);
    if (parent === p) return null;
    p = parent;
  }
}

function diskFreeGb(target) {
  try {
    const probe = firstExisting(target || os.homedir());
    if (!probe || typeof fs.statfsSync !== 'function') return null;
    const s = fs.statfsSync(probe);
    return Math.round((s.bavail * s.bsize) / 1024 ** 3 * 10) / 10;
  } catch (err) {
    return null;
  }
}

function hardwareFacts() {
  const chromePath = findChrome();
  const userDataDefault = isWindows()
    ? path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'User Data')
    : null;
  const diskProbe = userDataDefault && fs.existsSync(userDataDefault) ? userDataDefault : os.homedir();
  return {
    platform: `${process.platform} ${os.release()}`,
    chromePath,
    chromeVersion: chromeProductVersion(chromePath),
    chromeUserDataDefault: userDataDefault && fs.existsSync(userDataDefault) ? userDataDefault : null,
    ramTotalGb: Math.round(os.totalmem() / 1024 ** 3 * 10) / 10,
    ramFreeGb: Math.round(os.freemem() / 1024 ** 3 * 10) / 10,
    diskPath: diskProbe,
    diskFreeGb: diskFreeGb(diskProbe),
    gpu: gpuInfo(),
  };
}

// Decisão: o veredito do próprio Chrome (availability) manda; hardware é diagnóstico.
function decideAction({ hasApi, availability, facts }) {
  const notes = [];
  const hardwareBlockers = [];
  if (facts.diskFreeGb !== null && facts.diskFreeGb < MIN_DISK_GB) {
    hardwareBlockers.push(`disco livre ${facts.diskFreeGb} GB < ${MIN_DISK_GB} GB (exigência do Chrome)`);
  }
  const ramOk = facts.ramTotalGb >= MIN_RAM_GB;
  const vramMb = facts.gpu && facts.gpu.vramMb;
  const vramOk = typeof vramMb === 'number' && vramMb > MIN_VRAM_MB;
  if (!ramOk && !vramOk) {
    const vramText = typeof vramMb === 'number' ? `${vramMb} MB` : 'desconhecida';
    hardwareBlockers.push(`RAM ${facts.ramTotalGb} GB < ${MIN_RAM_GB} GB e VRAM ${vramText} não > ${MIN_VRAM_MB} MB`);
  }
  if (typeof vramMb === 'number' && vramMb > 0 && vramMb <= MIN_VRAM_MB) {
    notes.push(`VRAM ${vramMb} MB não é > ${MIN_VRAM_MB} MB (rota GPU descartada; rota CPU usada se RAM >= ${MIN_RAM_GB} GB)`);
  }

  if (!hasApi) {
    return { action: 'skip', reason: 'window.LanguageModel ausente — Prompt API não exposta nesta origem/versão do Chrome.', hardwareBlockers, notes };
  }
  if (availability === 'available') {
    return { action: 'validate-existing', reason: 'availability() = available (modelo já presente no perfil de teste).', hardwareBlockers, notes };
  }
  if (availability === 'downloadable' || availability === 'downloading') {
    return { action: 'download', reason: `availability() = ${availability} — download pode ser disparado.`, hardwareBlockers, notes };
  }
  return {
    action: 'skip',
    reason: `availability() = ${availability || 'desconhecido'} — Chrome não oferece o modelo aqui.`,
    hardwareBlockers,
    notes,
  };
}

async function walkSizes(dir, { maxDepth = 4, prefix = '', out = new Map(), currentDepth = 0 } = {}) {
  if (currentDepth > maxDepth) return out;
  let entries;
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch (err) {
    return out;
  }
  for (const entry of entries) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      let size = 0;
      try {
        size = await dirSize(abs, maxDepth + 4);
      } catch (err) { /* noop */ }
      out.set(`${rel}/`, size);
      await walkSizes(abs, { maxDepth, prefix: rel, out, currentDepth: currentDepth + 1 });
    } else if (entry.isFile()) {
      try {
        const st = await fs.promises.stat(abs);
        out.set(rel, st.size);
      } catch (err) { /* noop */ }
    }
  }
  return out;
}

async function dirSize(dir, maxDepth = 8, depth = 0) {
  if (depth > maxDepth) return 0;
  let entries;
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch (err) {
    return 0;
  }
  let total = 0;
  for (const entry of entries) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) total += await dirSize(abs, maxDepth, depth + 1);
    else if (entry.isFile()) {
      try {
        const st = await fs.promises.stat(abs);
        total += st.size;
      } catch (err) { /* noop */ }
    }
  }
  return total;
}

const MODEL_DIR_RE = /OptimizationGuideOnDeviceModel|OnDeviceModel|GeminiNano|optimization_guide_model_store/i;

function modelArtifacts(snapshot) {
  const hits = [];
  for (const [key, size] of snapshot.entries()) {
    if (MODEL_DIR_RE.test(key)) hits.push({ path: key, bytes: size });
  }
  return hits.sort((a, b) => b.bytes - a.bytes);
}

function diffSnapshots(before, after) {
  const grown = [];
  for (const [key, size] of after.entries()) {
    const prev = before.get(key);
    if (prev === undefined || size > prev) grown.push({ path: key, before: prev || 0, after: size, delta: size - (prev || 0) });
  }
  return grown.sort((a, b) => b.delta - a.delta).slice(0, 15);
}

function writeReport(name, data) {
  const dir = path.join('_qa_screenshots', 'reports');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name);
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
  return file;
}

function makeLogger() {
  const failures = [];
  return {
    failures,
    ok(label, cond, detail) {
      console.log(`${cond ? 'PASS ' : 'FAIL '}${label}${detail !== undefined ? ' :: ' + detail : ''}`);
      if (!cond) failures.push(label);
      return cond;
    },
    skip(label, detail) {
      console.log(`SKIP ${label}${detail ? ' :: ' + detail : ''}`);
    },
    info(msg) {
      console.log(`INFO ${msg}`);
    },
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForJson(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
      lastError = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastError = err;
    }
    await sleep(250);
  }
  throw new Error(`Timeout esperando ${url}: ${lastError ? lastError.message : 'sem resposta'}`);
}

async function launchChrome({ chromePath, profileDir, url, port, headless = false }) {
  if (!chromePath) throw new Error('Chrome não encontrado.');
  const args = [
    `--user-data-dir=${profileDir}`,
    `--remote-debugging-port=${port}`,
    '--remote-allow-origins=*',
    '--no-first-run',
    '--no-default-browser-check',
  ];
  if (headless) args.push('--headless=new');
  args.push(url);
  const proc = spawn(chromePath, args, { stdio: 'ignore', windowsHide: false });
  const version = await waitForJson(`http://127.0.0.1:${port}/json/version`, 20000);
  return { proc, version };
}

async function stopChrome(proc) {
  if (!proc) return;
  try {
    if (isWindows()) {
      execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
        timeout: 10000,
      });
    } else {
      proc.kill('SIGTERM');
    }
  } catch (err) { /* já saiu */ }
}

// Servidor estático mínimo (mesma ideia do qa_skill_dropdown.js).
function startServer(root) {
  const mime = {
    '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
    '.jsx': 'text/plain', '.json': 'application/json', '.png': 'image/png',
    '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  };
  const harness = fs.readFileSync(path.join(__dirname, 'gemini-harness.html'), 'utf8');
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/__gemini_harness.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(harness);
    }
    if (p === '/') p = '/index.html';
    const fp = path.join(root, p);
    if (!fp.startsWith(path.resolve(root))) { res.writeHead(403); return res.end(); }
    fs.readFile(fp, (err, data) => {
      if (err) {
        if (p.startsWith('/api')) { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{}'); }
        res.writeHead(404); return res.end('nf');
      }
      res.writeHead(200, { 'Content-Type': mime[path.extname(fp)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, port, origin: `http://127.0.0.1:${port}` });
    });
  });
}

module.exports = {
  MIN_DISK_GB,
  MIN_RAM_GB,
  MIN_VRAM_MB,
  isWindows,
  findChrome,
  chromeProductVersion,
  hardwareFacts,
  decideAction,
  walkSizes,
  dirSize,
  modelArtifacts,
  diffSnapshots,
  writeReport,
  makeLogger,
  sleep,
  waitForJson,
  launchChrome,
  stopChrome,
  startServer,
};
