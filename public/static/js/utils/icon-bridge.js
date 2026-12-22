// icon-bridge.js — Material Symbols -> Phosphor (migração 2026-11).
// Injeta <i class="ph ph-NOME"> (ou ph-fill) dentro do span [data-icon].
// Sem loop de retry — não há UMD a esperar.
// Segurança: sanitiza nome com /^[a-z0-9-]+$/; nome inválido → span vazio, sem exceção.

// Sema instantâneo em DOMContentLoaded (já no load na prática).
document.addEventListener('DOMContentLoaded', renderTudo)

// Observer para mutações futuras (atributo data-icon apenas).
const observer = new MutationObserver(renderTudo)
observer.observe(document.documentElement, {
  childList: true, subtree: true,
  attributes: true, attributeFilter: ['data-icon']
})

function nomeTraduzido(bruto) {
  return (window.IconNameMap || {})[bruto] || bruto
}

function renderSpan(span) {
  const bruto = span.getAttribute('data-icon')
  if (!bruto) return // sem data-icon, nada a fazer
  const nome = nomeTraduzido(bruto)
  // Idempotência: já renderizado com este mesmo nome? Não mexe (evita brigar com re-render).
  if (span.__iconNome === nome && span.firstElementChild && span.firstElementChild.tagName === 'I') return
  // Nome inválido → limpa estado e sai SEM lançar, sem injetar classe forjada.
  if (!nome || !/^[a-z0-9-]+$/.test(nome)) {
    span.__iconNome = null
    span.textContent = ''
    return
  }
  const i = document.createElement('i')
  // Phosphor Web 2.1.1 exige as DUAS classes no mesmo elemento
  // (`.ph.ph-NOME:before` / `.ph-fill.ph-NOME:before`) — sem o prefixo `ph-`
  // o `<i>` nasce sem glyph (elemento vazio, invisível).
  i.className = (span.classList.contains('app-icon-fill') ? 'ph-fill ph-' : 'ph ph-') + nome
  i.setAttribute('aria-hidden', 'true')
  span.textContent = ''
  span.appendChild(i)
  span.__iconNome = nome
}

function renderTudo() {
  document.querySelectorAll('[data-icon]').forEach(renderSpan)
}

// Documento já pronto (o bridge do dev injeta os scripts depois do
// DOMContentLoaded): renderiza na hora, senão os ícones que já estavam no DOM
// ficariam vazios até a primeira mutação.
if (document.readyState !== 'loading') renderTudo()