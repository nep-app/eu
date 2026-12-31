import { useState, useEffect } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "./firebase.js";
import { grupoForum } from "./data.js";

// Posts (em tempo real) de um grupo do fórum. Lê todos os canais guardados que
// esse grupo junta e devolve cada post com o seu `canal` verdadeiro — é nele que
// se têm de gravar reações, respostas e edições (ver GRUPOS_FORUM em data.js).
export function usePostsForum(grupoId, colecao = "forum") {
  const [porCanal, setPorCanal] = useState({});
  useEffect(() => {
    setPorCanal({});
    const unsubs = (grupoForum(grupoId)?.canais || []).map(canal =>
      onSnapshot(collection(db, colecao, canal, "posts"), snap =>
        setPorCanal(prev => ({ ...prev, [canal]: snap.docs.map(d => ({ ...d.data(), id: d.id, canal })) }))
      )
    );
    return () => unsubs.forEach(u => u());
  }, [grupoId, colecao]);
  return Object.values(porCanal).flat();
}
