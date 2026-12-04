# Documentação e Contexto do Projeto — Painel de Cobrança

## 1. Visão Geral e Objetivo
O **Painel de Cobrança** é uma aplicação web client-side (HTML5, CSS3 e JavaScript puro/ES5+) projetada para ler planilhas de inadimplência (`.xlsx`, `.xlsm`, `.xls`) diretamente no navegador — sem envio de dados para servidores externos —, decompor suas estruturas ocultas e históricas, agrupar títulos por cliente e gerar visão analítica da operação de cobrança.

---

## 2. Arquitetura de Pastas e Arquivos

```text
/ (raiz)
├── index.html                        # Estrutura das telas, cabeçalho, drawer lateral e imports
├── documentacao_e_contexto_projeto.md # Documentação técnica, regras de negócio e roadmap
├── css/
│   ├── tokens.css                    # Variáveis de cores, fontes, espaçamentos e 8 faixas de clientes
│   ├── base.css                      # Reset, utilitários (.sr-only, .num) e acessibilidade
│   ├── layout.css                    # Header fixo, navegação por abas e containers de view
│   ├── buttons.css                   # Botões e chips de filtro de colunas
│   ├── upload.css                    # Tela 0: Dropzone e assinatura visual das faixas
│   ├── feedback.css                  # Stepper de processamento, alertas de leitura e erros
│   ├── sheet-view.css                # Tela 1: Tabela sticky, faixas por cliente, paginação e drawer
│   └── placeholders.css              # Estilo estrutural das telas planejadas (Telas 2 e 3)
└── JS/
    ├── vendor/                       # Fallback local opcional para xlsx.full.min.js (SheetJS)
    ├── config.js                     # Constantes, índices de colunas, grupos e dicionário de tratativas
    ├── util-text.js                  # Normalização de strings, matching de nomes e escape HTML
    ├── util-dates.js                 # Conversão de serial Excel, strings DD/MM/AAAA e formatação
    ├── util-numbers.js               # Parse de valores monetários PT-BR e formatação BRL
    ├── util-dom.js                   # Helpers de manipulação segura do DOM
    ├── state.js                      # Gerenciamento centralizado do estado da aplicação e filtros
    ├── xlsx-reader.js                # Leitura binária via SheetJS e detecção dinâmica de abas
    ├── parser-aux.js                 # Extração das listas padronizadas da aba AUX
    ├── parser-history.js             # Decomposição das células multi-ocorrência (colunas K a O)
    ├── parser-main.js                # Leitura linha a linha da base principal (colunas A a W)
    ├── parser-attention.js           # Leitura e cruzamento da aba CLIENTES SOLICITADOS ATENÇÃO NO
    ├── client-grouper.js             # Agrupamento de títulos por cliente e atribuição de faixas visuais
    ├── events-builder.js             # Unificação cronológica de Histórico (K–O) + Contato Atual (S–W)
    ├── data-model.js                 # Orquestrador do pipeline de transformação e métricas base
    ├── ui-navigation.js              # Alternância entre Tela 0 / Painel e navegação entre as 3 abas
    ├── ui-upload.js                  # Drag-and-drop, input file e feedback visual das 4 etapas
    ├── ui-sheet-view.js              # Renderização da tabela decomposta, KPIs, filtros e paginação
    ├── ui-client-drawer.js           # Painel lateral com títulos consolidados e linha do tempo
    └── main.js                       # Ponto de entrada e inicialização dos módulos