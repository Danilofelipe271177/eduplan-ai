// ============================================================
// BOAS-VINDAS DOCENTEIA — página inicial da primeira abertura
// (2026-12-23, pedido do Danilo: "página de cadastro inicial
// bem bonita, quando abrir a primeira vez").
//
// Aparece só na primeira abertura: sem sessão e sem ter
// dispensado antes. Não prende o usuário — "Explorar sem
// conta" segue para o Explorador e a escolha fica lembrada;
// o caminho de volta é o botão Entrar do app. Logado nunca vê.
// Números conferidos no acervo: 2.330 habilidades no total,
// 609 próprias das Diretrizes do RN, 141 do Complemento
// BNCC Computação.
// ============================================================
(function () {
  var CHAVE_DISPENSA = 'docenteia_boas_vindas_vista';

  function dispensada() {
    try { return localStorage.getItem(CHAVE_DISPENSA) === '1'; }
    catch (e) { return false; }
  }

  function marcarVista() {
    try { localStorage.setItem(CHAVE_DISPENSA, '1'); } catch (e) { /* sem armazenamento: mostra de novo, sem prender */ }
  }

  // Decisão pura de exibição (testável sem montar a tela).
  function deveMostrar(opcoes) {
    var o = opcoes || {};
    if (o.authUser) return false;      // logado nunca vê
    if (o.temToken) return false;      // sessão guardada restaurando
    if (o.dispensada) return false;    // já viu/dispensou
    return true;
  }

  window.BoasVindas = {
    CHAVE_DISPENSA: CHAVE_DISPENSA,
    dispensada: dispensada,
    marcarVista: marcarVista,
    deveMostrar: deveMostrar
  };

  var DESTAQUES = [
    {
      icone: 'book-open',
      titulo: 'Planeje com BNCC e Diretrizes do RN',
      texto: 'Busque habilidades, monte a cesta da aula e gere o plano alinhado ao currículo da rede.'
    },
    {
      icone: 'notebook',
      titulo: 'Caderno pedagógico das suas turmas',
      texto: 'Turmas, diário de bordo, grafo de conexões e cobertura curricular num lugar só.'
    },
    {
      icone: 'sparkle',
      titulo: 'Materiais de apoio para a aula',
      texto: 'Atividades, dever de casa e avaliações gerados a partir do seu plano, prontos para usar.'
    }
  ];

  var NUMEROS = [
    { valor: '2.330', rotulo: 'habilidades no acervo' },
    { valor: '609', rotulo: 'das Diretrizes do RN' },
    { valor: '141', rotulo: 'de Computação (BNCC)' }
  ];

  window.WelcomeScreen = function WelcomeScreen({ onCriarConta, onEntrar, onExplorar }) {
    var botaoPrincipalRef = React.useRef(null);

    React.useEffect(function () {
      if (botaoPrincipalRef.current) botaoPrincipalRef.current.focus();
      function aoTeclar(e) {
        if (e.key === 'Escape') onExplorar();
      }
      document.addEventListener('keydown', aoTeclar);
      return function () { document.removeEventListener('keydown', aoTeclar); };
    }, [onExplorar]);

    return (
      <div className="bv-overlay" role="dialog" aria-modal="true" aria-labelledby="bv-titulo">
        <div className="bv-card">
          <section className="bv-hero" aria-label="DocenteIA">
            <div className="bv-marca">
              <img
                src="logomarca-docenteia.png?v=3"
                alt="DocenteIA — Inovação na sala de aula com o protagonismo docente"
                className="bv-logomarca"
                width="248"
                height="85"
              />
            </div>
            <h1 id="bv-titulo" className="bv-titulo">
              Sua próxima aula, planejada com o currículo da rede.
            </h1>
            <p className="bv-subtitulo">
              Feita para o professor da rede pública do Rio Grande do Norte:
              BNCC, Diretrizes do RN e Computação no mesmo lugar.
            </p>
            <dl className="bv-numeros">
              {NUMEROS.map(function (n) {
                return (
                  <div key={n.rotulo} className="bv-numero">
                    <dt className="bv-numero-valor">{n.valor}</dt>
                    <dd className="bv-numero-rotulo">{n.rotulo}</dd>
                  </div>
                );
              })}
            </dl>
          </section>

          <section className="bv-conteudo">
            <ul className="bv-destaques">
              {DESTAQUES.map(function (d) {
                return (
                  <li key={d.titulo} className="bv-destaque">
                    <span className="bv-destaque-icone" aria-hidden="true">
                      <span className="app-icon" data-icon={d.icone} />
                    </span>
                    <span>
                      <strong className="bv-destaque-titulo">{d.titulo}</strong>
                      <span className="bv-destaque-texto">{d.texto}</span>
                    </span>
                  </li>
                );
              })}
            </ul>

            <div className="bv-acoes">
              <button
                type="button"
                ref={botaoPrincipalRef}
                onClick={onCriarConta}
                className="bv-btn bv-btn--primario"
              >
                Criar minha conta
                <span aria-hidden="true" className="app-icon" data-icon="arrow-right" />
              </button>
              <button type="button" onClick={onEntrar} className="bv-btn bv-btn--secundario">
                Já tenho conta
              </button>
              <button type="button" onClick={onExplorar} className="bv-btn bv-btn--fantasma">
                Explorar sem conta
              </button>
            </div>
            <p className="bv-nota">
              Conta gratuita com seu e-mail institucional <strong>@educar.rn.gov.br</strong>.
              Sem conta, você consulta o Explorador Curricular normalmente.
            </p>
          </section>
        </div>
      </div>
    );
  };
})();
