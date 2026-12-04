(function () {
  'use strict';

  window.App = window.App || {};

  App.Config = {
    PAGE_SIZE: 60,
    BAND_COUNT: 8, // Deve corresponder a --band-0 .. --band-7 em css/tokens.css

    // Índices base-0 das colunas A..W da aba principal
    COLS: {
      TERMO: 0,              // A
      GRUPO_CLIENTE: 1,      // B
      CODIGO_CLIENTE: 2,     // C
      NOME_SOCIAL: 3,        // D
      TITULO: 4,             // E
      TIPO_FATURA: 5,        // F
      VENCIMENTO: 6,         // G
      DATA_ENVIO: 7,         // H
      TELEFONE: 8,           // I
      EMAIL: 9,              // J
      HIST_DATA: 10,         // K (oculta)
      HIST_SUCESSO: 11,      // L (oculta)
      HIST_PESSOA: 12,       // M (oculta)
      HIST_TRATATIVA: 13,    // N (oculta)
      HIST_OBS: 14,          // O (oculta)
      VALOR_TITULO: 15,      // P
      VALOR_JUROS: 16,       // Q
      VALOR_ATUALIZADO: 17,  // R
      CONTATO_DATA: 18,      // S
      CONTATO_SUCESSO: 19,   // T
      CONTATO_PESSOA: 20,    // U
      CONTATO_TRATATIVA: 21, // V
      CONTATO_OBS: 22        // W
    },

    DEFAULT_TRATATIVAS: {
      1: 'RESPONSÁVEL INFORMA QUE O PAGAMENTO JÁ FOI REALIZADO',
      2: 'RESPONSÁVEL INFORMA QUE O PAGAMENTO IRÁ SER REALIZADO',
      3: 'RESPONSÁVEL INFORMA QUE O PAGAMENTO NÃO SERÁ REALIZADO',
      4: 'TELEFONE INCORRETO, NÃO CONHECE O CONTATO',
      5: 'TELEFONE INCORRETO, NÚMERO DESCONHECIDO',
      6: 'REENVIO DE BOLETO ATUALIZADO',
      7: 'INFORMA NOVO TELEFONE PARA CONTATO',
      8: 'SOLICITAÇÃO DE DESCONTO',
      9: 'SOLICITAÇÃO DE PARCELAMENTO'
    },

    // Grupos de colunas configuráveis na Tela 1
    COLUMN_GROUPS: [
      { id: 'cliente', label: 'Cliente', defaultVisible: true },
      { id: 'debito', label: 'Débito', defaultVisible: true },
      { id: 'contato_cad', label: 'Contato cadastral', defaultVisible: false },
      { id: 'historico', label: 'Histórico (K–O)', defaultVisible: true },
      { id: 'atual', label: 'Contato atual (S–W)', defaultVisible: true }
    ]
  };
})();