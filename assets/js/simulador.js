/*
 * Motor do Simulador Fiscal (PF x PJ) do site CONFRONT.
 *
 * Copiado SEM ALTERAÇÃO de dentro do index.html (era a função calcularTudo do
 * modal da calculadora). Mora aqui para a página inicial (prévia) e a página
 * /simulador/ usarem a MESMA conta. Mudou uma faixa de IRPF ou do Simples?
 * Muda só aqui.
 *
 * Uso: calcularTudo('prefixo_') lê os campos prefixo_faturamento,
 * prefixo_prolabore, prefixo_custoPJ e prefixo_custoPF e escreve o resultado
 * nos elementos com o mesmo prefixo.
 */
// --- MOTOR DE CÁLCULO ---
// Prefixo permite usar a mesma função para a calculadora da página (page_) e do modal (modal_)
function calcularTudo(prefix) {
    const getVal = (id) => parseFloat(document.getElementById(prefix + id)?.value) || 0;
    const setTxt = (id, txt) => { 
        const el = document.getElementById(prefix + id);
        if(el) el.innerText = txt; 
    };
    
    const fat = getVal('faturamento');
    const pro = getVal('prolabore');
    const cPJ = getVal('custoPJ');
    const cPF = getVal('custoPF');

    if (fat === 0) return; // Evita cálculo zerado inicial

    // --- Motor de Cálculo IRPF 2026 ---
    function getMemoriaIRPF(rendimento) {
        const descSimp = 564.80;
        const base = Math.max(0, rendimento - descSimp);
        let aliq = 0; let ded = 0; let faixa = "";

        if (base <= 2428.80) { aliq = 0; ded = 0; faixa = "Isento"; }
        else if (base <= 2826.65) { aliq = 0.075; ded = 182.16; faixa = "7,5%"; }
        else if (base <= 3751.05) { aliq = 0.15; ded = 394.16; faixa = "15%"; }
        else if (base <= 4664.68) { aliq = 0.225; ded = 675.49; faixa = "22,5%"; }
        else { aliq = 0.275; ded = 908.73; faixa = "27,5%"; }

        const irNormal = Math.max(0, (base * aliq) - ded);
        let redLei = 0;

        if (rendimento <= 5000) { redLei = irNormal; }
        else if (rendimento <= 7350) { 
            redLei = 978.62 - (0.133145 * rendimento); 
        }

        return {
            base, aliq: aliq * 100, ded, faixa, redLei: Math.max(0, redLei), 
            final: Math.max(0, irNormal - redLei)
        };
    }

    // --- TABELAS SIMPLES NACIONAL 2025 ---
    // Formato: [LimiteSuperior, Aliquota, Dedução]
    const tabelaAnexo3 = [
        { limite: 180000, aliq: 0.060, ded: 0 },
        { limite: 360000, aliq: 0.112, ded: 9360 },
        { limite: 720000, aliq: 0.135, ded: 17640 },
        { limite: 1800000, aliq: 0.160, ded: 35640 },
        { limite: 3600000, aliq: 0.210, ded: 125640 },
        { limite: 4800000, aliq: 0.330, ded: 648000 }
    ];

    const tabelaAnexo5 = [
        { limite: 180000, aliq: 0.155, ded: 0 },
        { limite: 360000, aliq: 0.180, ded: 4500 },
        { limite: 720000, aliq: 0.195, ded: 9900 },
        { limite: 1800000, aliq: 0.205, ded: 17100 },
        { limite: 3600000, aliq: 0.230, ded: 62100 },
        { limite: 4800000, aliq: 0.305, ded: 540000 }
    ];

    function calcularSimples(rbt12, tabela) {
        // Encontrar a faixa
        let faixa = tabela.find(f => rbt12 <= f.limite);
        if (!faixa) faixa = tabela[tabela.length - 1]; // Pega a última se passar

        // Fórmula: ((RBT12 * Aliq) - Ded) / RBT12
        // Para a primeira faixa, a dedução é zero, então efetiva == nominal.
        let aliqEfetiva = ((rbt12 * faixa.aliq) - faixa.ded) / rbt12;
        
        return aliqEfetiva;
    }

    // --- Cálculos PJ ---
    // RBT12: Extrapolação do faturamento mensal para 12 meses
    const rbt12 = fat * 12;

    // Fator R: Prolabore / Faturamento Mensal
    const fatorR = (pro / fat) >= 0.28;
    
    // Define qual tabela usar
    let aliqEfetivaDAS = 0;
    let nomeTabela = "";

    if (fatorR) {
        // Fator R >= 28% -> Anexo III
        aliqEfetivaDAS = calcularSimples(rbt12, tabelaAnexo3);
        nomeTabela = "ANEXO III (Reduzido)";
    } else {
        // Fator R < 28% -> Anexo V
        aliqEfetivaDAS = calcularSimples(rbt12, tabelaAnexo5);
        nomeTabela = "ANEXO V (Padrão)";
    }

    const das = fat * aliqEfetivaDAS;
    const inssPJ = Math.min(pro, 8157.47) * 0.11;
    const mPJ = getMemoriaIRPF(pro);
    const liqPJ = fat - das - inssPJ - mPJ.final - cPJ;

    // --- Cálculos PF ---
    const inssPF = Math.min(fat, 8157.47) * 0.2;
    const issPF = fat * 0.03;
    const mPF = getMemoriaIRPF(fat);
    const liqPF = fat - inssPF - issPF - mPF.final - cPF;

    // --- Formatação ---
    const fmt = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const fmtAliq = (v) => (v * 100).toFixed(2) + "%";

    // --- Renderização PJ ---
    setTxt('res_pj_fat', fmt(fat));
    setTxt('res_pj_das', "- " + fmt(das));
    setTxt('res_pj_inss', "- " + fmt(inssPJ));
    setTxt('res_pj_ir_final', "- " + fmt(mPJ.final));
    setTxt('res_pj_custos', "- " + fmt(cPJ));
    setTxt('res_pj_liq', fmt(liqPJ));
    setTxt('res_pj_efetiva', "Carga Real: " + (((fat-liqPJ-cPJ)/fat)*100).toFixed(1) + "%");
    
    // Mostra a alíquota efetiva calculada e qual anexo foi usado
    setTxt('pj-tag', fatorR ? `FATOR R OK (${fmtAliq(aliqEfetivaDAS)})` : `${nomeTabela} (${fmtAliq(aliqEfetivaDAS)})`);
    
    // Para o modal que agrupa retenções
    setTxt('res_pj_retidos', "- " + fmt(inssPJ + mPJ.final));

    // --- Renderização PF ---
    setTxt('res_pf_fat', fmt(fat));
    setTxt('res_pf_inss', "- " + fmt(inssPF));
    setTxt('res_pf_iss', "- " + fmt(issPF));
    setTxt('res_pf_ir_final', "- " + fmt(mPF.final));
    setTxt('res_pf_custos', "- " + fmt(cPF));
    setTxt('res_pf_liq', fmt(liqPF));
    setTxt('res_pf_efetiva', "Carga Real: " + (((fat-liqPF-cPF)/fat)*100).toFixed(1) + "%");

    // --- Verdict ---
    const vText = document.getElementById(prefix + 'vencedor-text');
    const vEco = document.getElementById(prefix + 'vencedor-economia');
    const cPJ_el = document.getElementById(prefix + 'card-pj');
    const cPF_el = document.getElementById(prefix + 'card-pf');

    if(vText && vEco && cPJ_el && cPF_el) {
        if (liqPJ > liqPF) { // Lucro PJ Maior = Melhor
            vText.innerText = "ABRIR EMPRESA (PJ)";
            vText.classList.remove('text-gray-500'); vText.classList.add('text-brand');
            vEco.innerText = "Sua economia líquida é de " + fmt(liqPJ - liqPF) + " por mês.";
            cPJ_el.classList.add('card-active'); cPF_el.classList.remove('card-active');
        } else {
            vText.innerText = "Existe a Vantagem financeira de ser autônomo (PF)";
            vText.classList.remove('text-brand'); vText.classList.add('text-gray-500');
            vEco.innerText = "Neste cenário, o CPF é " + fmt(liqPF - liqPJ) + " mais vantajoso.";
            cPF_el.classList.add('card-active'); cPJ_el.classList.remove('card-active');
        }
    }
}
