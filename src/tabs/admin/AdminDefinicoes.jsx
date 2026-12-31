import React, { useState, useEffect } from 'react';
import { doc, setDoc, onSnapshot } from "firebase/firestore";
import { db } from "../../firebase.js";
import { CARD, SL, CYN, GRN } from "../../theme.jsx";
import { nowLabel } from "../../data.js";
import AdminCapsulas from "./AdminCapsulas.jsx";
import { aviso } from "../../aviso.jsx";

// ⚙️ Definições: o que se mexe de vez em quando. Saiu do Geral para lá ficar
// só o que precisa da Teresa no dia a dia.
export default function AdminDefinicoes({ allShared }) {
  const [features, setFeatures] = useState({});

  useEffect(() => {
    const unsub = onSnapshot(doc(db, "config", "features"), s => {
      setFeatures(s.exists() ? s.data() : {});
    });
    return unsub;
  }, []);

  async function toggleFeature(key) {
    const newVal = !features[key];
    await setDoc(doc(db, "config", "features"), { [key]: newVal }, { merge: true });
  }

  const FEATURES = [
    { key:"perguntaSemanal", label:"💬 Pergunta da Semana",      desc:"Aparece nas Ações Pendentes do Início, na app deles" },
    { key:"autoAvaliacao",   label:"📊 Autoavaliação",           desc:"Aparece nas Ações Pendentes do Início, na app deles" },
    { key:"satisfacao",      label:"😊 Satisfação",              desc:"Aparece nas Ações Pendentes do Início, na app deles" },
    { key:"rodaVida",        label:"🌸 Roda da Vida",            desc:"A Roda da Vida dentro do separador 🚀 PIA, na app deles" },
  ];
  const emManutencao = !!features.emManutencao;
  const [demoEntradas, setDemoEntradas] = useState([]);
  useEffect(() => onSnapshot(doc(db, "users", "demo"), s =>
    setDemoEntradas([...((s.exists() ? s.data().logins : null) || [])].sort((a, b) => (b.ts || 0) - (a.ts || 0)))
  ), []);

  return (
    <div>
      {/* MODO MANUTENÇÃO */}
      <div onClick={() => toggleFeature("emManutencao")} style={{
        ...CARD, cursor:"pointer", marginBottom:12,
        background: emManutencao ? "rgba(244,63,94,0.10)" : "rgba(0,0,0,0.2)",
        border: emManutencao ? "2px solid rgba(244,63,94,0.5)" : "1px solid rgba(255,255,255,0.07)",
      }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div>
            <div style={{ fontSize:14, fontWeight:900, color: emManutencao ? "#f43f5e" : "#64748b" }}>🔧 Modo Manutenção</div>
            <div style={{ fontSize:11, color:"#475569", marginTop:2 }}>Bloqueia o acesso a todos os users exceto admin e teresa</div>
          </div>
          <div style={{
            background: emManutencao ? "rgba(244,63,94,0.2)" : "rgba(255,255,255,0.06)",
            border: emManutencao ? "1.5px solid rgba(244,63,94,0.6)" : "1.5px solid rgba(255,255,255,0.1)",
            color: emManutencao ? "#f43f5e" : "#64748b",
            borderRadius:20, padding:"6px 18px", fontWeight:900, fontSize:12,
          }}>
            {emManutencao ? "ATIVO 🔒" : "OFF"}
          </div>
        </div>
      </div>

      {/* 0. CONTROLO DE FUNCIONALIDADES */}
      <div style={CARD}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div style={SL}>🎛️ Funcionalidades Ativas</div>
        </div>
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          {FEATURES.map(f => {
            const on = !!features[f.key];
            return (
              <div key={f.key} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 14px", borderRadius:12, background:"rgba(0,0,0,0.2)", border: on ? `1px solid ${GRN}30` : "1px solid rgba(255,255,255,0.05)" }}>
                <div>
                  <div style={{ fontSize:13, fontWeight:800, color: on ? "#f1f5f9" : "#64748b" }}>{f.label}</div>
                  <div style={{ fontSize:10, color:"#475569" }}>{f.desc}</div>
                </div>
                <button onClick={() => toggleFeature(f.key)} style={{
                  background: on ? `${GRN}20` : "rgba(255,255,255,0.06)",
                  border: on ? `1.5px solid ${GRN}60` : "1.5px solid rgba(255,255,255,0.1)",
                  color: on ? GRN : "#64748b",
                  borderRadius:20, padding:"6px 18px", fontWeight:900, fontSize:12, cursor:"pointer",
                  minWidth:70, textAlign:"center",
                }}>
                  {on ? "ON ✓" : "OFF"}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 0a. CÁPSULAS DO TEMPO */}
      <AdminCapsulas allShared={allShared} />

      {/* 0b. UTILIZADOR DEMO */}
      <div style={CARD}>
        <div style={SL}>🎭 Utilizador Demo</div>
        <div style={{ fontSize:11, color:"#475569", marginBottom:12, lineHeight:1.6 }}>
          Partilha o username <span style={{ color:CYN, fontWeight:800 }}>demo</span> com quem queiras (Gulbenkian, colegas, etc.). O fórum é isolado e nenhuma ação afeta os dados reais. Usa o botão abaixo para pré-popular dados realistas.
        </div>
        <button onClick={async () => {
          const { setDoc: sd, addDoc: ad, collection: col, doc: d } = await import("firebase/firestore");
          const now = Date.now();
          await sd(d(db, "userData", "demo"), {
            weekXp: 95, dayStreak: 3, answered: false, autoSaved: false, sSaved: false, piaSaved: false,
            piaUnlocked: { s1:true, s2:true }, featureOverrides: {},
            dScores: { empreendedorismo:7, comunicacao:6, trabalhoEquipa:8, autonomia:5, criatividade:7, lideranca:6, adaptabilidade:8, responsabilidade:7 },
            roda: { saude:6, familia:7, amigos:8, amor:5, financas:4, carreira:7, diversao:8, desenvolvimentoPessoal:6 },
            history: [
              { date:nowLabel(), action:"Respondeu à Pergunta da Semana", ts:now-3600000, xp:15 },
              { date:nowLabel(), action:"Completou missão: Partilha no Fórum", ts:now-7200000, xp:20 },
              { date:nowLabel(), action:"Concluiu a tarefa: Pesquisar estágios", ts:now-86400000, xp:5 },
              { date:nowLabel(), action:"Autoavaliação submetida", ts:now-172800000, xp:25 },
              { date:nowLabel(), action:"Publicou no Fórum", ts:now-259200000, xp:5 },
            ],
            completedMissions: [],
          }, { merge:false });
          await sd(d(db, "medals", "demo"), {
            week: ["estrela", "comunicador"], weekKey: (await import("../../data.js")).getWeekKey(),
            allTime: ["estrela", "comunicador", "pontual"]
          });
          await sd(d(db, "todos", "demo"), {});
          await ad(col(db, "todos", "demo", "items"), { text:"Pesquisar oportunidades de estágio", due:"", done:true, shared:false, ts:now-86400000 });
          await ad(col(db, "todos", "demo", "items"), { text:"Preparar apresentação do projeto", due:"2026-06-01", done:false, shared:true, ts:now-3600000 });
          aviso("Dados demo inicializados! ✅");
        }} style={{ width:"100%", padding:"12px", background:`${CYN}18`, border:`1px solid ${CYN}30`, color:CYN, borderRadius:12, fontWeight:900, fontSize:13, cursor:"pointer" }}>
          🔄 Inicializar / Resetar Dados Demo
        </button>
      </div>

      {/* Entradas na conta de demonstração (partilhada) */}
      <div style={{ ...CARD, marginBottom:15 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom: demoEntradas.length ? 12 : 0 }}>
          <div style={SL}>🎭 Entradas na conta Demo</div>
          <div style={{ fontSize:10, color:CYN, fontWeight:800 }}>{demoEntradas.length} entrada{demoEntradas.length !== 1 ? "s" : ""}</div>
        </div>
        {demoEntradas.length === 0 ? (
          <div style={{ textAlign:"center", color:"#475569", padding:12, fontSize:12 }}>
            Ainda ninguém entrou na demo (fica registado a partir de agora).
          </div>
        ) : (
          <div style={{ maxHeight:220, overflowY:"auto", paddingRight:4, display:"flex", flexDirection:"column", gap:5 }}>
            {demoEntradas.map((e, i) => {
              const d = new Date(e.ts || e.iso);
              const label = d.toLocaleDateString("pt-PT", { weekday:"short", day:"2-digit", month:"2-digit", year:"2-digit" });
              const hora  = d.toLocaleTimeString("pt-PT", { hour:"2-digit", minute:"2-digit" });
              return (
                <div key={e.ts ?? i} style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
                  padding:"7px 10px", borderRadius:8, background:"rgba(0,0,0,0.2)", fontSize:12 }}>
                  <span style={{ color:"#e2e8f0", fontWeight:600, textTransform:"capitalize" }}>{label}</span>
                  <span style={{ color:"#5a7a9a", fontWeight:700 }}>{hora}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
