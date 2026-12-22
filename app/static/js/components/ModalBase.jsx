// ============================================================
// MODAL BASE — estilo Twitter/X
// Backdrop + Escape + scroll-lock + foco inicial + role=dialog.
// ============================================================
window.ModalBase = function ModalBase({
  onClose,
  labelledBy,
  describedBy,
  size = 'md',
  panelClassName = '',
  children
}) {
  const panelRef = React.useRef(null);
  const prevActiveRef = React.useRef(null);
  // O listener de Escape é registrado UMA vez (deps []) para não trocar o
  // listener a cada render; por isso o `onClose` precisa ficar num ref —
  // senão ele captura a versão do mount e um `onClose` que dependa do estado
  // fica obsoleto para sempre.
  const onCloseRef = React.useRef(onClose);
  React.useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  const sizes = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    // Janela do material de apoio: 33.6rem (538px) = 40% menor que os
    // 56rem (896px) do design original. A classe vive em styles.css
    // (max-width em px exatos) porque o build de Tailwind de produção
    // (static/css/tailwind.css) só tem o que o app usava quando ele foi
    // gerado — e utilitário ausente deixa o painel em w-full (tela cheia).
    'material': 'modal-w-material',
    // Modal Planejar Aula: 48rem (768px) — mesma largura do material,
    // seguindo o design do "Gerador de Plano de Aula Inteligente".
    'planejar-aula': 'modal-w-planejar-aula'
  };

  React.useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && onCloseRef.current) onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    prevActiveRef.current = document.activeElement;
    if (panelRef.current) panelRef.current.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      // Restaura o foco para o elemento que abriu o modal: sem isso o foco
      // caía no <body> e o Escape deixava de chegar ao dialog pai (ex.: fechar
      // o MobileFilterSheet apos salvar uma predefinicao).
      const prev = prevActiveRef.current;
      if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
        prev.focus();
      }
    };
  }, []);

  // Trapa de foco (WCAG 2.2 AA): sem ela o Tab escapa do dialog e o teclado
  // vai para o conteúdo por trás do overlay. Tab/Shift+Tab circulam apenas
  // entre os focáveis do painel.
  const onPanelKeyDown = (e) => {
    if (e.key !== 'Tab' || !panelRef.current) return;
    const focusables = Array.from(
      panelRef.current.querySelectorAll(
        'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter(
      // Sem `offsetParent`: ele é null para elementos `position:fixed` (o
      // painel do modal vive dentro de um wrapper fixed) e sempre null no
      // jsdom — a trapa ficaria sem focáveis nos testes. O filtro abaixo
      // cobre os casos reais de "não focável".
      (el) =>
        !el.disabled &&
        el.getAttribute('aria-hidden') !== 'true' &&
        !el.closest('[hidden]')
    );
    if (focusables.length === 0) {
      e.preventDefault();
      panelRef.current.focus();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" data-nested-dialog>
      <div
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        onKeyDown={onPanelKeyDown}
        className={`relative bg-card w-full ${sizes[size] || sizes.md} rounded-2xl shadow-card overflow-hidden border border-border animate-slide-up max-h-[90vh] overflow-y-auto focus:outline-none ${panelClassName}`}
      >
        {children}
      </div>
    </div>
  );
};
