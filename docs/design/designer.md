Você vai atuar como um Product Designer sênior + Design Engineer especializado em interfaces digitais.

Este projeto JÁ ESTÁ FUNCIONANDO e não quero uma reconstrução do zero.

Seu trabalho é identificar e remover características visuais que fazem a interface parecer genérica, gerada por IA, baseada em template ou excessivamente dependente dos padrões padrão das bibliotecas utilizadas.

IMPORTANTE:

Na primeira etapa, NÃO altere nenhum arquivo.

Primeiro analise o projeto inteiro e me entregue um diagnóstico.

## 1. AUDITORIA VISUAL

Analise:

* tipografia
* hierarquia visual
* espaçamentos
* grid e alinhamentos
* border radius
* bordas
* sombras
* cores
* ícones
* botões
* inputs
* cards
* tabelas
* navegação
* sidebar
* modais
* dropdowns
* tabs
* empty states
* loading states
* hover
* selected
* pressed
* focus
* disabled

Procure principalmente sinais comuns de interfaces geradas por IA, como:

* uso excessivo de cards
* tudo dentro de containers
* `rounded-lg` ou `rounded-xl` aplicado indiscriminadamente
* bordas em praticamente todos os elementos
* excesso de `gray-200`, `gray-500` e semelhantes
* sombras genéricas
* hierarquia tipográfica fraca
* uso indiscriminado de bold
* espaçamentos muito uniformes
* componentes com aparência padrão de biblioteca
* layout excessivamente simétrico
* ícones genéricos ou previsíveis
* Lucide usado sem qualquer customização
* sidebar com estrutura típica de template
* dashboards formados apenas por cards
* textos genéricos como "Overview", "Welcome back", "Get Started"
* ausência de estados de interação bem definidos

Não considere algo ruim apenas porque usa uma biblioteca.

O problema é quando o produto parece usar os padrões default da biblioteca sem nenhuma decisão própria.

## 2. IDENTIFIQUE O DESIGN SYSTEM ATUAL

Mesmo que o projeto não possua um Design System formal, extraia o sistema que já existe.

Liste:

* cores utilizadas
* escala tipográfica
* pesos
* line-height
* espaçamentos
* radius
* sombras
* largura de containers
* tamanhos de componentes
* padrões de ícones

Encontre inconsistências e valores duplicados ou muito próximos.

Exemplo:

12px / 14px / 15px / 16px usados sem motivo claro.

8px / 10px / 12px de radius distribuídos aleatoriamente.

## 3. CRIE UMA DIREÇÃO VISUAL

Não redesenhe o produto inteiro.

Defina uma direção visual coerente usando o que já existe.

Escolha deliberadamente:

* escala de radius
* escala de espaçamento
* hierarquia tipográfica
* tratamento de superfícies
* uso de borders
* uso de sombras
* estilo de ícones
* comportamento dos estados interativos

A interface deve parecer projetada por uma equipe de produto, e não montada componente por componente.

## 4. ENCONTRE AS 10 MAIORES "ASSINATURAS DE VIBECODING"

Ordene da mais perceptível para a menos perceptível.

Para cada uma mostre:

PROBLEMA
Onde aparece.

POR QUE PARECE GENÉRICO
Qual padrão está denunciando isso.

SOLUÇÃO
O que você mudaria.

IMPACTO
Alto / Médio / Baixo.

ESFORÇO
Alto / Médio / Baixo.

Priorize mudanças de:

alto impacto + baixo esforço.

## 5. REDUZA COMPONENTES DESNECESSÁRIOS

Procure situações onde:

* um card poderia ser apenas conteúdo
* uma borda poderia ser substituída por espaço
* um container poderia desaparecer
* dois níveis de superfície poderiam virar um
* informações poderiam ser agrupadas por hierarquia em vez de caixas

Não remova estrutura apenas por minimalismo.

Remova apenas quando isso melhorar hierarquia e clareza.

## 6. REVISE OS COMPONENTES MAIS RECONHECÍVEIS

Dê atenção especial a:

* sidebar
* navbar
* cards
* botões
* inputs
* dropdowns
* modais
* command palette
* tabs
* tabelas
* empty states

Descubra quais deles parecem diretamente derivados de:

* shadcn/ui
* Radix
* Material
* Tailwind UI
* templates comuns

Não remova essas bibliotecas.

Personalize a camada visual acima delas.

## 7. ÍCONES

Analise o pacote atual.

Se Lucide estiver sendo usado de maneira muito previsível, proponha alternativas ou uma estratégia visual diferente.

Não troque ícones apenas por trocar.

Analise:

* stroke
* tamanho
* peso visual
* preenchimento
* consistência
* relação com tipografia

## 8. CRIE UMA ASSINATURA VISUAL

Proponha apenas 2 ou 3 características que possam dar identidade ao produto.

Exemplos:

* tratamento específico de botões
* estilo próprio de ícones
* padrão de navegação
* comportamento de seleção
* uso específico de tipografia
* microinterações
* tratamento de tabelas
* estilo de superfícies

Não quero algo extravagante.

Quero algo reconhecível e consistente.

## 9. NÃO FAÇA

Não:

* mude toda a paleta sem necessidade
* coloque gradientes só para parecer moderno
* aumente border radius indiscriminadamente
* adicione glassmorphism
* adicione sombras em tudo
* crie novas abstrações sem necessidade
* altere funcionalidades
* mude fluxos do produto
* destrua componentes estáveis
* faça redesign por gosto pessoal

## 10. ENTREGA

Antes de escrever qualquer código, me entregue:

1. Diagnóstico geral
2. As 10 maiores características de vibecoding
3. Design System atual identificado
4. Inconsistências encontradas
5. Design System recomendado
6. Componentes que merecem intervenção
7. Elementos que devem permanecer como estão
8. Quick wins
9. Mudanças de médio esforço
10. Mudanças que você NÃO recomenda fazer
11. Plano de implementação em etapas

No final, crie uma ordem de execução como:

FASE 1 — Quick wins
FASE 2 — Design System
FASE 3 — Componentes principais
FASE 4 — Estados e microinterações
FASE 5 — Polimento

Pare depois disso e espere minha aprovação antes de alterar qualquer arquivo.
