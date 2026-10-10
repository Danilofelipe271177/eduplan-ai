# EduPlan AI Mobile — Design System & Especificação Completa para Google Stitch

> **Documento Oficial de Especificação de Interface Mobile**  
> Aplicação: **EduPlan AI — Planejamento Pedagógico Inteligente & BNCC**  
> Motor de IA Padrão: **Google Gemini Nano (Prompt API Local no Navegador)**  
> Plataforma Alvo: **Mobile (iOS / Android / PWA Responsivo - 390px x 844px padrão)**  
> Framework Visual: **Tailwind CSS + Google Material Symbols**

---

## 1. Visão Geral do Produto Mobile

O **EduPlan AI Mobile** é o copiloto pedagógico de bolso do professor da Educação Básica brasileira. Ele permite explorar mais de 1.800 habilidades da **BNCC** (Base Nacional Comum Curricular), selecionar competências pedagógicas e gerar planos de aula completos, alinhados à Taxonomia de Bloom e com diferenciação DUA (Desenho Universal para a Aprendizagem), operando com **IA 100% no dispositivo (Gemini Nano)** — sem necessidade de internet para a geração, sem custos e com privacidade total dos dados dos alunos e professores.

---

## 2. Design System & Design Tokens (Google Stitch Spec)

### 2.1. Paleta de Cores Semântica

#### Tema Claro (Light Mode)
```json
{
  "primary": "#1e9df1",
  "primary-hover": "#1a8cd8",
  "primary-foreground": "#ffffff",
  "background": "#f8fafc",
  "surface": "#ffffff",
  "surface-variant": "#f1f5f9",
  "border": "#e2e8f0",
  "foreground": "#0f172a",
  "muted-foreground": "#64748b",
  "accent": "#f0f9ff",
  "accent-foreground": "#0369a1",
  "success": "#10b981",
  "success-foreground": "#ffffff",
  "warning": "#f59e0b",
  "error": "#ef4444"
}
```

#### Tema Escuro (Dark Mode)
```json
{
  "primary": "#38bdf8",
  "primary-hover": "#0ea5e9",
  "primary-foreground": "#0f172a",
  "background": "#0b1120",
  "surface": "#1e293b",
  "surface-variant": "#151e2e",
  "border": "#334155",
  "foreground": "#f8fafc",
  "muted-foreground": "#94a3b8",
  "accent": "#1e3a5f",
  "accent-foreground": "#7dd3fc",
  "success": "#34d399",
  "warning": "#fbbf24",
  "error": "#f87171"
}
```

#### Cores de Badges Curriculares (Componentes BNCC)
- **Língua Portuguesa**: `#ef4444` (Bg: `#fef2f2`, Dark Bg: `#451a1a`)
- **Matemática**: `#3b82f6` (Bg: `#eff6ff`, Dark Bg: `#172554`)
- **Ciências**: `#10b981` (Bg: `#ecfdf5`, Dark Bg: `#064e3b`)
- **História / Geografia**: `#f59e0b` (Bg: `#fffbeb`, Dark Bg: `#451a03`)
- **Computação & Cultura Digital**: `#8b5cf6` (Bg: `#f5f3ff`, Dark Bg: `#2e1065`)

---

### 2.2. Tipografia

- **Fonte Primária (Interface & Corpo)**: `Inter`, `-apple-system`, `sans-serif`
- **Fonte de Destaque (Headings & Números)**: `Plus Jakarta Sans`, `sans-serif`
- **Código BNCC & Códigos Técnicos**: `JetBrains Mono`, `ui-monospace`, `monospace`

#### Escala Tipográfica Mobile
- **Display**: `24px` / Line Height: `32px` / Peso: `800` (Plus Jakarta Sans)
- **Title (H1/H2)**: `18px` / Line Height: `24px` / Peso: `700`
- **Subtitle**: `15px` / Line Height: `20px` / Peso: `600`
- **Body Regular**: `14px` / Line Height: `20px` / Peso: `400`
- **Body Small**: `12px` / Line Height: `16px` / Peso: `500`
- **Caption / Badge**: `11px` / Line Height: `14px` / Peso: `700` (Uppercase tracking: `0.05em`)

---

### 2.3. Espaçamento, Raios e Elevações

- **Grid Base**: Múltiplos de `4px` (`4`, `8`, `12`, `16`, `20`, `24`, `32`)
- **Padding Lateral da Tela**: `16px` (margem segura mobile)
- **Border Radius**:
  - Pílulas e Badges: `9999px` (`rounded-full`)
  - Cards e Painéis: `16px` (`rounded-2xl`)
  - Inputs e Botões: `12px` (`rounded-xl`)
- **Touch Target Mínimo**: `48px x 48px` para todos os botões e áreas clicáveis.
- **Elevações (Shadows)**:
  - `shadow-sm`: `0 1px 2px 0 rgb(0 0 0 / 0.05)` (Cards em repouso)
  - `shadow-md`: `0 4px 6px -1px rgb(0 0 0 / 0.1)` (Bottom Navigation e Modais)
  - `shadow-xl`: `0 20px 25px -5px rgb(0 0 0 / 0.15)` (Bottom Sheets)

---

## 3. Componentes Globais da Aplicação Mobile

### 3.1. Top Navigation Bar (Header Mobile)
- **Altura Fixa**: `56px` + Safe Area Superior do dispositivo.
- **Lado Esquerdo**: Ícone/Logomarca "EduPlan AI" estilizado em gradiente azul.
- **Centro/Direita**: 
  - **Badge de Status da IA**: Pílula animada com ícone `auto_awesome`:
    - *Verde*: "Gemini Nano Local" (Offline & Ativo)
    - *Amarelo*: "Baixando Modelo..."
    - *Cinza*: "Modo Resiliente BNCC"
  - **Botão de Notificações / Cesta de Habilidades**: Ícone de prancheta com contador numérico em pílula vermelha.
  - **Alternador de Tema**: Ícone Sol/Lua.

### 3.2. Bottom Navigation Bar (Barra de Abas Inferior)
Fixa na parte inferior com desfoque de fundo (`backdrop-blur-md bg-surface/90 border-t border-border`):
1. **Explorar** (`search`): Feed de busca e catálogo BNCC.
2. **Criar Plano** (`add_circle`): Ícone central destacado em azul primário com leve elevação.
3. **Salvos** (`bookmark`): Biblioteca de planos criados e baixados.
4. **Segundo Cérebro** (`folder_managed`): Upload e RAG de documentos pedagógicos.

---

## 4. Especificação Detalhada das 6 Telas Principais

---

### TELA 1: Explorer BNCC (Explorador de Habilidades)
**Objetivo**: Permitir que o professor pesquise, filtre e selecione habilidades curriculares em menos de 10 segundos.

#### Elementos da Tela (De cima para baixo):
1. **Barra de Pesquisa Inteligente**:
   - Input arredondado com ícone de lupa e microfone.
   - Placeholder: *"Pesquise por tema, código (ex: EF07CI01) ou palavra-chave..."*
   - Botão de limpar texto e botão de filtro rápido avançado.
2. **Carrossel Horizontal de Chips (Filtros Rápidos)**:
   - Chips deslizáveis: `Todos`, `Ensino Fundamental I`, `Ensino Fundamental II`, `Ensino Médio`, `Computação BNCC`, `Diretrizes RN`.
3. **Filtro de Componente Curricular**:
   - Ícones horizontais compactos: *Matemática*, *Português*, *Ciências*, *História*, *Geografia*, *Artes*, *Inglês*.
4. **Lista de Cards de Habilidades (Feed Infinito)**:
   - **Card da Habilidade**:
     - *Cabeçalho do Card*: Badge com o Código (ex: `EF05MA07`) colorido pelo componente + Pílula do Ano (`5º Ano`).
     - *Corpo*: Descrição pedagógica em texto claro e legível (ex: *"Resolver e elaborar problemas de adição e subtração com números naturais..."*).
     - *Rodapé do Card*: Categoria temática (*Números e Operações*) e botão de ação `+ Adicionar ao Plano` (ou indicador `✓ Adicionada`).
5. **Barra Flutuante de Ação (Aparece quando há habilidades selecionadas)**:
   - Banner inferior fixo acima da Bottom Bar: *"3 habilidades selecionadas"* + Botão primário com ícone de raio: `Avançar para Criar Plano →`.

---

### TELA 2: Novo Plano (Assistente de Criação Guiado)
**Objetivo**: Formulário mobile em fluxo simplificado (Wizard/Stepper) para configurar o plano de aula com IA.

#### Elementos da Tela:
1. **Barra de Progresso Superior**:
   - Passo 1: *Contexto* ➔ Passo 2: *Pedagogia* ➔ Passo 3: *IA Local*.
2. **Seção de Habilidades Vinculadas**:
   - Carrossel horizontal de tags removíveis com os códigos das habilidades escolhidas na Tela 1.
   - Botão para adicionar mais habilidades sem sair do fluxo.
3. **Campos do Formulário**:
   - **Tema da Aula**: Input de texto com sugestões rápidas em chips (ex: *"Frações no cotidiano"*, *"Sistema Solar"*).
   - **Série / Ano Escolar**: Dropdown nativo mobile ou seletores em chip (ex: `7º Ano`).
   - **Duração da Aula**: Pílulas de seleção rápida (`50 min`, `100 min`, `Customizado`).
   - **Metodologia de Ensino**: Seletor visual (*Aula Investigativa*, *Gamificação*, *Sala Invertida*, *PBL*).
   - **Taxonomia de Bloom (Nível Cognitivo)**: Slider ou escala de 1 a 6 (*Lembrar ➔ Compreender ➔ Aplicar ➔ Analisar ➔ Avaliar ➔ Criar*).
4. **Card de Conexão de IA Ativa**:
   - Card azul suave: `⚡ Processado localmente via Gemini Nano — Seguro, Offline e Imediato`.
5. **Botão de Ação Principal (CTA Fixo)**:
   - Botão largo com efeito gradiente e ícone de faísca: `Gerar Plano de Aula Completo`.

---

### TELA 3: Visualizador do Plano de Aula (Lesson Plan Detail)
**Objetivo**: Apresentar o plano de aula estruturado, editável e pronto para aplicação em sala de aula ou exportação.

#### Elementos da Tela:
1. **Header do Plano**:
   - Título da Aula em destaque.
   - Metadados em badges: Série, Disciplina, Duração, Nível de Bloom e Selo `Gerado por Gemini Nano (Local)`.
   - Botões de Ação Rápida no topo: *Compartilhar*, *Exportar DOCX/PDF*, *Favoritar*.
2. **Abas Internas Deslizáveis**:
   - **Aba 1: Objetivos de Aprendizagem**: Lista de objetivos pedagógicos com verbos da BNCC em destaque. Botão de "Refinar com IA" ao lado de cada objetivo.
   - **Aba 2: Roteiro da Aula (Timeline de Atividades)**:
     - Bloco 1: *Acolhimento & Introdução (10 min)*.
     - Bloco 2: *Desenvolvimento Prático (25 min)* com caixa de *Diferenciação DUA (Inclusão)*.
     - Bloco 3: *Síntese & Avaliação Formativa (15 min)* com resposta exemplar esperada.
   - **Aba 3: Recursos e Materiais**: Checklist de materiais necessários (papelaria, projetor, links digitais).
3. **Barra Fixa Inferior de Exportação**:
   - Botão `Baixar Roteiro em DOCX` + Botão secundário `Editar Campos`.

---

### TELA 4: Planos Salvos & Histórico
**Objetivo**: Gerenciar a biblioteca de planos de aula salvos localmente no dispositivo (IndexedDB) com busca e filtros.

#### Elementos da Tela:
1. **Header**:
   - Título *"Meus Planos de Aula"* com contador (ex: *14 planos salvos*).
   - Barra de pesquisa para filtrar planos por título ou habilidade.
2. **Chips de Filtro**:
   - `Recentes`, `Por Disciplina`, `Com IA Local`, `Favoritos`.
3. **Cards de Planos Salvos**:
   - Card com data de criação, título da aula, badge da disciplina e tag de tempo.
   - Indicador de status de sincronização local (`Salvo no Aparelho`).
   - Menu contextual (três pontos): *Editar*, *Duplicar*, *Exportar*, *Excluir*.
4. **Empty State**:
   - Ilustração amigável caso não haja planos salvos com botão de chamada para ação: `Criar Meu Primeiro Plano`.

---

### TELA 5: Segundo Cérebro Pedagógico (RAG & Arquivos)
**Objetivo**: Permitir que o professor anexe documentos curriculares em PDF (livro didático, plano da escola) para contextualizar a IA.

#### Elementos da Tela:
1. **Área de Dropzone / Upload Mobile**:
   - Caixa com borda tracejada: Ícone de documento, texto *"Toque para enviar apostila ou PDF pedagógico"* (máx. 15MB).
2. **Lista de Documentos Processados**:
   - Card do documento: Nome do arquivo, número de páginas, status de indexação semântica (`Pronto para uso`).
   - Botão de ativar/desativar o documento como contexto na geração com IA.
3. **Card Explicativo**:
   - *"O Gemini Nano utiliza esses textos para citar exemplos regionais e seguir a ementa da sua escola com máxima precisão."*

---

### TELA 6: Painel de Status e Configurações de IA
**Objetivo**: Painel simples e transparente para visualização do estado do Gemini Nano no navegador mobile.

#### Elementos da Tela:
1. **Card de Conexão Única (Padrão Ativo)**:
   - Ícone de IA brilhante + Título *"Modo Inteligente Automático (Gemini Nano)"*.
   - Badge verde: `Padrão Ativo & 100% Offline`.
   - Explicação em texto leve: *"O processamento é feito no seu próprio dispositivo pelo Chrome. Nenhuma informação de alunos ou planos é enviada para servidores externos."*
2. **Diagnóstico e Latência**:
   - Botão largo: `Testar Gemini Nano`.
   - Caixa de resultado: Mostra tempo de resposta (ex: `72ms`), status do motor e integridade local.
3. **Barra de Progresso (Se modelo estiver em download inicial)**:
   - Mostra porcentagem de download dos pesos do Gemini Nano caso o Chrome esteja concluindo a instalação em segundo plano.

---

## 5. Prompts Prontos para Google Stitch (Copiar e Colar)

Para gerar as telas no **Google Stitch** via console ou ferramenta `generate_screen_from_text`, use os prompts abaixo:

### Prompt Stitch 1: Tela de Busca e Explorer BNCC
```text
Design a modern, clean mobile screen for an educational app called 'EduPlan AI'. 
Mobile device viewport (390x844). Theme is a professional education light theme with clean slate-slate background (#f8fafc), crisp white cards, and vibrant modern blue primary accents (#1e9df1).
Top bar features the EduPlan logo, an animated green pill badge indicating 'Gemini Nano (Offline)', and a saved basket counter.
Below the header is a friendly rounded search bar: 'Pesquise habilidades BNCC por tema ou código...'.
Beneath the search is a horizontal scrolling row of filter chips: 'Todos', 'Ensino Fundamental', 'Ciências', 'Matemática'.
The main body is a scrollable feed of educational competency cards. Each card displays:
- A colored pill tag with the official BNCC code (e.g., 'EF07CI02' in emerald green) and grade level '7º Ano'.
- A clear pedagogical description text in Portuguese.
- A footer with thematic unit and an outlined button '+ Adicionar ao Plano'.
A floating bottom navigation bar with 4 tabs: Explorar (active), Novo Plano, Salvos, Segundo Cérebro.
```

### Prompt Stitch 2: Tela do Assistente de Novo Plano com IA
```text
Design a mobile form wizard screen for creating a lesson plan with on-device AI in 'EduPlan AI'.
Mobile viewport (390x844).
Top bar with back button, screen title 'Criar Plano de Aula', and a 3-step progress indicator showing Step 1 active.
At the top, show 2 selected skill pills (e.g. 'EF07CI02 - Ciências') that can be removed with an 'x'.
Form inputs with smooth 12px rounded borders:
- Text input for 'Tema da Aula' with suggestions pills below ('Misturas e Substâncias', 'Transformações Químicas').
- Horizontal pills for duration selection: '50 min', '100 min', 'Personalizado'.
- Visual card selector for methodology ('Aula Prática', 'Gamificação', 'Sala Invertida').
- A stepped cognitive level slider labeled 'Taxonomia de Bloom: 4 - Analisar'.
- An informative highlight card in light blue container with icon stating: 'Processamento 100% no dispositivo com Gemini Nano'.
At the bottom, a prominent full-width CTA button in primary blue (#1e9df1) with a sparkle icon: 'Gerar Plano com Gemini Nano'.
```

### Prompt Stitch 3: Tela de Visualização do Plano Gerado
```text
Design a mobile detail view screen for a generated lesson plan in 'EduPlan AI'.
Mobile viewport (390x844).
Header has title 'Plano de Aula: Transformações da Matéria', subtitle 'Ciências • 7º Ano • 50 minutos', and a green badge 'Gemini Nano Local'.
Quick action header icons: Export DOCX, Share, Favorite.
Horizontal segmented tabs: 'Visão Geral', 'Atividades (Timeline)', 'Avaliação DUA', 'Materiais'.
The active 'Atividades' tab displays a vertical pedagogical timeline with connected cards:
- Activity 1 (10 min): 'Contextualização e Hipóteses' with discussion prompts.
- Activity 2 (25 min): 'Experimento Investigativo' with a highlighted callout box for 'Diferenciação DUA (Inclusão)'.
- Activity 3 (15 min): 'Avaliação Formativa' with expected student answer.
Each activity card has an inline 'Refinar com IA' button.
Bottom floating bar with a large button 'Exportar DOCX Completo' and secondary 'Editar'.
```

---

## 6. Checklist de Implementação Mobile

- [x] Resolução mobile padrão: `390px` de largura base (iPhone 13/14/15/Pixel).
- [x] Áreas de toque (Touch Targets) com no mínimo `48px`.
- [x] Tipografia com contraste WCAG AAA para leitura confortável por professores em sala de aula.
- [x] Suporte automático a Light e Dark Mode baseado na preferência do sistema.
- [x] Ausência de botões e seletores quebrados: motor fixado em Gemini Nano com resiliência BNCC.
