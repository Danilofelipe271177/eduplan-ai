// EduPlan AI - Upload do professor (Fase 2, spec §4.8)
//
// Cliente HTTP do material de apoio: upload assincrono (202 + job), polling do
// job e indice de materiais. Script classico do app (define window.UploadApi) e
// tambem importavel pelo Jest via module.exports — mesma forma de
// app/static/js/utils/plan-date.js.
//
// Base URL: window.EDUPLAN_UPLOAD_API quando definido (dev/harness);
// '' (same-origin) em localhost; host do Fly em producao.

const FLY_URL = 'https://bncc-eduplan-ai.fly.dev';
const HOSTS_LOCAIS = ['localhost', '127.0.0.1', '0.0.0.0', '[::1]', '::1'];
const INTERVALO_POLL_MS = 1000;
const STATUS_FINAIS = ['done', 'error', 'interrupted'];

function _semBarraFinal(valor) {
  return String(valor || '').replace(/\/+$/, '');
}

function base(hostname, devBase) {
  const override = (typeof window !== 'undefined' && window.EDUPLAN_UPLOAD_API) || '';
  if (override) return _semBarraFinal(override);
  const host = hostname !== undefined
    ? hostname
    : (typeof window !== 'undefined' && window.location ? window.location.hostname : '');
  if (HOSTS_LOCAIS.indexOf(host) !== -1) return _semBarraFinal(devBase || '');
  return FLY_URL;
}

function _url(caminho) {
  return base() + caminho;
}

function _headers(token, extra) {
  const h = Object.assign({}, extra || {});
  if (token) h['Authorization'] = 'Bearer ' + token;
  return h;
}

async function _json(resposta) {
  let corpo = null;
  try {
    corpo = await resposta.json();
  } catch (erro) {
    corpo = null;
  }
  if (!resposta.ok) {
    const erro = new Error(
      (corpo && corpo.message) || ('HTTP ' + resposta.status)
    );
    erro.code = (corpo && corpo.code) || 'http_' + resposta.status;
    erro.status = resposta.status;
    erro.payload = corpo;
    throw erro;
  }
  return corpo || {};
}

// --- Upload (multipart) com progresso de bytes via XHR ---

function upload(arquivo, opcoes) {
  const { token, nome, onProgress, docType } = opcoes || {};
  const url = _url('/api/documents/upload');
  const form = new FormData();
  form.append('file', arquivo, nome || (arquivo && arquivo.name) || 'documento.pdf');
  if (docType) form.append('doc_type', docType);

  if (typeof XMLHttpRequest === 'undefined') {
    // Sem XHR (ex.: teste de Node): segue sem progresso de bytes.
    return fetch(url, { method: 'POST', headers: _headers(token), body: form }).then(_json);
  }
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    const cabecalhos = _headers(token);
    Object.keys(cabecalhos).forEach((k) => xhr.setRequestHeader(k, cabecalhos[k]));
    if (onProgress && xhr.upload) {
      xhr.upload.onprogress = (evento) => {
        if (!evento || !evento.lengthComputable) return;
        onProgress({ pct: Math.round((evento.loaded / evento.total) * 100), loaded: evento.loaded, total: evento.total });
      };
    }
    xhr.onload = () => {
      let corpo = null;
      try {
        corpo = JSON.parse(xhr.responseText || '{}');
      } catch (erro) {
        corpo = null;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(corpo || {});
        return;
      }
      const erro = new Error((corpo && corpo.message) || ('HTTP ' + xhr.status));
      erro.code = (corpo && corpo.code) || 'http_' + xhr.status;
      erro.status = xhr.status;
      erro.payload = corpo;
      reject(erro);
    };
    xhr.onerror = () => {
      const erro = new Error('falha de rede no upload');
      erro.code = 'rede';
      reject(erro);
    };
    xhr.send(form);
  });
}

// --- Polling do job (1 s) ---

function _espera(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function poll(jobId, opcoes) {
  const { token, onTick, intervaloMs } = opcoes || {};
  const intervalo = intervaloMs === undefined ? INTERVALO_POLL_MS : intervaloMs;
  // O job termina sozinho: o laco so para em status final (ou erro HTTP).
  for (;;) {
    const job = await _json(await fetch(_url('/api/jobs/' + encodeURIComponent(jobId)), {
      headers: _headers(token),
    }));
    if (onTick) onTick(job);
    if (STATUS_FINAIS.indexOf(job.status) !== -1) return job;
    await _espera(intervalo);
  }
}

// --- Indice de materiais ---

async function listMaterials(token) {
  const dados = await _json(await fetch(_url('/api/materials'), { headers: _headers(token) }));
  return dados.materials || [];
}

async function searchMaterials(token, q, limit) {
  const params = new URLSearchParams({ q: q || '', limit: String(limit || 3) });
  const dados = await _json(await fetch(_url('/api/materials/search?' + params.toString()), {
    headers: _headers(token),
  }));
  return dados.results || [];
}

async function removeMaterial(token, materialId) {
  return _json(await fetch(_url('/api/materials/' + encodeURIComponent(materialId)), {
    method: 'DELETE',
    headers: _headers(token),
  }));
}

const UploadApi = {
  base,
  upload,
  poll,
  listMaterials,
  searchMaterials,
  removeMaterial,
};

if (typeof window !== 'undefined') window.UploadApi = UploadApi;

if (typeof module !== 'undefined' && module.exports) {
  module.exports = UploadApi;
}
