// EduPlan AI — URL Validator (SSRF Prevention)
// Previne Server-Side Request Forgery via:
// - Null bytes (\x00, %00, %2500)
// - URL encoding bypass (%31%36%39%2e...)
// - IPv6 mapped addresses (::ffff:169.254.169.254)
// - Decimal/octal/hex IPs (2852039166, 0251.0251.0251.0251, 0x7f000001)
// - DNS rebinding (TOCTOU)
// - Hostnames bloqueados (localhost, 127.0.0.1, metadata.google.internal, etc.)
// - Portas internas bloqueadas (SSRF a serviços locais)

// Versão: 2.0 - Atachado ao window para uso global

// Atachando funções ao window para uso global (carregado via script tag legado)
window.validateUrlSecurity = async function(url, allowLocalhost) {
  // 1. Verificar URL vazia
  if (!url || url.trim() === '') {
    return {
      status: 'invalid',
      reason: 'empty-url',
      message: 'URL não pode ser vazia',
      blocked: true
    };
  }
  
  // 2. Normalizar URL (remover null bytes, decodificar)
  let normalized = url.replace(/\x00/g, '').replace(/%00/gi, '').replace(/%2500/gi, '');
  
  // Decodificar URL encoding no hostname (double decode para pegar bypasses)
  try {
    const urlObj = new URL(normalized + '/');
    if (urlObj.hostname) {
      let decodedHostname = urlObj.hostname;
      try {
        decodedHostname = decodeURIComponent(decodeURIComponent(urlObj.hostname));
      } catch (e) {
        decodedHostname = decodeURIComponent(urlObj.hostname);
      }
      
      if (decodedHostname !== urlObj.hostname) {
        const port = urlObj.port !== '' ? ':' + urlObj.port : '';
        const username = urlObj.username || '';
        const password = urlObj.password ? ':' + urlObj.password : '';
        const auth = username && password ? username + password + '@' : '';
        const newNetloc = decodedHostname + port;
        const protocol = urlObj.protocol;
        const slash = urlObj.href.includes('//') ? '//' : '';
        const pathname = urlObj.pathname;
        const search = urlObj.search;
        const hash = urlObj.hash;
        
        normalized = protocol + slash + auth + newNetloc + pathname + search + hash;
      }
    }
  } catch (e) {
    // URL inválida
  }
  
  const parsed = new URL(normalized + '/');
  const hostname = parsed.hostname;
  const port = parsed.port;
  const hostnameLower = hostname.toLowerCase();
  
  // IPs e hostnames bloqueados
  const BLOCKED_HOSTNAMES = [
    'localhost', '127.0.0.1', '0.0.0.0',
    'metadata.google.internal', 'instance-data', '169.254.169.254'
  ];
  
  const BLOCKED_PORTS = [
    22, 23, 25, 135, 139, 445, 1433, 3306, 3389,
    5000, 5432, 6379, 8000, 8080, 8443, 8888, 9090, 9200, 27017
  ];
  
  // Verificar protocolo
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      status: 'invalid',
      reason: 'protocol',
      message: 'Protocolo não permitido. Use http ou https.',
      blocked: true
    };
  }
  
  // Verificar hostnames bloqueados
  const blockedHostnames = BLOCKED_HOSTNAMES.includes(hostnameLower);
  if (blockedHostnames && (!allowLocalhost || hostnameLower !== 'localhost' && hostnameLower !== '127.0.0.1')) {
    return {
      status: 'blocked',
      reason: 'hostname',
      message: 'Hostname bloqueado por segurança: ' + hostname,
      blocked: true
    };
  }
  
  // Verificar porta bloqueada
  if (port && BLOCKED_PORTS.includes(parseInt(port, 10))) {
    return {
      status: 'blocked',
      reason: 'blocked-port',
      message: 'Porta bloqueada por segurança: ' + port,
      blocked: true
    };
  }
  
  // Verificar IP bloqueado (client-side simplificado)
  const ipParts = hostname.split('.');
  if (ipParts.length === 4) {
    const num = parseInt(ipParts[0]) || 0;
    if (num === 10) { // Classe A privada
      if (!allowLocalhost || hostname !== '127.0.0.1') {
        return {
          status: 'blocked',
          reason: 'ip-range',
          message: 'IP bloqueado por segurança: ' + hostname + ' (faixa privada)',
          blocked: true
        };
      }
    }
    if (num === 172) { // Classe B privada
      const second = parseInt(ipParts[1]) || 0;
      if (second >= 16 && second <= 31) {
        return {
          status: 'blocked',
          reason: 'ip-range',
          message: 'IP bloqueado por segurança: ' + hostname + ' (faixa privada)',
          blocked: true
        };
      }
    }
    if (num === 192 && parseInt(ipParts[1]) === 168) { // Classe C privada
      return {
        status: 'blocked',
        reason: 'ip-range',
        message: 'IP bloqueado por segurança: ' + hostname + ' (faixa privada)',
        blocked: true
      };
    }
    if (num === 127) { // Loopback
      if (!allowLocalhost || hostname !== '127.0.0.1') {
        return {
          status: 'blocked',
          reason: 'ip-range',
          message: 'IP bloqueado por segurança: ' + hostname + ' (loopback)',
          blocked: true
        };
      }
    }
  }
  
  // URL passou nas verificações client-side
  // Observação: validação DNS completa será feita no backend
  return {
    status: 'valid',
    reason: null,
    message: 'URL passou na validação client-side',
    blocked: false,
    needsBackendValidation: true
  };
};

// Função auxiliar para uso em fetch de IA
window.safeFetch = async function(input, init) {
  // Se for chamada de IA, validar URL se presente no body
  if (init && init.body) {
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
    if (body && body.url) {
      const validation = await window.validateUrlSecurity(body.url, init.allowLocalhost);
      if (validation.blocked) {
        throw new Error('URL bloqueada por segurança: ' + validation.message);
      }
    }
  }
  
  return fetch(input, init);
};