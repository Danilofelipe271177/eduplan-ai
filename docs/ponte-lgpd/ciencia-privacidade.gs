// ============================================================
// Trecho para a ponte Apps Script (publicação de Danilo):
// gravar a ciência do aviso de privacidade no cadastro.
// Adaptar os nomes (dados/linha) ao tratador atual de
// `cadastrar`. Nunca recusar cadastro por ciência inválida:
// grava vazio. Ciência não é consentimento nem base legal.
// Colunas novas na aba `usuarios`:
//   ciencia_privacidade_versao | ciencia_privacidade_em
// ============================================================

function cienciaPrivacidadeValida_(ciencia) {
  if (!ciencia || typeof ciencia !== 'object') return { versao: '', data: '' };
  var versao = String(ciencia.versao || '');
  var data = String(ciencia.data || '');
  if (!/^\d+\.\d+$/.test(versao)) return { versao: '', data: '' };
  if (isNaN(Date.parse(data))) return { versao: versao, data: '' };
  return { versao: versao, data: new Date(data).toISOString() };
}

// No tratador de `cadastrar`, ao montar a linha do novo usuário:
//   var ciencia = cienciaPrivacidadeValida_(dados.ciencia_privacidade);
//   linha.ciencia_privacidade_versao = ciencia.versao;
//   linha.ciencia_privacidade_em = ciencia.data;
