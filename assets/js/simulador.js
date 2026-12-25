/*
 * Simulador Fiscal do site CONFRONT: empresa × autônomo, com os dois jeitos de
 * o autônomo pagar o INSS — três resultados lado a lado.
 *
 * Este arquivo é o simulador INTEIRO: a conta, a tela da página /simulador/ e a
 * prévia da página inicial. As páginas só trazem o HTML e esta linha:
 *     <script src="assets/js/simulador.js?v=AAAA-MM-DD" defer></script>
 * Ele se liga sozinho ao que achar na página:
 *   · campos page_faturamento, page_prolabore, page_custoPJ, page_custoPF
 *     → a página /simulador/;
 *   · o controle mini_range → a prévia da página inicial (o pró-labore acompanha
 *     em 28% do faturamento, nunca abaixo do salário mínimo).
 * O "?v=" no endereço obriga o navegador a buscar o arquivo novo; troque a data
 * sempre que este arquivo mudar, nas duas páginas.
 *
 * ENVIO: este arquivo e as páginas que o usam sobem JUNTOS. Página nova com
 * este arquivo antigo mostra os cartões vazios (foi o que aconteceu em
 * 25/12/2026).
 *
 * Regras de 2027, AS MESMAS da Precificação (assets/js/precificacao.js). A
 * conferência (bastidores, conferencia/confere_simulador.js) prova que os dois
 * motores chegam ao mesmo centavo — se mudar uma regra aqui, mude lá também.
 *
 * FONTE: SÓ NORMA OFICIAL (regra do escritório desde 04/12/2026).
 *
 * EMPRESA — Simples Nacional
 *  - Fator R (LC 123/2006, art. 18, §§ 5º-B, XXI, 5º-J e 5º-M, I): pró-labore
 *    de 28% ou mais do faturamento → Anexo III; abaixo disso → Anexo V.
 *  - Tabelas de 2027–2028 (Res. CGSN 140, Anexos III e V, na redação das
 *    Res. CGSN 196/2026 e 199/2026): faixas 1 a 5 iguais às de hoje; a 6ª cai
 *    para 32,90% no Anexo III e 30,40% no Anexo V. CBS e IBS ficam dentro do
 *    DAS. A faixa sai do faturamento de 12 meses (aqui, o do mês × 12).
 *  - INSS do sócio: 11% do pró-labore, entre o salário mínimo e o teto.
 *  - IR do pró-labore: tabela mensal de 2026 com a redução da Lei 15.270/2025
 *    (art. 3º-A da Lei 9.250/1995).
 *  - Lucro distribuído: isento até R$ 50 mil por mês; acima, 10% sobre o total
 *    (Lei 15.270/2025).
 *
 * AUTÔNOMO — pessoa física
 *  - INSS de 20% sobre o que recebe, entre o salário mínimo e o teto (Lei
 *    8.212/1991, art. 21, caput, e art. 28, III).
 *  - OU INSS de 11% sobre UM salário mínimo — o plano simplificado (Lei
 *    8.212/1991, art. 21, § 2º, I, redação da Lei 12.470/2011): só para quem
 *    trabalha por conta própria, sem relação de trabalho com empresa, e com
 *    "exclusão do direito ao benefício de aposentadoria por tempo de
 *    contribuição". Para contar esse tempo depois, paga a diferença até os 20%,
 *    com juros (§ 3º).
 *  - CBS e IBS de 2027: 10,5% de referência (Resolução do Senado 61/2026), com
 *    60% de redução para nutrição (LC 214/2025, arts. 128, II, e 130) = 4,2%.
 *    Base sem a própria CBS/IBS e sem o ISS (LC 214, art. 12, § 2º, I e V).
 *    Abaixo de R$ 40.500 por ano não é contribuinte (nanoempreendedor, LC 214,
 *    art. 26).
 *  - ISS da cidade: 2%, o mesmo valor inicial da Precificação.
 *  - IR no carnê-leão: base = faturamento − INSS − livro-caixa (os custos, o
 *    ISS e a CBS/IBS).
 *
 * Não inclui créditos de CBS/IBS, o imposto mínimo de quem ganha mais de
 * R$ 600 mil por ano nem o acerto da declaração anual — por isso "aproximado".
 *
 * Virou o ano: troque SALARIO_MINIMO, TETO_INSS e, se mudar, a tabela do IR —
 * aqui E em precificacao.js.
 */
(function (global) {
  'use strict';

  // ── Regras ────────────────────────────────────────────────────────────────
  var SALARIO_MINIMO = 1621.0; // 2026 (Portaria Interministerial MPS/MF nº 13/2026)
  var TETO_INSS = 8475.55; // 2026
  var FATOR_R = 0.28;
  var INSS_SOCIO = 0.11;
  var INSS_AUTONOMO = 0.2;
  var INSS_SIMPLIFICADO = 0.11; // Lei 8.212/1991, art. 21, § 2º, I
  var CBS_IBS = 0.042; // 2027, nutrição
  var ISS = 0.02;
  var NANOEMPREENDEDOR_ANO = 40500;
  var DIVIDENDOS_LIMITE_MES = 50000;
  var DIVIDENDOS_ALIQUOTA = 0.1;

  // [teto do faturamento em 12 meses, alíquota nominal, parcela a deduzir]
  var ANEXO_III = [
    [180000, 0.06, 0],
    [360000, 0.112, 9360],
    [720000, 0.135, 17640],
    [1800000, 0.16, 35640],
    [3600000, 0.21, 125640],
    [4800000, 0.329, 648000] // 32,90% em 2027–2028
  ];
  var ANEXO_V = [
    [180000, 0.155, 0],
    [360000, 0.18, 4500],
    [720000, 0.195, 9900],
    [1800000, 0.205, 17100],
    [3600000, 0.23, 62100],
    [4800000, 0.304, 540000] // 30,40% em 2027–2028
  ];

  // IR mensal (tabela vigente em 2026): [teto da base, alíquota, parcela a deduzir]
  var TABELA_IR = [
    [2428.8, 0, 0],
    [2826.65, 0.075, 182.16],
    [3751.05, 0.15, 394.16],
    [4664.68, 0.225, 675.49],
    [Infinity, 0.275, 908.73]
  ];
  var DESCONTO_SIMPLIFICADO = 607.2;

  function faixaDe(tabela, valor) {
    for (var i = 0; i < tabela.length; i++) if (valor <= tabela[i][0]) return tabela[i];
    return tabela[tabela.length - 1];
  }

  /** IR do mês: tabela sobre a base, menos a redução da Lei 15.270/2025. */
  function irMensal(rendimento, deducoes) {
    var base = Math.max(0, rendimento - Math.max(deducoes, DESCONTO_SIMPLIFICADO));
    var f = faixaDe(TABELA_IR, base);
    var imposto = Math.max(0, base * f[1] - f[2]);
    var reducao = 0;
    if (rendimento <= 5000) reducao = imposto;
    else if (rendimento <= 7350) reducao = Math.max(0, 978.62 - 0.133145 * rendimento);
    return Math.max(0, imposto - reducao);
  }

  /** Alíquota efetiva do Simples pelo faturamento de 12 meses. */
  function efetiva(rbt12, tabela) {
    var f = faixaDe(tabela, rbt12);
    return rbt12 > 0 ? (rbt12 * f[1] - f[2]) / rbt12 : f[1];
  }

  function comoEmpresa(fat, pro, custos) {
    var fatorR = fat > 0 && pro / fat >= FATOR_R;
    var aliquota = efetiva(fat * 12, fatorR ? ANEXO_III : ANEXO_V);
    var das = fat * aliquota;
    var inss = pro > 0 ? Math.min(Math.max(pro, SALARIO_MINIMO), TETO_INSS) * INSS_SOCIO : 0;
    var ir = irMensal(pro, inss);
    var lucro = fat - das - custos - pro;
    var irLucro = lucro > DIVIDENDOS_LIMITE_MES ? lucro * DIVIDENDOS_ALIQUOTA : 0;
    return {
      fatorR: fatorR,
      anexo: fatorR ? 'III' : 'V',
      aliquota: aliquota,
      das: das,
      inss: inss,
      ir: ir,
      irLucro: irLucro,
      custos: custos,
      liquido: fat - das - inss - ir - irLucro - custos
    };
  }

  function comoAutonomo(fat, custos, simplificado) {
    var iss = fat * ISS;
    var t = fat * 12 >= NANOEMPREENDEDOR_ANO ? CBS_IBS : 0;
    var cbsIbs = (t * (fat - iss)) / (1 + t);
    var inss = simplificado
      ? SALARIO_MINIMO * INSS_SIMPLIFICADO
      : Math.min(Math.max(fat, SALARIO_MINIMO), TETO_INSS) * INSS_AUTONOMO;
    var ir = irMensal(fat, inss + custos + iss + cbsIbs);
    return {
      iss: iss,
      cbsIbs: cbsIbs,
      inss: inss,
      ir: ir,
      custos: custos,
      liquido: fat - iss - cbsIbs - inss - ir - custos
    };
  }

  /** Os três cenários para o mesmo faturamento. */
  function simularCenarios(fat, pro, custoPJ, custoPF) {
    return {
      pj: comoEmpresa(fat, pro, custoPJ),
      pf20: comoAutonomo(fat, custoPF, false),
      pf11: comoAutonomo(fat, custoPF, true)
    };
  }

  // ── Tela ──────────────────────────────────────────────────────────────────
  var CENARIOS = ['pj', 'pf20', 'pf11'];
  var NOMES = {
    pj: 'ABRIR EMPRESA (PJ)',
    pf20: 'AUTÔNOMO COM INSS DE 20%',
    pf11: 'AUTÔNOMO COM INSS DE 11%'
  };
  var CURTOS = {
    pj: 'a empresa',
    pf20: 'o autônomo com INSS de 20%',
    pf11: 'o autônomo com INSS de 11%'
  };
  var SEM_DADOS = 'Insira os dados para simular.';

  // Um formatador só, criado uma vez: `toLocaleString` monta um novo a cada
  // chamada, e a tela escreve ~25 valores a cada movimento do controle.
  var REAIS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  function fmt(v) {
    return REAIS.format(v);
  }
  function menos(v) {
    return '- ' + fmt(v);
  }
  function carga(fat, c) {
    return 'Carga Real: ' + (((fat - c.liquido - c.custos) / fat) * 100).toFixed(1) + '%';
  }

  /** O que a tela mostra: [id depois do prefixo, texto]. */
  function textos(fat, r) {
    var pj = r.pj;
    var saida = [
      ['res_pj_fat', fmt(fat)],
      ['res_pj_das', menos(pj.das)],
      ['res_pj_inss', menos(pj.inss)],
      ['res_pj_ir_final', menos(pj.ir)],
      ['res_pj_ir_lucro', menos(pj.irLucro)],
      ['res_pj_custos', menos(pj.custos)],
      ['res_pj_liq', fmt(pj.liquido)],
      ['res_pj_efetiva', carga(fat, pj)],
      [
        'pj-tag',
        (pj.fatorR ? 'FATOR R OK · ANEXO III' : 'ANEXO V') +
          ' (' + (pj.aliquota * 100).toFixed(2).replace('.', ',') + '%)'
      ]
    ];
    ['pf20', 'pf11'].forEach(function (k) {
      var c = r[k];
      saida.push(
        ['res_' + k + '_fat', fmt(fat)],
        ['res_' + k + '_inss', menos(c.inss)],
        ['res_' + k + '_ir_final', menos(c.ir)],
        ['res_' + k + '_iss', menos(c.iss)],
        ['res_' + k + '_cbs', menos(c.cbsIbs)],
        ['res_' + k + '_custos', menos(c.custos)],
        ['res_' + k + '_liq', fmt(c.liquido)],
        ['res_' + k + '_efetiva', carga(fat, c)]
      );
    });
    return saida;
  }

  /** O maior líquido primeiro. Em empate, a ordem da tela (empresa primeiro). */
  function classificar(r) {
    return CENARIOS.slice().sort(function (a, b) {
      return r[b].liquido - r[a].liquido || CENARIOS.indexOf(a) - CENARIOS.indexOf(b);
    });
  }

  // Os elementos são procurados UMA vez e guardados: a tela não muda de
  // estrutura, só de texto. Elemento que a página não tem é ignorado (a prévia
  // da página inicial mostra só o líquido de cada cenário).
  var achados = {};
  function el(prefix, id) {
    var chave = prefix + id;
    if (!(chave in achados)) achados[chave] = document.getElementById(chave);
    return achados[chave];
  }
  function escrever(prefix, id, texto) {
    var e = el(prefix, id);
    if (e && e.textContent !== texto) e.textContent = texto;
  }
  function numero(prefix, id) {
    var e = el(prefix, id);
    var v = e ? parseFloat(e.value) : NaN;
    return v > 0 ? v : 0;
  }

  /**
   * Lê os quatro campos com o prefixo, calcula e escreve tudo na tela.
   * Devolve os três cenários, ou `null` sem faturamento.
   */
  function calcularTudo(prefix) {
    var fat = numero(prefix, 'faturamento');
    var vText = el(prefix, 'vencedor-text');
    if (fat <= 0) {
      escrever(prefix, 'vencedor-text', SEM_DADOS);
      escrever(prefix, 'vencedor-economia', '');
      return null;
    }
    var r = simularCenarios(
      fat,
      numero(prefix, 'prolabore'),
      numero(prefix, 'custoPJ'),
      numero(prefix, 'custoPF')
    );
    textos(fat, r).forEach(function (t) {
      escrever(prefix, t[0], t[1]);
    });

    // Veredito: o maior líquido, e quanto ele ganha do segundo colocado.
    var ordem = classificar(r);
    var primeiro = ordem[0];
    var segundo = ordem[1];
    escrever(prefix, 'vencedor-text', NOMES[primeiro]);
    escrever(
      prefix,
      'vencedor-economia',
      'Sobra ' + fmt(r[primeiro].liquido - r[segundo].liquido) +
        ' por mês a mais que ' + CURTOS[segundo] + '.'
    );
    if (vText) {
      vText.classList.toggle('text-brand', primeiro === 'pj');
      vText.classList.toggle('text-gray-500', primeiro !== 'pj');
    }
    CENARIOS.forEach(function (k) {
      var card = el(prefix, 'card-' + k);
      if (card) card.classList.toggle('card-active', k === primeiro);
    });
    return r;
  }

  /**
   * Pró-labore da prévia: 28% do faturamento (o mínimo do Fator R), nunca
   * abaixo do salário mínimo. `fat * 28 / 100` e não `fat * 0.28`: 6000 × 0,28
   * dá 1680,0000000000002 em ponto flutuante, e o arredondamento para cima
   * virava 1681.
   */
  function proLaboreDaPrevia(fat) {
    return Math.max(Math.ceil((fat * 28) / 100), SALARIO_MINIMO);
  }

  /** Um cálculo por quadro de tela, por mais eventos que cheguem nesse
   *  meio-tempo — o controle deslizante dispara dezenas por segundo. */
  function umPorQuadro(fn) {
    var pendente = false;
    var agendar =
      global.requestAnimationFrame ||
      function (f) {
        return setTimeout(f, 16);
      };
    return function () {
      if (pendente) return;
      pendente = true;
      agendar(function () {
        pendente = false;
        fn();
      });
    };
  }

  /** A página /simulador/: os quatro campos recalculam tudo. */
  function ligarPagina() {
    if (!el('page_', 'faturamento')) return;
    var atualizar = umPorQuadro(function () {
      calcularTudo('page_');
    });
    ['faturamento', 'prolabore', 'custoPJ', 'custoPF'].forEach(function (id) {
      var campo = el('page_', id);
      if (campo) campo.addEventListener('input', atualizar);
    });
    calcularTudo('page_');
  }

  /** A prévia da página inicial: só o faturamento muda; o pró-labore acompanha
   *  e as barras mostram o líquido de cada cenário, em proporção ao maior. */
  function ligarPrevia() {
    var controle = el('mini_', 'range');
    if (!controle) return;
    var desenhar = function () {
      var fat = Number(controle.value) || 0;
      var campoFat = el('mini_', 'faturamento');
      var campoPro = el('mini_', 'prolabore');
      if (campoFat) campoFat.value = fat;
      if (campoPro) campoPro.value = proLaboreDaPrevia(fat);
      escrever('mini_', 'fat_txt', fmt(fat));
      var r = calcularTudo('mini_');
      if (!r) return;
      var maior = Math.max(r.pj.liquido, r.pf20.liquido, r.pf11.liquido, 1);
      CENARIOS.forEach(function (k) {
        var barra = el('mini_', 'barra_' + k);
        if (barra) barra.style.width = Math.max(3, (r[k].liquido / maior) * 100) + '%';
      });
    };
    controle.addEventListener('input', umPorQuadro(desenhar));
    desenhar();
  }

  function ligar() {
    ligarPagina();
    ligarPrevia();
  }

  // Liga sozinho na página. Na conferência do Node não há página de verdade, e
  // ali só a conta interessa.
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar);
    else ligar();
  }

  simularCenarios.SALARIO_MINIMO = SALARIO_MINIMO;
  simularCenarios.irMensal = irMensal;
  simularCenarios.proLaboreDaPrevia = proLaboreDaPrevia;
  global.calcularTudo = calcularTudo;
  global.simularCenarios = simularCenarios;
})(window);
