import React, { useState } from 'react';
import { doc, setDoc } from "firebase/firestore";
import { db } from "../../firebase.js";
import { CARD, SL, CYN, GRN } from "../../theme.jsx";
import { JEEP_ATIVOS, SPECIAL_USERS } from "../../data.js";
import { aviso } from "../../aviso.jsx";

const CAPSULAS = [
  { campo:"cap",  icon:"🔒", nome:"Cápsula de Meio-Caminho", desc:"Depois de entregue, abre sozinha para o jovem ler a 31/12/2026." },
  { campo:"cap2", icon:"🔐", nome:"Cápsula Final", desc:"Depois de entregue, só a podem ler quando carregares em Revelar, no Dossier." },
];

// Abre e fecha as Cápsulas do Tempo para escrita, a todos ou um a um.
// Grava só o campo `unlocked` (merge), por isso nunca toca no que já está escrito.
// Quem já entregou fica de fora: para reabrir há o "Desfazer selo" no Dossier.
export default function AdminCapsulas({ allShared }) {
  const [aGravar, setAGravar] = useState(false);

  async function mudar(campo, usernames, abrir) {
    if (aGravar) return false;
    setAGravar(true);
    try {
      await Promise.all(usernames.map(u =>
        setDoc(doc(db, "userData", u), { [campo]: { unlocked: abrir } }, { merge: true })));
      return true;
    } catch (e) {
      aviso("Não foi possível gravar: " + e.message);
      return false;
    } finally {
      setAGravar(false);
    }
  }

  return (
    <div style={CARD}>
      <div style={SL}>💌 Cápsulas do Tempo</div>
      <div style={{ fontSize:11, color:"#475569", marginBottom:12, lineHeight:1.6 }}>
        Abre ou fecha a escrita. Aberta aparece nas Ações Pendentes do jovem; fechar não apaga o que já escreveu. Toca num nome para mudar só essa pessoa.
      </div>
      {CAPSULAS.map(c => {
        const dados = u => allShared?.[u]?.[c.campo] || {};
        const porEntregar = JEEP_ATIVOS.filter(j => !dados(j.username).locked).map(j => j.username);
        const jovens   = JEEP_ATIVOS.filter(j => !SPECIAL_USERS.includes(j.username));
        const entregues = jovens.filter(j => dados(j.username).locked).length;
        const abertas   = jovens.filter(j => !dados(j.username).locked && dados(j.username).unlocked).length;

        async function aTodos(abrir) {
          if (porEntregar.length === 0) { aviso("Já todos entregaram esta cápsula."); return; }
          if (!window.confirm(`${abrir ? "Abrir" : "Fechar"} a "${c.nome}" ${abrir ? "para escrita " : ""}a todos os que ainda não entregaram?`)) return;
          if (await mudar(c.campo, porEntregar, abrir)) aviso(`${c.nome} ${abrir ? "aberta" : "fechada"} a todos!`);
        }

        return (
          <div key={c.campo} style={{ padding:"12px 14px", borderRadius:12, background:"rgba(0,0,0,0.2)", marginBottom:8 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, flexWrap:"wrap" }}>
              <div>
                <div style={{ fontSize:13, fontWeight:800 }}>{c.icon} {c.nome}</div>
                <div style={{ fontSize:10, color:"#94a3b8", marginTop:2 }}>{abertas} abertas · {entregues} de {jovens.length} entregues</div>
              </div>
              <div style={{ display:"flex", gap:6 }}>
                <button disabled={aGravar} onClick={() => aTodos(true)} style={{ background:`${GRN}18`, border:`1px solid ${GRN}40`, color:GRN, borderRadius:8, padding:"5px 12px", fontWeight:900, fontSize:11, cursor:"pointer" }}>
                  🔓 Abrir a todos
                </button>
                <button disabled={aGravar} onClick={() => aTodos(false)} style={{ background:"rgba(244,63,94,0.1)", border:"1px solid rgba(244,63,94,0.25)", color:"#f43f5e", borderRadius:8, padding:"5px 12px", fontWeight:900, fontSize:11, cursor:"pointer" }}>
                  🔒 Fechar a todos
                </button>
              </div>
            </div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginTop:10 }}>
              {JEEP_ATIVOS.map(j => {
                const d = dados(j.username);
                const estado = d.locked ? "✅ entregue" : d.unlocked ? "📝 aberta" : "🔒 fechada";
                return (
                  <button key={j.username}
                    disabled={aGravar || !!d.locked}
                    title={d.locked ? "Já entregou. Para reabrir: Jovens → Ver dossier → Desfazer selo" : d.unlocked ? "Toca para fechar" : "Toca para abrir"}
                    onClick={() => mudar(c.campo, [j.username], !d.unlocked)}
                    style={{
                      background: d.locked ? `${GRN}18` : d.unlocked ? "rgba(50,199,255,0.15)" : "rgba(255,255,255,0.06)",
                      border: d.locked ? `1px solid ${GRN}40` : d.unlocked ? "1px solid rgba(50,199,255,0.4)" : "1px solid rgba(255,255,255,0.1)",
                      color: d.locked ? GRN : d.unlocked ? CYN : "#94a3b8",
                      borderRadius:10, padding:"5px 10px", fontWeight:800, fontSize:11,
                      cursor: d.locked ? "default" : "pointer",
                    }}>
                    {j.name} · {estado}
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize:10, color:"#94a3b8", marginTop:8 }}>{c.desc}</div>
          </div>
        );
      })}
    </div>
  );
}
