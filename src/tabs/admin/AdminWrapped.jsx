import React, { useState } from 'react';
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { db } from "../../firebase.js";
import { CARD, SL, CYN, GRN, PNK, Btn } from "../../theme.jsx";
import { JEEP_LIST, CHANNELS, weekKeyFromTs } from "../../data.js";
import { aviso } from "../../aviso.jsx";

// ── EDUCA WRAPPED ────────────────────────────────────────────────────────────
// Junta num só sítio tudo o que a app sabe sobre o ano de cada jovem e deixa
// descarregar em CSV (para abrir no Excel e cruzar com dados de fora) ou em
// JSON (para alimentar uma página de "cartas" ao estilo Spotify Wrapped).
//
// Só lê. Não escreve nada em lado nenhum.

const JOVENS = JEEP_LIST.filter(j => !["teresa", "ricardo", "demo", "admin"].includes(j.username));

// Palavras que não contam para a nuvem de palavras (artigos, verbos vazios...).
const VAZIAS = new Set(["de","da","do","e","a","o","as","os","um","uma","que","com","para","por","em","no","na","nos","nas","se","ao","à","mais","muito","mas","meu","minha","eu","é","foi","ser","estar","tem","the"]);

function limpar(p) {
  return (p || "").toLowerCase().trim().replace(/[.,!?;:"()]/g, "");
}

export default function AdminWrapped({ allShared = {} }) {
  const [aCarregar, setACarregar] = useState(false);
  const [dados, setDados] = useState(null);
  const [ano, setAno] = useState(new Date().getFullYear());

  async function calcular() {
    setACarregar(true);
    try {
      const inicio = new Date(ano, 0, 1).getTime();
      const fim    = new Date(ano + 1, 0, 1).getTime();
      const dentro = ts => ts >= inicio && ts < fim;

      // ── Fórum: lê todos os canais uma vez só ──────────────────────────
      const forum = [];
      for (const c of CHANNELS) {
        const snap = await getDocs(collection(db, "forum", c.id, "posts"));
        snap.forEach(d => forum.push({ canal: c.id, ...d.data() }));
      }

      // ── Votações ──────────────────────────────────────────────────────
      const polls = [];
      (await getDocs(collection(db, "polls"))).forEach(d => polls.push(d.data()));

      const porJovem = [];
      const palavrasGrupo = {};

      for (const j of JOVENS) {
        const u = j.username;
        const uData = allShared[u] || {};
        const hist = (uData.history || []).filter(h => dentro(h.ts || 0));

        // XP e ritmo
        const xp = hist.reduce((s, h) => s + (h.xp || 0), 0);
        const porSemana = {};
        const porMes = {};
        hist.forEach(h => {
          const k = weekKeyFromTs(h.ts);
          porSemana[k] = (porSemana[k] || 0) + (h.xp || 0);
          const m = new Date(h.ts).getMonth();
          porMes[m] = (porMes[m] || 0) + (h.xp || 0);
        });
        const semanas = Object.keys(porSemana).sort();
        const melhorSemana = semanas.sort((a, b) => porSemana[b] - porSemana[a])[0] || null;
        const mesTop = Object.keys(porMes).sort((a, b) => porMes[b] - porMes[a])[0];

        // Semanas seguidas com atividade
        const chaves = Object.keys(porSemana).sort();
        let maiorSeguida = 0, atual = 0, anterior = null;
        chaves.forEach(k => {
          const n = Number(k.split("-W")[1]);
          atual = (anterior !== null && n === anterior + 1) ? atual + 1 : 1;
          anterior = n;
          if (atual > maiorSeguida) maiorSeguida = atual;
        });

        // Fórum
        const meusPosts = forum.filter(p => p.username === u && dentro(p.ts || 0));
        let comentarios = 0, coracoesRecebidos = 0, respostasDadas = 0;
        const porCanal = {};
        meusPosts.forEach(p => {
          porCanal[p.canal] = (porCanal[p.canal] || 0) + 1;
          coracoesRecebidos += (p.reactions?.heart || 0);
        });
        forum.forEach(p => {
          (p.replies || []).forEach(r => { if (r.username === u && dentro(r.ts || 0)) comentarios++; });
          const r = (p.respostas || {})[u];
          if (r && dentro(r.ts || 0)) {
            respostasDadas++;
            coracoesRecebidos += (r.likedBy || []).length;
            // 3 palavras → nuvem de palavras do grupo
            (r.palavras || []).forEach(pal => {
              const w = limpar(pal);
              if (w && !VAZIAS.has(w)) palavrasGrupo[w] = (palavrasGrupo[w] || 0) + 1;
            });
          }
        });
        const canalTop = Object.keys(porCanal).sort((a, b) => porCanal[b] - porCanal[a])[0] || null;

        // Autoavaliação: onde se via no início do ano e onde se vê agora
        const auto = (uData.autoAvaliacaoHistorico || []).filter(a => dentro(a.ts || 0)).sort((a, b) => a.ts - b.ts);
        const primeiraAuto = auto[0]?.scores || null;
        const ultimaAuto   = auto[auto.length - 1]?.scores || null;
        let maiorSubida = null;
        if (primeiraAuto && ultimaAuto) {
          let melhor = -99;
          Object.keys(ultimaAuto).forEach(d => {
            const dif = (ultimaAuto[d] || 0) - (primeiraAuto[d] || 0);
            if (dif > melhor) { melhor = dif; maiorSubida = { dimensao: d, subiu: dif }; }
          });
        }

        // Medalhas e tarefas
        const med = await getDoc(doc(db, "medals", u));
        const medalhas = med.exists() ? (med.data().total || med.data().week || []) : [];
        const tarefas = await getDocs(collection(db, "todos", u, "items"));
        let feitas = 0;
        tarefas.forEach(t => { const d = t.data(); if (d.done && dentro(d.ts || 0)) feitas++; });

        // Votações em que participou
        const votou = polls.filter(p => Object.values(p.votes || {}).some(v =>
          Array.isArray(v) ? v.includes(u) : v === u)).length;

        // Primeira e última coisa que escreveu
        const escritos = [
          ...meusPosts.map(p => ({ ts: p.ts, texto: p.text })),
          ...forum.flatMap(p => (p.replies || []).filter(r => r.username === u).map(r => ({ ts: r.ts, texto: r.text }))),
        ].filter(x => x.texto && dentro(x.ts || 0)).sort((a, b) => a.ts - b.ts);

        porJovem.push({
          nome: j.name, username: u, ano,
          xp, acoes: hist.length,
          semanasAtivas: semanas.length, maiorSequenciaSemanas: maiorSeguida,
          melhorSemana, melhorSemanaXp: melhorSemana ? porSemana[melhorSemana] : 0,
          mesMaisAtivo: mesTop != null ? Number(mesTop) + 1 : null,
          posts: meusPosts.length, comentarios, respostasAPerguntas: respostasDadas,
          coracoesRecebidos, canalPreferido: canalTop,
          medalhas: medalhas.length, tarefasFeitas: feitas, votacoes: votou,
          autoPrimeira: primeiraAuto, autoUltima: ultimaAuto, maiorSubida,
          primeiraCoisaQueEscreveu: escritos[0]?.texto?.slice(0, 200) || null,
          ultimaCoisaQueEscreveu: escritos[escritos.length - 1]?.texto?.slice(0, 200) || null,
        });
      }

      const nuvem = Object.entries(palavrasGrupo).sort((a, b) => b[1] - a[1]).slice(0, 40);
      setDados({ ano, jovens: porJovem, palavrasDoGrupo: nuvem, geradoEm: new Date().toISOString() });
    } catch (e) {
      aviso("Erro a calcular: " + (e?.message || e));
    } finally {
      setACarregar(false);
    }
  }

  function descarregar(nome, conteudo, tipo) {
    const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    const a = document.createElement("a");
    a.href = url; a.download = nome; a.click();
    URL.revokeObjectURL(url);
  }

  function csv() {
    const cols = ["nome","username","ano","xp","acoes","semanasAtivas","maiorSequenciaSemanas",
      "melhorSemana","melhorSemanaXp","mesMaisAtivo","posts","comentarios","respostasAPerguntas",
      "coracoesRecebidos","canalPreferido","medalhas","tarefasFeitas","votacoes"];
    const linhas = [cols.join(";")];
    dados.jovens.forEach(j => linhas.push(cols.map(c => {
      const v = j[c];
      return v == null ? "" : String(v).replace(/;/g, ",");
    }).join(";")));
    // Nuvem de palavras do grupo, por baixo
    linhas.push("", "palavra;vezes");
    dados.palavrasDoGrupo.forEach(([p, n]) => linhas.push(`${p};${n}`));
    descarregar(`educa-wrapped-${ano}.csv`, "﻿" + linhas.join("\n"), "text/csv;charset=utf-8");
  }

  return (
    <div>
      <div style={{ ...CARD, marginBottom: 14 }}>
        <div style={SL}>🎁 EDUCA WRAPPED</div>
        <p style={{ fontSize: 13, color: "#94a3b8", lineHeight: 1.6, margin: "6px 0 14px" }}>
          Junta o ano inteiro de cada jovem: XP, ritmo, fórum, medalhas, tarefas, votações e a
          autoavaliação do princípio e do fim. Só lê — não altera nada.
          O <strong>CSV</strong> abre no Excel para cruzares com dados de fora;
          o <strong>JSON</strong> serve para fazer as cartas ao estilo Spotify.
        </p>
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
          <span style={{ fontSize: 12, color: "#94a3b8", fontWeight: 800 }}>Ano:</span>
          {[ano - 1, ano].map(a => (
            <button key={a} onClick={() => { setAno(a); setDados(null); }} style={{
              fontSize: 12, fontWeight: 900, cursor: "pointer", borderRadius: 8, padding: "5px 12px",
              border: ano === a ? `1.5px solid ${CYN}` : "1px solid rgba(255,255,255,0.1)",
              background: ano === a ? "rgba(50,199,255,0.16)" : "rgba(255,255,255,0.03)",
              color: ano === a ? CYN : "#94a3b8",
            }}>{a}</button>
          ))}
        </div>
        <Btn onClick={calcular} disabled={aCarregar}>
          {aCarregar ? "A juntar tudo…" : "🎁 Calcular o Wrapped"}
        </Btn>
      </div>

      {dados && (
        <>
          <div style={{ ...CARD, marginBottom: 14 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button onClick={csv} style={{ flex: 1, minWidth: 140, padding: "10px", borderRadius: 10, border: "none", cursor: "pointer", background: GRN, color: "#0f172a", fontWeight: 900, fontSize: 12 }}>
                ⬇️ CSV (Excel)
              </button>
              <button onClick={() => descarregar(`educa-wrapped-${ano}.json`, JSON.stringify(dados, null, 2), "application/json")}
                style={{ flex: 1, minWidth: 140, padding: "10px", borderRadius: 10, border: "none", cursor: "pointer", background: PNK, color: "#0f172a", fontWeight: 900, fontSize: 12 }}>
                ⬇️ JSON (cartas)
              </button>
            </div>
          </div>

          {dados.jovens.map(j => (
            <div key={j.username} style={{ ...CARD, marginBottom: 10 }}>
              <div style={{ fontWeight: 900, fontSize: 15, color: CYN, marginBottom: 8 }}>{j.nome}</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(110px,1fr))", gap: 8 }}>
                {[["⚡ XP", j.xp], ["🔥 Semanas seguidas", j.maiorSequenciaSemanas],
                  ["📅 Semanas ativas", j.semanasAtivas], ["🌐 Posts", j.posts],
                  ["💬 Comentários", j.comentarios], ["❤️ Recebidos", j.coracoesRecebidos],
                  ["🏅 Medalhas", j.medalhas], ["✅ Tarefas", j.tarefasFeitas]].map(([l, v]) => (
                  <div key={l} style={{ background: "rgba(0,0,0,0.2)", borderRadius: 10, padding: "8px 10px" }}>
                    <div style={{ fontSize: 10, color: "#64748b", fontWeight: 800 }}>{l}</div>
                    <div style={{ fontSize: 18, fontWeight: 900, color: "#fff" }}>{v}</div>
                  </div>
                ))}
              </div>
              {j.maiorSubida && (
                <div style={{ marginTop: 10, fontSize: 12, color: "#cbd5e1" }}>
                  📈 Onde mais cresceu na autoavaliação: <strong>{j.maiorSubida.dimensao}</strong>
                  {j.maiorSubida.subiu > 0 ? ` (+${j.maiorSubida.subiu})` : " (sem subida)"}
                </div>
              )}
              {j.canalPreferido && (
                <div style={{ fontSize: 12, color: "#cbd5e1", marginTop: 4 }}>
                  📍 Canal onde mais falou: <strong>{j.canalPreferido}</strong>
                </div>
              )}
            </div>
          ))}

          {dados.palavrasDoGrupo.length > 0 && (
            <div style={CARD}>
              <div style={SL}>☁️ AS PALAVRAS DO GRUPO</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                {dados.palavrasDoGrupo.map(([p, n]) => (
                  <span key={p} style={{
                    fontSize: 11 + Math.min(n, 8), fontWeight: 900, color: CYN,
                    background: "rgba(50,199,255,0.10)", border: `1px solid ${CYN}30`,
                    borderRadius: 10, padding: "4px 10px",
                  }}>{p} <span style={{ fontSize: 10, color: "#64748b" }}>{n}</span></span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
