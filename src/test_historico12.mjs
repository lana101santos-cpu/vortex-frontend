// Dois navegadores e um servidor de mentira com as mesmas regras do real.
import assert from "node:assert/strict";
import { criarHistorico, conteudo } from "./historicoConta.mjs";

function servidor() {
  const contas = {};
  const s = { fora: false, limite: Infinity, chamadas: 0, contas };
  s.para = uid => async (metodo, caminho, corpo) => {
    s.chamadas++;
    if (s.fora) throw Object.assign(Error(), { status: 503 });
    const db = contas[uid] ??= new Map();
    const proxima = () => Math.max(0, ...[...db.values()].map(i => i.seq)) + 1;
    if (metodo === "GET") {
      const itens = [...db.values()].filter(i => i.seq > Number(caminho.split("=")[1])).sort((a, b) => a.seq - b.seq);
      return structuredClone({ itens: itens.slice(0, 3), mais: itens.length > 3 }); // página curta de propósito
    }
    if (metodo === "DELETE") { for (const i of db.values()) if (!i.excluido) Object.assign(i, { seq: proxima(), excluido: true, dados: {} }); return { apagados: 1 }; }
    return structuredClone(corpo.itens).map(i => {
      const k = i.tipo + i.id, r = db.get(k), dados = i.excluido ? {} : i.dados, b = { tipo: i.tipo, id: i.id };
      if (r && r.excluido === i.excluido && JSON.stringify(r.dados) === JSON.stringify(dados)) return { ...b, estado: "ok", seq: r.seq };
      if (r && r.seq !== i.base) return { ...b, estado: "conflito", atual: structuredClone(r) };
      if (!i.excluido && !r && [...db.values()].filter(x => !x.excluido).length >= s.limite) return { ...b, estado: "limite" };
      const n = { ...b, seq: proxima(), excluido: i.excluido, dados }; db.set(k, n);
      return { ...b, estado: "ok", seq: n.seq };
    });
  };
  return s;
}
function navegador(cota = Infinity) {
  const m = new Map();
  return { m, getItem: k => m.get(k) ?? null, setItem(k, v) { if (v.length > cota) throw Error("QuotaExceeded"); m.set(k, v); } };
}
const msg = (role, text) => ({ role, text });
const conversa = (id, ...t) => ({ id, title: t[0], createdAt: 1, updatedAt: t.length, messages: t.map((x, i) => msg(i % 2 ? "assistant" : "user", x)) });
const titulos = h => h.lista("conversa").map(c => c.title).sort();
const abrir = (srv, nav, uid = "ana") => criarHistorico({ uid, armazenamento: nav, pedir: srv.para(uid) });

// O que já existia no navegador antigo sobe para a conta e aparece em outro aparelho.
{
  const srv = servidor(), a = navegador(), b = navegador();
  a.setItem("vortex_sessions:ana", JSON.stringify([...Array(8)].map((_, i) => ({ ...conversa("c" + i, "conversa " + i, "r"), filePreview: "x", messages: [{ ...msg("user", "oi"), filePreview: "data:grande" }] }))));
  a.setItem("vortex_criacoes_v6:ana", JSON.stringify([{ id: "g1", tipo: "imagem", url: "https://x.invalid/a.png", prompt: "p", modelo: "flux", data: 5 }]));
  const A = abrir(srv, a), B = abrir(srv, b);
  await A.sincronizar(); await B.sincronizar();
  assert.equal(B.lista("conversa").length, 8); assert.equal(B.lista("criacao")[0].prompt, "p"); assert.equal(A.estado(), "ok");
  assert(!JSON.stringify([...srv.contas.ana.values()]).includes("data:grande"), "prévia do anexo não vai para a conta");
  await A.sincronizar(); const antes = srv.chamadas; await A.sincronizar(); assert.equal(srv.chamadas - antes, 1, "sem mudança, só uma consulta");
  // Outra conta no mesmo navegador não vê nada.
  const O = abrir(srv, a, "bruno"); await O.sincronizar(); assert.equal(O.lista("conversa").length, 0);
  // Continuar em outro aparelho e voltar.
  B.gravar("conversa", { ...B.achar("conversa", "c1"), updatedAt: 99, messages: [msg("user", "oi"), msg("assistant", "r"), msg("user", "mais")] });
  await B.sincronizar(); await A.sincronizar();
  assert.equal(A.achar("conversa", "c1").messages.length, 3);
  // Excluir em um some no outro; recarregar a página não ressuscita.
  A.excluir("conversa", "c1"); await A.sincronizar(); await B.sincronizar();
  assert(!B.achar("conversa", "c1") && !abrir(srv, a).achar("conversa", "c1"));
  assert.deepEqual(srv.contas.ana.get("conversac1").dados, {}, "conteúdo apagado no servidor");
  await A.apagarTudo(); await B.sincronizar();
  assert.equal(A.lista("conversa").length + B.lista("conversa").length + B.lista("criacao").length, 0);
}
// Os dois aparelhos escreveram sem internet: nenhuma mensagem se perde.
{
  const srv = servidor(), A = abrir(srv, navegador()), B = abrir(srv, navegador());
  A.gravar("conversa", conversa("c", "base", "r")); await A.sincronizar(); await B.sincronizar();
  A.gravar("conversa", conversa("c", "base", "r", "do A")); B.gravar("conversa", conversa("c", "base", "r", "do B"));
  await A.sincronizar(); await B.sincronizar(); await A.sincronizar();
  for (const h of [A, B]) { const t = JSON.stringify(h.lista("conversa")); assert(t.includes("do A") && t.includes("do B")); assert.equal(h.lista("conversa").length, 2); }
  // Uma só continua a outra: junta, sem cópia.
  const C = abrir(srv, navegador()), D = abrir(srv, navegador());
  C.gravar("conversa", conversa("z", "um")); await C.sincronizar(); await D.sincronizar();
  C.gravar("conversa", conversa("z", "um", "dois")); D.gravar("conversa", conversa("z", "um", "dois", "tres"));
  await C.sincronizar(); await D.sincronizar(); await C.sincronizar();
  assert.equal(C.achar("conversa", "z").messages.length, 3); assert.equal(titulos(C).filter(t => t.includes("cópia") && t.startsWith("um")).length, 0);
  // Excluída lá, continuada aqui: a continuação vira cópia.
  C.excluir("conversa", "z"); D.gravar("conversa", conversa("z", "um", "dois", "tres", "quatro"));
  await C.sincronizar(); await D.sincronizar(); await C.sincronizar();
  assert(C.lista("conversa").some(c => c.messages.length === 4) && !C.achar("conversa", "z"));
}
// Servidor fora do ar: fica no navegador, sobrevive a recarregar e sobe depois.
{
  const srv = servidor(), nav = navegador(), A = abrir(srv, nav); srv.fora = true;
  A.gravar("conversa", conversa("c", "sem rede")); await A.sincronizar();
  assert.equal(A.estado(), "pendente");
  const A2 = abrir(srv, nav); assert.equal(titulos(A2)[0], "sem rede"); srv.fora = false; await A2.sincronizar();
  assert.equal(srv.contas.ana.size, 1); assert.equal(A2.estado(), "ok");
  // Exclusão feita sem rede também não se perde.
  srv.fora = true; A2.excluir("conversa", "c"); await A2.sincronizar(); srv.fora = false;
  const A3 = abrir(srv, nav); await A3.sincronizar(); assert(!A3.achar("conversa", "c")); assert(srv.contas.ana.get("conversac").excluido);
}
// Navegador cheio: o que não coube volta do servidor e nunca é tratado como exclusão.
{
  const srv = servidor(), nav = navegador(1500), A = abrir(srv, nav);
  for (let i = 0; i < 20; i++) { A.gravar("conversa", conversa("c" + i, "t".repeat(200) + i)); await A.sincronizar(); }
  assert.equal(A.lista("conversa").length, 20);
  const A2 = abrir(srv, nav); assert(A2.lista("conversa").length < 20); await A2.sincronizar();
  assert.equal(A2.lista("conversa").length, 20); assert.equal([...srv.contas.ana.values()].filter(i => i.excluido).length, 0);
}
// Conta cheia no servidor: avisa e mantém a cópia local.
{
  const srv = servidor(); srv.limite = 2; const A = abrir(srv, navegador());
  for (let i = 0; i < 3; i++) A.gravar("conversa", conversa("c" + i, "t" + i));
  await A.sincronizar(); assert.equal(A.estado(), "cheia"); assert.equal(A.lista("conversa").length, 3);
}
// Duas abas do mesmo navegador.
{
  const srv = servidor(), nav = navegador(), A = abrir(srv, nav), B = abrir(srv, nav);
  A.gravar("conversa", conversa("a", "aba 1")); B.gravar("conversa", conversa("b", "aba 2"));
  assert.deepEqual(titulos(abrir(srv, nav)), ["aba 1", "aba 2"]);
  await Promise.all([A.sincronizar(), B.sincronizar()]); await A.sincronizar();
  assert.deepEqual(titulos(A), ["aba 1", "aba 2"]);
}
assert.deepEqual(Object.keys(conteudo("criacao", { id: "x", tipo: "imagem", url: "u", extra: 1 })), ["tipo", "url", "prompt", "modelo", "data"]);
{ // Sair da conta: apaga a cópia só quando tudo já subiu.
  const m=new Map(),s={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
  let rede=false,n=0;
  const h=criarHistorico({uid:"u-sair",armazenamento:s,pedir:async(metodo,c,corpo)=>{
    if(!rede)throw Object.assign(Error(),{status:503});
    return metodo==="GET"?{itens:[],mais:false}:corpo.itens.map(i=>({tipo:i.tipo,id:i.id,estado:"ok",seq:++n}));
  }});
  h.gravar("conversa",{id:"c1",title:"x",messages:[{role:"user",text:"a"},{role:"assistant",text:"b"}],createdAt:1,updatedAt:2});
  await h.sincronizar();
  assert.equal(h.esquecerLocal(),false);assert(m.get("vortex_sessions:u-sair").includes('"a"'));
  rede=true;await h.sincronizar();
  assert.equal(h.esquecerLocal(),true);assert.equal(m.size,0);
}
console.log("Histórico na conta: dois aparelhos, conflito, exclusão, falta de rede e navegador cheio aprovados.");
