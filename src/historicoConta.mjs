// Conversas e criações da conta: cópia rápida no navegador e versão oficial no servidor.
// Usa as mesmas chaves de armazenamento de antes, então o que já existia é enviado, não perdido.
// Um item só some da conta por exclusão explícita. Faltar neste navegador nunca apaga nada.
export const TIPOS = {
  conversa: { chave: uid => "vortex_sessions:" + uid, max: 390000, data: i => i.updatedAt || 0 },
  criacao: { chave: uid => "vortex_criacoes_v6:" + uid, max: 980000, data: i => i.data || 0 },
};
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const LOTE = 30, PESO = 2500000;
export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const ler = (s, k, padrao) => { try { return JSON.parse(s.getItem(k)) ?? padrao; } catch { return padrao; } };
const tamanho = t => new TextEncoder().encode(t).length;

function resumo(texto) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
// Ordem fixa das chaves: o banco devolve em outra ordem, e isso não é uma mudança.
function estavel(v) {
  if (Array.isArray(v)) return "[" + v.map(estavel).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ":" + estavel(v[k])).join(",") + "}";
  return JSON.stringify(v ?? null);
}
export function conteudo(tipo, item) {
  if (tipo === "criacao") return { tipo: item.tipo, url: item.url, prompt: String(item.prompt || ""), modelo: String(item.modelo || ""), data: item.data || 0 };
  return {
    title: String(item.title || "Conversa"), createdAt: item.createdAt || 0, updatedAt: item.updatedAt || 0,
    messages: (item.messages || []).filter(m => m && (m.role === "user" || m.role === "assistant"))
      .map(({ filePreview, loading, ...m }) => ({ ...m, text: String(m.text ?? "") })),
  };
}
const marcas = new WeakMap(); // cada item é trocado inteiro quando muda
function marca(tipo, item) {
  if (!marcas.has(item)) marcas.set(item, resumo(estavel(conteudo(tipo, item))));
  return marcas.get(item);
}
const inicioDe = (a, b) => a.length <= b.length && a.every((m, i) => m.role === b[i].role && m.text === b[i].text);

export function criarHistorico({ uid, armazenamento: s, pedir, avisar = () => {} }) {
  const chaveEstado = "dalva-sync:" + uid;
  const salvo = ler(s, chaveEstado, {});
  const mem = {}, removidos = new Set();
  let seq = Number.isSafeInteger(salvo.seq) ? salvo.seq : 0;
  let vistos = salvo.itens && typeof salvo.itens === "object" ? salvo.itens : {}; // "tipo:id" -> [versão, resumo]
  let excluir = Array.isArray(salvo.excluir) ? salvo.excluir : [];
  let estado = "local", cheia = false, rodando = null, denovo = false, fechado = false;

  for (const tipo in TIPOS) {
    const lista = ler(s, TIPOS[tipo].chave(uid), []);
    mem[tipo] = (Array.isArray(lista) ? lista : []).filter(i => i && typeof i === "object").map(i => ID.test(i.id) ? i : { ...i, id: novoId() });
  }
  const achar = (tipo, id) => mem[tipo].find(i => i.id === id);
  const sujo = (tipo, i) => vistos[tipo + ":" + i.id]?.[1] !== marca(tipo, i);
  const ordenar = tipo => { mem[tipo] = [...mem[tipo]].sort((a, b) => TIPOS[tipo].data(b) - TIPOS[tipo].data(a)); };

  function guardarLocal() {
    let faltou = false;
    for (const tipo in TIPOS) {
      const chave = TIPOS[tipo].chave(uid);
      // Outra aba pode ter gravado algo que esta ainda não viu.
      for (const i of ler(s, chave, []) || []) if (i?.id && ID.test(i.id) && !achar(tipo, i.id) && !removidos.has(tipo + ":" + i.id)) mem[tipo].push(i);
      ordenar(tipo);
      const texto = i => JSON.stringify(tipo === "conversa" ? { ...conteudo(tipo, i), id: i.id } : i);
      let lista = mem[tipo];
      for (;;) {
        try { s.setItem(chave, "[" + lista.map(texto).join(",") + "]"); break; }
        catch {
          // Navegador cheio: ficam os que ainda não subiram e os mais novos. Os outros voltam do servidor.
          faltou = true;
          if (!lista.length) break;
          const pendentes = lista.filter(i => sujo(tipo, i)), prontos = lista.filter(i => !sujo(tipo, i));
          lista = prontos.length ? [...pendentes, ...prontos.slice(0, Math.floor(prontos.length / 2))] : lista.slice(0, Math.floor(lista.length / 2));
        }
      }
    }
    try { s.setItem(chaveEstado, JSON.stringify({ seq: faltou ? 0 : seq, itens: vistos, excluir })); } catch { faltou = true; }
    return !faltou;
  }
  function mudou(novo) { if (novo) estado = novo; if (!fechado) avisar(); }

  function receber(r) {
    const k = r.tipo + ":" + r.id, local = achar(r.tipo, r.id);
    if (!TIPOS[r.tipo] || excluir.some(e => e[0] === r.tipo && e[1] === r.id)) { vistos[k] = [r.seq, vistos[k]?.[1] || ""]; return; }
    const troca = novo => { mem[r.tipo] = novo ? [...mem[r.tipo].filter(i => i.id !== r.id), novo] : mem[r.tipo].filter(i => i.id !== r.id); };
    const mexido = local && sujo(r.tipo, local);
    if (r.excluido) {
      // Excluída em outro aparelho. Se aqui há mensagens novas, elas continuam em uma cópia.
      if (local) { troca(null); if (mexido && vistos[k]) mem[r.tipo].push({ ...local, id: novoId() }); }
      removidos.add(k); delete vistos[k]; return;
    }
    const servidor = { ...r.dados, id: r.id };
    if (!mexido) { troca(servidor); vistos[k] = [r.seq, marca(r.tipo, servidor)]; return; }
    if (r.tipo === "conversa") {
      const a = local.messages || [], b = servidor.messages || [];
      if (!inicioDe(a, b)) {
        if (!inicioDe(b, a)) { troca(servidor); mem.conversa.push({ ...local, id: novoId(), title: String(local.title || "Conversa").slice(0, 60) + " (cópia deste aparelho)" }); }
        // Se a daqui só continua a do servidor, ela fica e sobe em seguida.
        vistos[k] = [r.seq, marca(r.tipo, servidor)]; return;
      }
    }
    troca(servidor); vistos[k] = [r.seq, marca(r.tipo, servidor)];
  }

  async function baixar() {
    for (let mais = true; mais;) {
      const d = await pedir("GET", "?desde=" + seq);
      if (fechado) return;
      for (const r of d.itens) { receber(r); seq = Math.max(seq, r.seq); }
      mais = d.mais === true && d.itens.length > 0;
    }
  }
  async function enviar() {
    for (let volta = 0; volta < 60; volta++) {
      const lote = [], enviados = {};
      let peso = 0, resta = false;
      const por = (item, corpo) => {
        const n = tamanho(JSON.stringify(item));
        if (lote.length && (lote.length >= LOTE || peso + n > PESO)) { resta = true; return; }
        peso += n; lote.push(item); enviados[item.tipo + ":" + item.id] = corpo;
      };
      for (const [tipo, id] of excluir) por({ tipo, id, base: vistos[tipo + ":" + id]?.[0] || 0, excluido: true }, null);
      if (!cheia) for (const tipo in TIPOS) for (const i of mem[tipo]) {
        const k = tipo + ":" + i.id;
        if (!sujo(tipo, i)) continue;
        const dados = conteudo(tipo, i);
        if (tipo === "conversa" && !dados.messages.length || tamanho(JSON.stringify(dados)) > TIPOS[tipo].max) continue; // fica só neste navegador
        por({ tipo, id: i.id, base: vistos[k]?.[0] || 0, excluido: false, dados }, marca(tipo, i));
      }
      if (!lote.length) return;
      const respostas = await pedir("POST", "", { itens: lote });
      if (fechado) return;
      let andou = false;
      for (const r of respostas) {
        const k = r.tipo + ":" + r.id;
        if (r.estado === "ok") {
          andou = true;
          if (enviados[k] === null) { excluir = excluir.filter(e => e[0] + ":" + e[1] !== k); delete vistos[k]; }
          else vistos[k] = [r.seq, enviados[k]];
        } else if (r.estado === "conflito") {
          andou = true;
          if (enviados[k] === null) vistos[k] = [r.atual.seq, ""];
          else receber(r.atual);
        } else if (r.estado === "limite") cheia = true;
      }
      if (!andou || !resta && !Object.keys(enviados).some(k => respostas.find(r => r.tipo + ":" + r.id === k)?.estado !== "ok")) return;
    }
  }
  function sincronizar() {
    if (fechado) return Promise.resolve();
    if (rodando) { denovo = true; return rodando; }
    rodando = (async () => {
      do {
        denovo = false;
        try {
          mudou("sincronizando");
          cheia = false;
          await baixar(); await enviar();
          if (fechado) return;
          guardarLocal();
          mudou(cheia ? "cheia" : "ok");
        } catch (e) {
          if (fechado) return;
          guardarLocal();
          mudou(e?.status === 409 || e?.status === 401 ? "sessao" : "pendente");
          return;
        }
      } while (denovo);
    })().finally(() => { rodando = null; });
    return rodando;
  }

  return {
    uid,
    lista: tipo => mem[tipo],
    achar,
    estado: () => estado,
    soAqui: (tipo, id) => { const i = achar(tipo, id); return !!i && sujo(tipo, i); },
    gravar(tipo, item) {
      const i = tipo === "conversa" ? { ...item, ...conteudo(tipo, item) } : item;
      mem[tipo] = [i, ...mem[tipo].filter(x => x.id !== i.id)];
      ordenar(tipo);
      const coube = guardarLocal();
      mudou();
      return coube;
    },
    excluir(tipo, id) {
      const k = tipo + ":" + id;
      mem[tipo] = mem[tipo].filter(i => i.id !== id);
      removidos.add(k);
      if (!excluir.some(e => e[0] === tipo && e[1] === id)) excluir = [...excluir, [tipo, id]];
      guardarLocal(); mudou();
    },
    async apagarTudo() {
      await pedir("DELETE", "");
      for (const tipo in TIPOS) { for (const i of mem[tipo]) removidos.add(tipo + ":" + i.id); mem[tipo] = []; }
      vistos = {}; excluir = []; seq = 0;
      guardarLocal(); mudou();
      return sincronizar();
    },
    sincronizar,
    // Ao sair da conta: se tudo já está no servidor, este navegador não guarda cópia.
    esquecerLocal() {
      if (excluir.length || Object.keys(TIPOS).some(tipo => mem[tipo].some(i => sujo(tipo, i)))) return false;
      fechado = true;
      for (const tipo in TIPOS) s.removeItem(TIPOS[tipo].chave(uid));
      s.removeItem(chaveEstado);
      return true;
    },
    fechar() { fechado = true; },
  };
}
