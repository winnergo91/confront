/*
 * Motor da Precificação (a partir da planilha "Precificação Nutri" do escritório).
 *
 * A pergunta: quanto cobrar por consulta para colocar no bolso o valor que a
 * pessoa quer, depois de pagar custos fixos, taxas e TODOS os tributos — como
 * EMPRESA (CNPJ no Simples Nacional) ou como AUTÔNOMO (pessoa física, CPF).
 *
 * Regras de 2027. FONTE: SÓ NORMA OFICIAL (lei, resolução, órgão) — regra do
 * escritório desde 04/12/2026; interpretação maleável é com o contador, nunca
 * com blog. Conferidas em 04/12/2026:
 *
 * EMPRESA — Simples Nacional, Anexo III
 *  - Fator R (LC 123/2006, art. 18): pró-labore de 28% do faturamento para
 *    ficar no Anexo III, e não no V; nunca abaixo de um salário mínimo
 *    (Portaria Interministerial MPS/MF nº 13/2026: salário de contribuição
 *    entre R$ 1.621,00 e R$ 8.475,55).
 *  - DAS pelo Anexo III da LC 123 na redação de 2027–2028 (LC 214/2025, Anexo
 *    XX): faixas 1 a 5 iguais às de hoje; a 6ª passa a 32,90%. A faixa vem do
 *    faturamento de 12 meses — acima de R$ 15 mil por mês sai da 1ª. CBS e IBS
 *    ficam dentro do DAS.
 *  - INSS do sócio: 11% do pró-labore, até o teto.
 *  - IR do pró-labore: tabela mensal da Receita ("Tributação de 2026") com a
 *    redução da Lei 15.270/2025 (art. 3º-A da Lei 9.250/1995): até R$ 5.000,
 *    imposto zero; de R$ 5.000,01 a R$ 7.350, redução de 978,62 − 0,133145 × R.
 *  - Lucro distribuído: isento até R$ 50 mil por mês por empresa; acima, 10%
 *    retidos sobre o TOTAL (Lei 15.270/2025).
 *
 * AUTÔNOMO — pessoa física
 *  - CBS e IBS a partir de 2027 (LC 214/2025). Nutrição: 60% de redução (art.
 *    130 e Anexo III, item 22, NBS 1.2301.99.00). Referência de 2027: 10,5%
 *    (Resolução do Senado 61/2026; o TCU tinha calculado 11,3%), que a lei
 *    divide em CBS 10,4% (art. 347) + IBS 0,1% (art. 344). Com a redução:
 *    4,16% + 0,04% = 4,2%, valor inicial do campo editável na tela
 *    (confirmado pelo escritório em 23/12/2026).
 *  - Base da CBS/IBS (LC 214, art. 12, § 2º): não inclui a própria CBS/IBS
 *    (inciso I — "por fora") nem, de 2026 a 2032, o ISS (inciso V).
 *  - Nanoempreendedor (LC 214, art. 26, IV): pessoa física com receita abaixo
 *    de 50% do limite do MEI (R$ 40.500 por ano) não é contribuinte. Quem é se
 *    inscreve no CNPJ da Pessoa Física com Atividade Econômica (Receita
 *    Federal) — o "CNPJ técnico", que não transforma ninguém em empresa.
 *  - ISS da cidade (continua até 2028).
 *  - INSS de 20% sobre o que recebe (contribuinte individual atendendo pessoa
 *    física), entre o salário mínimo e o teto.
 *  - IR no carnê-leão: base = faturamento − INSS − livro-caixa. Transporte e
 *    locomoção NÃO são dedutíveis, salvo representante comercial (Receita
 *    Federal, Perguntas e Respostas IRPF 2026 e página "Carnê-leão —
 *    Deduções").
 *
 * Não inclui: créditos de CBS/IBS nas compras do autônomo, o imposto mínimo
 * de quem ganha mais de R$ 600 mil por ano e o acerto da declaração anual —
 * por isso "aproximado".
 *
 * Virou o ano: troque SALARIO_MINIMO, TETO_INSS e, se mudar, a tabela do IR.
 */
(function (global) {
  'use strict';

  var SALARIO_MINIMO = 1621.00;   // 2026 (Portaria Interministerial MPS/MF nº 13/2026)
  var TETO_INSS = 8475.55;        // 2026
  var FATOR_R = 0.28;
  var INSS_SOCIO = 0.11;
  var INSS_AUTONOMO = 0.20;
  var NANOEMPREENDEDOR_ANO = 40500;  // abaixo disto, o autônomo não paga CBS/IBS
  var DIVIDENDOS_LIMITE_MES = 50000;
  var DIVIDENDOS_ALIQUOTA = 0.10;

  // Simples Nacional, Anexo III: [teto de faturamento em 12 meses, nominal, dedução].
  var ANEXO_III = [
    [180000, 0.060, 0],
    [360000, 0.112, 9360],
    [720000, 0.135, 17640],
    [1800000, 0.160, 35640],
    [3600000, 0.210, 125640],
    [4800000, 0.329, 648000]   // 32,90% em 2027–2028 (LC 214/2025, Anexo XX)
  ];

  // IR mensal (tabela vigente em 2026): [teto da base, alíquota, parcela a deduzir].
  var TABELA_IR = [
    [2428.80, 0, 0],
    [2826.65, 0.075, 182.16],
    [3751.05, 0.15, 394.16],
    [4664.68, 0.225, 675.49],
    [Infinity, 0.275, 908.73]
  ];
  var DESCONTO_SIMPLIFICADO = 607.20;

  /** IR do mês: tabela sobre a base, menos a redução da Lei 15.270/2025. */
  function irMensal(rendimento, deducoes) {
    var base = Math.max(0, rendimento - Math.max(deducoes, DESCONTO_SIMPLIFICADO));
    var faixa = TABELA_IR.find(function (f) { return base <= f[0]; });
    var imposto = Math.max(0, base * faixa[1] - faixa[2]);
    var reducao = 0;
    if (rendimento <= 5000) reducao = imposto;
    else if (rendimento <= 7350) reducao = Math.max(0, 978.62 - 0.133145 * rendimento);
    return Math.max(0, imposto - reducao);
  }

  /** Faixa do Simples pelo faturamento de 12 meses (o do mês × 12). */
  function simples(faturamentoMes) {
    var rbt12 = faturamentoMes * 12;
    var i = ANEXO_III.findIndex(function (f) { return rbt12 <= f[0]; });
    if (i < 0) i = ANEXO_III.length - 1;
    var f = ANEXO_III[i];
    var efetiva = rbt12 > 0 ? (rbt12 * f[1] - f[2]) / rbt12 : f[1];
    return { faixa: i + 1, aliquota: efetiva };
  }

  function custosTotais(c) {
    return c.consultorio + c.marketing + c.transporte + c.contabilidade + c.outros;
  }

  /** Tudo o que sai de um faturamento F como EMPRESA. */
  function comoEmpresa(F, e, comDividendos) {
    var custos = custosTotais(e.custos);
    var s = simples(F);
    var das = F * s.aliquota;
    var taxas = F * e.taxasPct / 100;
    var vinteOito = F * FATOR_R;
    var proLabore = Math.max(vinteOito, SALARIO_MINIMO);
    var inss = Math.min(proLabore, TETO_INSS) * INSS_SOCIO;
    var ir = irMensal(proLabore, inss);
    var lucro = F - das - taxas - custos - proLabore;
    var irLucro = comDividendos && lucro > DIVIDENDOS_LIMITE_MES ? lucro * DIVIDENDOS_ALIQUOTA : 0;
    return {
      faturamento: F, custos: custos, taxas: taxas,
      imposto: das, impostoPct: s.aliquota, faixaSimples: s.faixa,
      proLabore: proLabore,
      baseInss: vinteOito < SALARIO_MINIMO ? 'piso' : proLabore > TETO_INSS ? 'teto' : 'fator',
      inss: inss, ir: ir, irLucro: irLucro, lucro: lucro,
      sobra: F - das - taxas - custos - inss - ir - irLucro
    };
  }

  /** Tudo o que sai de um faturamento F como AUTÔNOMO. */
  function comoAutonomo(F, e, comCbs) {
    var custos = custosTotais(e.custos);
    var t = comCbs ? e.cbsIbsPct / 100 : 0;
    var iss = F * e.issPct / 100;
    // Base = o que o paciente paga, sem a própria CBS/IBS e sem o ISS (LC 214,
    // art. 12, § 2º, I e V). F = base + CBS + ISS e CBS = t × base, então
    // CBS = t × (F − ISS) / (1 + t).
    var cbsIbs = t * (F - iss) / (1 + t);
    var taxas = F * e.taxasPct / 100;
    var baseInss = Math.min(Math.max(F, SALARIO_MINIMO), TETO_INSS);
    var inss = baseInss * INSS_AUTONOMO;
    // Livro-caixa: despesas da atividade, menos transporte (não dedutível).
    var livroCaixa = custos - e.custos.transporte + taxas + iss + cbsIbs;
    var ir = irMensal(F, inss + livroCaixa);
    return {
      faturamento: F, custos: custos, taxas: taxas,
      imposto: cbsIbs + iss, cbsIbs: cbsIbs, iss: iss, pagaCbs: comCbs,
      baseInss: F < SALARIO_MINIMO ? 'piso' : F > TETO_INSS ? 'teto' : 'fator',
      inss: inss, ir: ir, irLucro: 0,
      sobra: F - cbsIbs - iss - taxas - custos - inss - ir
    };
  }

  /** Menor faturamento cuja sobra chega a `alvo` (a sobra cresce com F). */
  function resolver(alvo, sobraDe) {
    var lo = 0, hi = 1000;
    while (sobraDe(hi) < alvo) { hi *= 2; if (hi > 1e9) return null; }
    for (var i = 0; i < 200; i++) {
      var meio = (lo + hi) / 2;
      if (sobraDe(meio) >= alvo) hi = meio; else lo = meio;
    }
    return hi;
  }

  /**
   * As duas regras com "degrau" (CBS do autônomo a partir de R$ 40.500 por ano;
   * 10% sobre lucro acima de R$ 50 mil por mês) fazem a sobra cair de uma vez
   * ao cruzar o limite. Por isso a conta tenta primeiro sem o degrau e só o
   * aplica se o resultado passar do limite.
   */
  function faturamentoPara(alvo, regime, e) {
    if (regime === 'autonomo') {
      var semCbs = resolver(alvo, function (F) { return comoAutonomo(F, e, false).sobra; });
      if (semCbs !== null && semCbs * 12 < NANOEMPREENDEDOR_ANO) return semCbs;
      return resolver(alvo, function (F) { return comoAutonomo(F, e, true).sobra; });
    }
    var semDiv = resolver(alvo, function (F) { return comoEmpresa(F, e, false).sobra; });
    if (semDiv !== null && comoEmpresa(semDiv, e, false).lucro <= DIVIDENDOS_LIMITE_MES) return semDiv;
    return resolver(alvo, function (F) { return comoEmpresa(F, e, true).sobra; });
  }

  /** O detalhamento de um faturamento F no regime pedido. */
  function detalhar(F, regime, e) {
    if (regime === 'autonomo') return comoAutonomo(F, e, F * 12 >= NANOEMPREENDEDOR_ANO);
    var semDiv = comoEmpresa(F, e, false);
    return semDiv.lucro > DIVIDENDOS_LIMITE_MES ? comoEmpresa(F, e, true) : semDiv;
  }

  function precificar(entrada) {
    var n = function (v) { return Number(v) || 0; };
    var c = entrada.custos || {};
    var e = {
      custos: {
        consultorio: n(c.consultorio), marketing: n(c.marketing), transporte: n(c.transporte),
        contabilidade: n(c.contabilidade), outros: n(c.outros)
      },
      taxasPct: n(entrada.taxasPct),
      cbsIbsPct: n(entrada.cbsIbsPct),
      issPct: n(entrada.issPct)
    };
    var regime = entrada.regime === 'autonomo' ? 'autonomo' : 'empresa';
    var outro = regime === 'autonomo' ? 'empresa' : 'autonomo';
    var consultas = n(entrada.consultas);
    var noBolso = n(entrada.renda);
    var meta = n(entrada.meta);
    if (consultas <= 0 || e.taxasPct + e.issPct >= 100 || e.cbsIbsPct >= 100) return null;

    var F = faturamentoPara(noBolso, regime, e);
    if (F === null) return null;
    var d = detalhar(F, regime, e);
    var valorConsulta = F / consultas;
    var Fmeta = faturamentoPara(meta, regime, e);
    var Fequilibrio = faturamentoPara(0, regime, e);

    // O outro regime, nas duas perguntas que importam: quanto cobrar para o
    // mesmo bolso, e quanto sobra cobrando o mesmo preço.
    var Foutro = faturamentoPara(noBolso, outro, e);
    var outroMesmoPreco = detalhar(F, outro, e);

    d.regime = regime;
    d.valorConsulta = valorConsulta;
    d.trimestral = valorConsulta * 3;
    d.semestral = valorConsulta * 6;
    d.pontoEquilibrio = Fequilibrio !== null && valorConsulta > 0 ? Fequilibrio / valorConsulta : null;
    d.metaValorConsulta = Fmeta !== null ? Fmeta / consultas : null;
    d.metaConsultas = Fmeta !== null && valorConsulta > 0 ? Fmeta / valorConsulta : null;
    d.outro = {
      regime: outro,
      valorConsulta: Foutro !== null ? Foutro / consultas : null,
      sobraMesmoPreco: outroMesmoPreco.sobra
    };
    d.salarioMinimo = SALARIO_MINIMO;
    d.tetoInss = TETO_INSS;
    return d;
  }

  // Exposto para a conferência das contas (o exemplo da Receita bate com ele).
  precificar.irMensal = irMensal;
  global.precificar = precificar;
})(window);
