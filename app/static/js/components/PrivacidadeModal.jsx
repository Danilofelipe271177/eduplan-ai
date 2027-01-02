// ============================================================
// AVISO DE PRIVACIDADE (LGPD, adequação código/produto
// 2027-01-02) — fonte única do texto exibido no cadastro, no
// login, no perfil e resumido no manual. Texto honesto do
// piloto fechado: descreve o que o código realmente faz e
// marca como pendentes as definições institucionais
// (controlador, encarregado, base legal, canal oficial e
// prazos de retenção) — nada disso é inventado aqui, e este
// aviso não promete conformidade institucional formal.
// ============================================================
(function () {
  var VERSAO = '1.0';
  var DATA = '02/01/2027';

  var SECOES = [
    {
      id: 'o-que-e',
      titulo: 'O que é a DocenteIA e em que estágio ela está',
      paragrafos: [
        'A DocenteIA é a ferramenta de planejamento de aulas com a BNCC, a BNCC Computação, as Diretrizes do RN e a Matriz EDM do MEC, produzida pelo NATE da 2ª DIREC.',
        'Ela está em piloto fechado, com um grupo pequeno de professores convidados. Ainda não está aberta para toda a rede, e este aviso vale para esse piloto.',
      ],
    },
    {
      id: 'quais-dados',
      titulo: 'Quais dados tratamos',
      itens: [
        'Sua conta: nome, e-mail institucional @educar.rn.gov.br, papel (professor ou administrador) e a senha guardada só como código irreversível (hash com salt) — ninguém lê a sua senha, nem a equipe.',
        'Seu trabalho: planos de aula, turmas e diário/reflexões que você salvar, incluindo os materiais gerados dentro do plano.',
        'Compartilhamentos: com quem você compartilhou cada plano, o nível de acesso (visualizar, comentar ou editar) e os comentários.',
        'Uso de IA: só a contagem de gerações por dia, para medir o piloto e respeitar o teto de uso. Não guardamos o tema, o prompt nem o texto gerado nesse registro.',
        'Segurança da conta: códigos de confirmação/recuperação com validade, tentativas de login e eventos de cadastro, confirmação e recuperação, para proteger a conta.',
        'Anexos: arquivo que você enviar como material complementar fica guardado no servidor da aplicação, só acessível por você, com expiração automática (30 dias por padrão).',
        'No seu aparelho: cópia local dos seus planos/turmas/diário para uso offline, fila de sincronização, cesta de habilidades, notas do Caderno e preferências (tema, exibição). Ao sair da conta, o cache dos seus dados é limpo neste navegador.',
      ],
    },
    {
      id: 'finalidades',
      titulo: 'Para que usamos',
      itens: [
        'Criar e proteger sua conta de professor da rede, com confirmação e recuperação por código no e-mail institucional.',
        'Salvar, sincronizar e mostrar de volta os seus planos, turmas e diário, com isolamento por conta.',
        'Compartilhar planos só com os colegas que você convidar, no nível que você escolher. Não existe link público.',
        'Gerar planos e materiais com apoio de IA, a partir das habilidades e do tema que você escolher.',
        'Medir o piloto de forma agregada (números somados do grupo, sem nome, e-mail, título ou conteúdo de plano individual no painel).',
      ],
      paragrafos: [
        'Não vendemos dados, não mostramos publicidade, não fazemos perfilamento comercial e não usamos seus planos para avaliar seu desempenho.',
      ],
    },
    {
      id: 'onde-ficam',
      titulo: 'Onde os dados ficam e quem acessa',
      itens: [
        'Conta, planos, turmas, diário, compartilhamentos, comentários e contagem de uso de IA ficam numa planilha privada do Google Sheets, acessada só por um script-ponte (Apps Script) que valida sua sessão e isola os dados por professor.',
        'O administrador da ferramenta mantém essa planilha e pode acessá-la para suporte e segurança. Fora isso, só você enxerga o seu trabalho — exceto plano que você compartilhar, para quem você convidou.',
        'A página da aplicação é hospedada como site estático (GitHub Pages, sem dado seu) e a API de geração/exportação roda na Vercel, onde anexos e mensagens do Fale Conosco ficam em armazenamento do servidor.',
        'Códigos de confirmação e avisos de compartilhamento são enviados por e-mail (Google Workspace), sem o conteúdo do plano.',
        'Se você usar o VLibras, o texto selecionado é enviado ao serviço oficial de tradução do Governo Federal para ser traduzido em Libras.',
      ],
    },
    {
      id: 'ia',
      titulo: 'O que sai para a inteligência artificial',
      paragrafos: [
        'Ao gerar com IA na nuvem, saem o tema, as habilidades da cesta, os parâmetros da aula e a descrição da turma que você escrever — sem a sua senha. Antes de sair, a descrição passa por minimização automática que remove CPF, e-mail, telefone e sequências longas de dígitos. Isso não é anonimização completa: nomes escritos em texto livre não são detectáveis com segurança, por isso a orientação sobre dados de alunos abaixo importa.',
        'Quando a geração roda no seu próprio navegador (Gemini Nano, quando disponível), o conteúdo não sai do aparelho. O registro de uso guarda só a contagem de gerações do dia — nunca o tema nem o texto.',
      ],
    },
    {
      id: 'alunos',
      titulo: 'Um pedido importante: dados de alunos',
      paragrafos: [
        'A DocenteIA é ferramenta do professor; aluno não tem conta aqui. Não registre nome, foto, nota, diagnóstico nem qualquer dado que identifique um aluno em turma, diário, plano, descrição da turma ou anexo. Descreva a turma de forma geral (“5º ano, turma com estudantes em níveis diferentes de leitura”).',
      ],
    },
    {
      id: 'retencao',
      titulo: 'Por quanto tempo guardamos',
      itens: [
        'Planos, turmas e diário: até você excluir. Compartilhamento: até você revogar ou excluir o plano.',
        'Códigos de confirmação/recuperação: valem por tempo curto e expiram; a sessão da conta expira e sair da conta a revoga no servidor.',
        'Anexos enviados: expiram automaticamente (30 dias por padrão) ou quando você os exclui.',
        'Cópias de segurança e histórico de versões da planilha podem reter conteúdo já excluído até o expurgo. O prazo formal dessas cópias, da auditoria e das mensagens ainda é definição institucional pendente (veja abaixo) — por isso excluir na tela não significa apagar backups no mesmo instante.',
      ],
    },
    {
      id: 'direitos',
      titulo: 'Seus direitos e como exercer no produto',
      itens: [
        'Acesso e portabilidade: no seu perfil (toque no seu nome), “Exportar meus dados” baixa um arquivo JSON com sua conta, planos, turmas, diário, compartilhamentos e comentários a que você tem acesso.',
        'Correção: planos, turmas e diário você edita na própria aplicação. Nome e e-mail vêm do cadastro institucional; para corrigir, fale com o NATE pelo canal do piloto.',
        'Exclusão: você exclui planos e comentários e revoga compartilhamentos na aplicação. No perfil, “Excluir minha conta” apaga seus planos, turmas e diário da base e encerra a conta, com confirmação pela sua senha — inclusive planos compartilhados por você, que somem para os convidados. Exporte antes o que quiser guardar.',
        'Informação sobre compartilhamento: cada plano mostra com quem está compartilhado e em que nível, e você pode revogar a qualquer momento.',
      ],
    },
    {
      id: 'pendencias',
      titulo: 'Definições institucionais pendentes (honestidade do piloto)',
      paragrafos: [
        'As definições formais de proteção de dados — quem é o controlador, quem é o encarregado (DPO) e seu contato, a base legal de cada finalidade, o canal oficial de direitos com prazo de resposta e os prazos formais de retenção — estão em definição institucional e serão comunicadas aqui quando decididas. Este aviso não inventa esses campos nem promete uma conformidade institucional que ainda não foi formalizada.',
        'Enquanto isso, no piloto fechado, dúvidas e pedidos sobre seus dados vão pelo canal informado no convite do piloto e pela equipe do NATE. A abertura para toda a rede depende dessas definições e não acontece só com este aviso.',
      ],
    },
    {
      id: 'seguranca',
      titulo: 'Segurança da sua conta',
      paragrafos: [
        'Use só o endereço oficial divulgado no convite do piloto. A DocenteIA nunca pede senha ou código por WhatsApp ou telefone, e você nunca deve ditar o código que chega no seu e-mail. Em computador compartilhado, saia da conta ao terminar.',
      ],
    },
  ];

  window.PRIVACIDADE_VERSAO = VERSAO;
  window.PRIVACIDADE_DATA = DATA;
  window.PRIVACIDADE_SECOES = SECOES;

  // Modal do aviso completo. Reutilizado por cadastro/login/perfil.
  window.PrivacidadeModal = function PrivacidadeModal({ isOpen, onClose }) {
    if (!isOpen) return null;
    return (
      <window.ModalBase onClose={onClose} size="2xl" labelledBy="privacidade-title">
        <div className="nb-modal__cover">
          <span aria-hidden="true" className="app-icon nb-modal__cover-icon" data-icon="shield-check" />
          <div className="nb-modal__cover-text">
            <p className="nb-modal__eyebrow">DocenteIA · piloto fechado</p>
            <h2 id="privacidade-title" className="nb-modal__title">Aviso de privacidade</h2>
          </div>
          <button type="button" onClick={onClose} className="nb-modal__close" aria-label="Fechar aviso de privacidade">
            <span aria-hidden="true" className="app-icon" data-icon="x" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto max-h-[70vh] space-y-5" data-testid="aviso-privacidade">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
            Versão {VERSAO} · {DATA}
          </p>
          {SECOES.map((secao) => (
            <section key={secao.id} aria-label={secao.titulo}>
              <h3 className="text-sm font-extrabold text-foreground">{secao.titulo}</h3>
              {(secao.paragrafos || []).map((p, i) => (
                <p key={'p' + i} className="text-sm text-muted-foreground leading-relaxed mt-1.5">{p}</p>
              ))}
              {secao.itens && (
                <ul className="list-disc pl-5 space-y-1.5 mt-1.5">
                  {secao.itens.map((item, i) => (
                    <li key={'i' + i} className="text-sm text-muted-foreground leading-relaxed">{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
          <div className="flex justify-end pt-1">
            <button type="button" onClick={onClose}
              className="px-5 py-2.5 rounded-full bg-primary hover:brightness-95 text-primary-foreground font-bold text-sm transition cursor-pointer">
              Entendi
            </button>
          </div>
        </div>
      </window.ModalBase>
    );
  };
})();
