import React, { useState, useContext } from 'react';
import { doc, setDoc, addDoc, collection, deleteDoc, updateDoc } from "firebase/firestore";
import { db, notifyAdmin } from "../../firebase.js";
import { SL, CYN, INP, TXT_MUT } from "../../theme.jsx";
import { nowLabel, fmtDate, isOverdue, TASK_TYPES } from "../../data.js";
import { ThemeCtx } from "../../JovensApp.jsx";
import { temaClaro } from "../../temaClaro.js";

const NOMES_FIXAS = ["Pergunta da semana","Autoavaliação mensal","Satisfação","Plano Individual (PIA)","Autoavaliação"];

// ✅ A minha lista: as tarefas do jovem. Vive dentro do cartão da Agenda.
export default function HomeLista({ user, data }) {
  const light = useContext(ThemeCtx);
  const claro = temaClaro(user);
  const uData = data.userData || {};
  const [novaTarefaTexto, setNovaTarefaTexto] = useState("");
  const [novaTarefaData, setNovaTarefaData]   = useState("");
  const [partilharTarefaCheck, setPartilharTarefaCheck] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [verFeitas, setVerFeitas] = useState(false);
  const [editTarefaId,    setEditTarefaId]    = useState(null);
  const [editTarefaTexto, setEditTarefaTexto] = useState("");
  const [editTarefaData,  setEditTarefaData]  = useState("");
  const minhasTarefas = (data.todos || [])
    .filter(t => (t.addedBy !== "teresa" || t.accepted === true) && !NOMES_FIXAS.includes(t.text))
    .sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const porFazer = minhasTarefas.filter(t => !t.done);
  const feitas   = minhasTarefas.filter(t => t.done);

  async function criarNovaTarefa() {
    if (!novaTarefaTexto.trim()) return;
    await addDoc(collection(db, "todos", user.username, "items"), {
      text: novaTarefaTexto, due: novaTarefaData, done: false,
      shared: partilharTarefaCheck, ts: Date.now()
    });
    if (partilharTarefaCheck) {
      await notifyAdmin({
        tipo: "TAREFA_PARTILHADA", jovem: user.username,
        texto: novaTarefaTexto.substring(0, 60), ts: Date.now(), lida: false,
      });
    }
    const newHistory = [...(data.history || []), { date:nowLabel(), action:"Criou uma tarefa", ts:Date.now(), xp:5 }];
    await setDoc(doc(db, "userData", user.username), { history:newHistory, weekXp:(uData.weekXp||0)+5 }, { merge:true });
    setNovaTarefaTexto(""); setNovaTarefaData(""); setPartilharTarefaCheck(false); setShowForm(false);
  }

  async function alternarEstadoTarefa(tarefa) {
    await updateDoc(doc(db, "todos", user.username, "items", tarefa.id), { done: !tarefa.done });
    if (!tarefa.done) {
      const newHistory = [...(data.history || []), { date:nowLabel(), action:`Concluiu a tarefa: ${tarefa.text}`, ts:Date.now(), xp:10 }];
      await setDoc(doc(db, "userData", user.username), { history:newHistory, weekXp:(uData.weekXp||0)+10 }, { merge:true });
    }
  }

  async function removerTarefa(id) {
    if (window.confirm("Apagar esta tarefa?")) await deleteDoc(doc(db, "todos", user.username, "items", id));
  }

  async function guardarEdicaoTarefa(id) {
    if (!editTarefaTexto.trim()) return;
    await updateDoc(doc(db, "todos", user.username, "items", id), { text: editTarefaTexto, due: editTarefaData });
    setEditTarefaId(null);
  }

  return (
    <div style={{ borderTop:"1px solid rgba(45,58,111,0.18)", paddingTop:14, marginTop:4 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:6 }}>
        <div style={{ ...SL, marginBottom:0 }}>✅ A minha lista</div>
        <button onClick={() => setShowForm(v => !v)} style={{
          background:"rgba(255,255,255,0.6)", border:"1px solid rgba(45,58,111,0.25)", color:"#2d3a6f",
          borderRadius:20, padding:"5px 14px", fontSize:11, fontWeight:800, cursor:"pointer",
        }}>{showForm ? "✕ Cancelar" : "+ Adicionar"}</button>
      </div>
      {showForm && (
        <div style={{ marginBottom:16, paddingBottom:16, borderBottom: light ? "1px solid rgba(0,0,0,0.07)" : "1px solid rgba(255,255,255,0.05)" }}>
          <input value={novaTarefaTexto} onChange={e => setNovaTarefaTexto(e.target.value)}
            onKeyDown={e => e.key === "Enter" && criarNovaTarefa()}
            style={INP} placeholder="O que precisas de fazer?" />
          <div style={{ display:"flex", gap:8, alignItems:"center" }}>
            <input type="date" value={novaTarefaData} onChange={e => setNovaTarefaData(e.target.value)}
              style={{ ...INP, flex:1, marginBottom:0, fontSize:12 }} />
            <button onClick={criarNovaTarefa} style={{
              background:CYN, border:"none", borderRadius:12, padding:"12px 18px",
              fontWeight:900, cursor:"pointer", color:"#070b14", fontSize:12, flexShrink:0, letterSpacing:0.5 }}>
              + ADD
            </button>
          </div>
          <label style={{ display:"flex", alignItems:"center", gap:8, fontSize:12, color: claro ? "#c4b8f3" : TXT_MUT, cursor:"pointer", marginTop:8 }}>
            <input type="checkbox" checked={partilharTarefaCheck} onChange={e => setPartilharTarefaCheck(e.target.checked)} style={{ display:"none" }} />
            <div style={{
              width:18, height:18, borderRadius:5, flexShrink:0,
              border: partilharTarefaCheck ? `2px solid ${CYN}` : "2px solid #64748b",
              background: partilharTarefaCheck ? CYN : "transparent",
              display:"flex", alignItems:"center", justifyContent:"center", transition:"all 0.15s",
            }}>
              {partilharTarefaCheck && <span style={{ color:"#071529", fontSize:11, fontWeight:900, lineHeight:1 }}>✓</span>}
            </div>
            Partilhar com a Teresa
          </label>
        </div>
      )}
        {porFazer.length === 0 ? (
          <div style={{ textAlign:"center", color: light ? "#64748b" : TXT_MUT, fontSize:13, padding:"14px 0" }}>Nada na tua lista.</div>
        ) : (
          (verFeitas ? [...porFazer, ...feitas] : porFazer).map(tarefa => (
            <div key={tarefa.id} style={{ padding:"12px 0", borderBottom: light ? "1px solid rgba(0,0,0,0.06)" : "1px solid rgba(255,255,255,0.04)" }}>
              {editTarefaId === tarefa.id ? (
                <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                  <input value={editTarefaTexto} onChange={e => setEditTarefaTexto(e.target.value)}
                    style={{ ...INP, marginBottom:0 }} />
                  <input type="date" value={editTarefaData} onChange={e => setEditTarefaData(e.target.value)}
                    style={{ ...INP, marginBottom:0, fontSize:12 }} />
                  <div style={{ display:"flex", gap:8 }}>
                    <button onClick={() => guardarEdicaoTarefa(tarefa.id)} style={{ background:"rgba(50,199,255,0.15)", border:"1px solid rgba(50,199,255,0.3)", color:CYN, borderRadius:8, padding:"6px 12px", fontSize:12, fontWeight:800, cursor:"pointer" }}>✓ Guardar</button>
                    <button onClick={() => setEditTarefaId(null)} style={{ background:"none", border:"1px solid rgba(255,255,255,0.1)", color:"#64748b", borderRadius:8, padding:"6px 12px", fontSize:12, cursor:"pointer" }}>✕</button>
                  </div>
                </div>
              ) : (
                <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                  <div onClick={() => alternarEstadoTarefa(tarefa)} style={{
                    width:24, height:24, borderRadius:8, flexShrink:0, cursor:"pointer",
                    border:`2px solid ${tarefa.done ? "#4ade80" : light ? "rgba(0,0,0,0.2)" : "rgba(255,255,255,0.15)"}`,
                    background: tarefa.done ? "#4ade80" : "transparent",
                    display:"flex", alignItems:"center", justifyContent:"center", transition:"all 0.2s",
                  }}>
                    {tarefa.done && <span style={{ color:"#070b14", fontWeight:900, fontSize:12 }}>✓</span>}
                  </div>
                  <div style={{ flex:1, opacity:tarefa.done ? 0.35 : 1 }}>
                    <div style={{ fontSize:13, fontWeight:700, color: light ? "#0f172a" : "#f1f5f9", textDecoration:tarefa.done?"line-through":"none" }}>
                      {(() => { const tt = TASK_TYPES.find(t => t.id === tarefa.type); return tt && tt.id !== "geral" ? <span style={{ marginRight:5 }}>{tt.icon}</span> : null; })()}
                      {tarefa.text}
                      {tarefa.shared && <span style={{ fontSize:9, background:CYN, color:"#000", padding:"2px 5px", borderRadius:4, marginLeft:7, verticalAlign:"middle", fontWeight:900 }}>PARTILHADO</span>}
                    </div>
                    {tarefa.due && <div style={{ fontSize:11, color:isOverdue(tarefa.due) ? "#e11d48" : (light ? "#475569" : TXT_MUT), marginTop:2, fontWeight:700 }}>{fmtDate(tarefa.due)}</div>}
                  </div>
                  {!tarefa.done && (
                    <button onClick={() => { setEditTarefaId(tarefa.id); setEditTarefaTexto(tarefa.text); setEditTarefaData(tarefa.due || ""); }} style={{ background:"none", border:"none", color:"#64748b", fontSize:13, cursor:"pointer", padding:"2px 4px" }}>✏️</button>
                  )}
                  <button onClick={() => removerTarefa(tarefa.id)} style={{ background:"none", border:"none", color:"rgba(244,63,94,0.5)", fontSize:17, cursor:"pointer", padding:"2px 4px" }}>✕</button>
                </div>
              )}
            </div>
          ))
        )}
      {feitas.length > 0 && (
        <button onClick={() => setVerFeitas(v => !v)} style={{ background:"none", border:"none", color:"#2d3a6f", fontSize:12, fontWeight:800, cursor:"pointer", padding:"8px 0 0" }}>
          {verFeitas ? "Esconder feitas ▴" : `Ver feitas (${feitas.length}) ▾`}
        </button>
      )}
    </div>
  );
}
