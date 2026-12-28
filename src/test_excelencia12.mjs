// Regras da Operação Excelência que uma edição distraída poderia desfazer.
import assert from "node:assert/strict";
import fs from "node:fs";import path from "node:path";import {fileURLToPath} from "node:url";
const dir=path.dirname(fileURLToPath(import.meta.url));
const ler=f=>fs.readFileSync(path.join(dir,f),"utf8").replace(/\r\n/g,"\n");
const app=ler("App.jsx"),planos=ler("Planos12.jsx"),midia=ler("Midia12.jsx"),conta=ler("conta12.jsx"),legal=ler("Legal12.jsx"),suporte=ler("VortexSuporte108.jsx"),musica=ler("Musica12.jsx");
const telas={app,planos,midia,conta,legal,suporte,musica};
// Histórico: toda chamada diz de qual conta é, e nada é gravado para outra conta.
assert(conta.includes('"X-Dalva-Conta":uid')&&/loja\.uid!==uid\)return false/.test(conta),"conta do histórico");
assert(!/loadSessions|saveSessions|bibliotecaChaveV6/.test(app),"histórico antigo, só do navegador, voltou");
assert(/fecharHistorico\(\)/.test(app)&&app.includes('abrirHistorico(d.usuario.id,BACKEND)'),"abre e fecha com a conta");
// Chat sempre montado e Voltar do navegador.
assert(app.includes('display:isChat?"contents":"none"')&&app.includes('addEventListener("popstate"'),"chat montado e botão Voltar");
// Planos: valores só do servidor; contratação só quando o servidor oferece.
assert(!/R\$\s*\d/.test(planos)&&planos.includes('ROTA.test(d.contratacao?.rota||"")')&&planos.includes("Assinaturas ainda não abertas"),"vitrine");
// Saldo conferido antes de confirmar.
assert(midia.includes("sel.custo>saldo")&&musica.includes("saldo<CUSTO"),"falta de créditos");
// Textos legais sem dados inventados.
assert(legal.includes("pendente de revisão profissional")&&!/CNPJ\s*[:n]|\d{2}\.\d{3}\.\d{3}\//i.test(legal),"textos legais");
assert(suporte.includes("/v12/chamados")&&suporte.includes("temSegredo(texto)"),"suporte");
// Nada de janela do navegador, marca antiga ou promessa falsa nas telas em uso.
for(const [n,t] of Object.entries(telas)){
  if(n!=="app")assert(!/window\.(confirm|alert)\(|[^.\w]alert\(/.test(t),n+": janela do navegador");
  assert(!/\b(o|do|no|ao|pelo|seu) (?:<em>)?\$?\{MARCA\.(?:produto|curto)\}/.test(t),n+": concordância");
  assert(!/>[^<{]*\b(VORTEX|Vortex)\b[^<{]*</.test(t),n+": marca antiga na tela");
}
assert(!/em segundos|bg\.mp4|MARCA\.curto\} \?</.test(app),"promessa ou resto de protótipo");
console.log("Excelência V12: conta, navegação, planos, saldo, textos e marca aprovados.");
