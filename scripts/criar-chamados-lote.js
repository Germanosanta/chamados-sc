#!/usr/bin/env node
'use strict';

// Abre chamados de frota (coleção `chamados`, CHM-xxxx) em lote a partir de
// scripts/dados/lote-chamados-*.json, com o mesmo formato da abertura pela
// tela Novo Chamado (useCriarChamado, v3/src/hooks/useChamados.ts):
// numeração em transação no contador configuracoes/contadorChamados (nunca
// abaixo do maior número existente e nunca reaproveitando um número), token
// e espelho em acompanhamento_publico, e registro em auditoria. O
// equipamento vem do cadastro (v3/src/data/equipamentos.json).
// Não duplica: item já aberto neste lote (loteId + loteItem) é pulado.
// Simula por padrão; grava só com APLICAR=1.
//
// Uso: GOOGLE_APPLICATION_CREDENTIALS=<sa.json> [APLICAR=1] node criar-chamados-lote.js dados/lote-chamados-x.json

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PROJECT_ID = 'chamdos-sc';
const AUTOR = 'Abertura em lote';
const BUCKETS = { 'Solinftec KRT': 'Karitel', 'Solinftec RDM': 'Rio do Meio', 'Rádio': 'Rádio', 'John Deere': 'John Deere' };
const PRIORIDADES = ['Baixa', 'Média', 'Alta', 'Urgente'];
const formatar = (n) => `CHM-${String(n).padStart(4, '0')}`;
const numero = (num) => {
  const m = /^CHM-(\d{1,6})$/.exec(num || '');
  return m ? Number(m[1]) : 0;
};

function dataHoraBR(d) {
  const tz = { timeZone: 'America/Sao_Paulo' };
  const data = d.toLocaleDateString('pt-BR', { ...tz, day: '2-digit', month: '2-digit', year: 'numeric' });
  const hora = d.toLocaleTimeString('pt-BR', { ...tz, hour: '2-digit', minute: '2-digit' });
  return `${data} às ${hora}`;
}

async function main() {
  const arquivo = path.resolve(__dirname, process.argv[2] || '');
  const lote = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  const equipamentos = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'v3', 'src', 'data', 'equipamentos.json'), 'utf8'));
  const aplicar = process.env.APLICAR === '1';

  const admin = require('firebase-admin');
  admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId: PROJECT_ID });
  const db = admin.firestore();
  console.log(`Modo: ${aplicar ? 'APLICAR (grava no Firestore)' : 'SIMULAÇÃO (não grava nada)'} | lote ${lote.lote} | ${lote.itens.length} itens`);

  const categorias = ((await db.collection('configuracoes').doc('categoriasChamado').get()).data() || {}).lista;
  const jaAbertos = await db.collection('chamados').where('loteId', '==', lote.lote).get();
  const itensAbertos = new Map(jaAbertos.docs.map((d) => [d.data().loteItem, d.id]));

  const planos = lote.itens.map((item, i) => {
    const pre = `item ${i + 1} (${item.equipamento})`;
    const candidatos = equipamentos.filter((e) => e.c === String(item.equipamento));
    if (candidatos.length !== 1) throw new Error(`${pre}: ${candidatos.length} equipamentos com esse código no cadastro`);
    const categoria = item.categoria || lote.categoria;
    const bucket = item.bucket || lote.bucket;
    const prior = item.prioridade || lote.prioridade || 'Média';
    const desc = (item.texto || lote.texto || '').trim();
    if (!categoria) throw new Error(`${pre}: sem categoria`);
    if (Array.isArray(categorias) && categorias.length && !categorias.includes(categoria)) throw new Error(`${pre}: categoria "${categoria}" não está nas categorias configuradas`);
    if (!(bucket in BUCKETS)) throw new Error(`${pre}: Fazenda/Sistema "${bucket}" inválida`);
    if (!PRIORIDADES.includes(prior)) throw new Error(`${pre}: prioridade "${prior}" inválida`);
    if (!desc) throw new Error(`${pre}: sem descrição`);
    const cultura = item.cultura ?? lote.cultura ?? '';
    return { i: i + 1, equip: candidatos[0], categoria, bucket, prior, desc, cultura, existente: itensAbertos.get(i + 1) };
  });

  for (const p of planos) {
    console.log(
      `${String(p.i).padStart(2)}. ${p.existente ? `já aberto (${p.existente}), pulado` : 'abrir'} · ${p.equip.e} · ${p.categoria} · ${p.bucket} · ${p.cultura || 'sem cultura'} · ${p.prior} · "${p.desc}"`,
    );
  }

  const nums = await db.collection('chamados').select('num').get();
  const maiorExistente = nums.docs.reduce((m, d) => Math.max(m, numero(d.data().num), numero(d.id)), 0);
  const contadorRef = db.collection('configuracoes').doc('contadorChamados');
  console.log(`Maior número existente: ${formatar(maiorExistente)} | contador: ${((await contadorRef.get()).data() || {}).ultimoNumero ?? '—'}`);

  if (!aplicar) {
    console.log('Simulação concluída. Nada foi gravado.');
    return;
  }

  let abertos = 0;
  for (const p of planos.filter((x) => !x.existente)) {
    const agora = new Date();
    const iso = agora.toISOString();
    const token = crypto.randomUUID();
    const num = await db.runTransaction(async (tx) => {
      const snap = await tx.get(contadorRef);
      const contador = typeof (snap.data() || {}).ultimoNumero === 'number' ? snap.data().ultimoNumero : 0;
      let n = Math.max(contador, maiorExistente) + 1;
      while ((await tx.get(db.collection('chamados').doc(formatar(n)))).exists) n += 1;
      const novo = formatar(n);
      tx.set(contadorRef, { ultimoNumero: n, _updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      tx.create(db.collection('chamados').doc(novo), {
        num: novo,
        titulo: p.equip.e || `${p.equip.c} ${p.equip.d}`,
        cultura: p.cultura,
        resp: '',
        data: iso.slice(0, 10),
        status: 'Aberto',
        bucket: p.bucket,
        desc: p.desc,
        prior: p.prior,
        categoria: p.categoria,
        solicitante: lote.solicitante || AUTOR,
        observacoes: '',
        fotos: [],
        pecasUsadas: [],
        equipCodigo: p.equip.c,
        equipModelo: p.equip.m,
        equipGrupo: p.equip.g,
        equipStatus: p.equip.s,
        abertoPor: AUTOR,
        dataHoraAbertura: dataHoraBR(agora),
        dataHoraISO: iso,
        tokenPublico: token,
        loteId: lote.lote,
        loteItem: p.i,
        _updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      return novo;
    });
    // Mesmo espelho público que montarDadosPublicos() (v3/src/utils/acompanhamentoPublico.ts) grava na abertura.
    await db.collection('acompanhamento_publico').doc(token).set({
      num,
      assunto: p.equip.e || `${p.equip.c} ${p.equip.d}`,
      setor: BUCKETS[p.bucket],
      status: 'Aberto',
      abertoEm: iso,
      atualizadoEm: iso,
      encerradoEm: null,
      _updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    await db.collection('auditoria').doc(`log_${Date.now()}_${num}`).set({
      ts: new Date().toISOString(),
      tipo: 'abriu',
      usuario: AUTOR,
      login: '',
      detalhe: `Chamado ${num} aberto em lote (${lote.lote}): ${p.equip.e}`,
      chamado: num,
    });
    abertos += 1;
    console.log(`${num} aberto · ${p.equip.e} · ${p.categoria} · "${p.desc}"`);
  }
  console.log(`Chamados abertos: ${abertos}`);
}

main().catch((e) => {
  console.error(`Erro: ${e.message}`);
  process.exitCode = 1;
});
