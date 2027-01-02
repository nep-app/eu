import React, { useState } from 'react';
import { capsulaAbriu } from "../../data.js";
import { CARTOES_CLARO, TT } from "../../temaClaro.js";

// 📬 A cápsula de fim de ano (Meio-Caminho) já abriu: só aparece a quem a
// trancou e a partir da data de abertura. O texto nunca se mostra aqui, só no
// ecrã das cápsulas. O ✕ esconde o cartão neste aparelho; a cápsula não se perde.
export default function HomeCapsula({ user, data, setTab, setPiaAtividade }) {
  const chave = "capsulaVista_" + (user?.username || "x");
  const [escondida, setEscondida] = useState(() => {
    try { return localStorage.getItem(chave) === "1"; } catch { return false; }
  });
  const cap = (data.userData || {}).cap || {};
  if (escondida || !cap.locked || !capsulaAbriu(cap.lockedDate)) return null;

  const cor = CARTOES_CLARO.lilas;
  const dia = (cap.sealedAt || "").split(",")[0];
  function esconder() {
    setEscondida(true);
    try { localStorage.setItem(chave, "1"); } catch { /* sem armazenamento: volta a aparecer */ }
  }

  return (
    <div style={{ position:"relative", background:cor.bg, borderLeft:`4px solid ${cor.dot}`, borderRadius:20, padding:"16px", marginBottom:16 }}>
      <button onClick={esconder} title="Esconder" aria-label="Esconder" style={{
        position:"absolute", top:10, right:12, background:"none", border:"none", color:cor.dot, fontSize:16, lineHeight:1, padding:4, cursor:"pointer" }}>✕</button>
      <div style={{ display:"flex", alignItems:"center", gap:14, paddingRight:24 }}>
        <div style={{ fontSize:34, lineHeight:1 }}>📬</div>
        <div style={{ flex:1, minWidth:0 }}>
          <div style={{ fontSize:16, fontWeight:900, color:TT.texto, lineHeight:1.3 }}>A tua cápsula de fim de ano já abriu!</div>
          <div style={{ fontSize:13, color:TT.texto2, marginTop:4, lineHeight:1.45 }}>
            {dia ? `Trancaste-a a ${dia}. ` : ""}Vai ver o que disseste ao teu eu do futuro.
          </div>
        </div>
      </div>
      <button onClick={() => { setPiaAtividade && setPiaAtividade("capsula"); setTab("pia"); }} style={{
        width:"100%", marginTop:14, padding:"12px", borderRadius:14, border:"none", background:TT.tinta, color:"#fdfdfe", fontSize:14, fontWeight:800, cursor:"pointer" }}>
        Abrir a minha cápsula
      </button>
    </div>
  );
}
