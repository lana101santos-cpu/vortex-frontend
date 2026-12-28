// Preparação do beta: modos, menu, voz, convites e avisos. Uso: node src/test_beta12.mjs
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {MODOS12,iaDoModo,modo12} from "./modos12.mjs";
const ler=f=>readFileSync(new URL(f,import.meta.url),"utf8");
const app=ler("App.jsx"),v110=ler("Vortex110.jsx"),lab=ler("VortexLab114.jsx"),conta=ler("conta12.jsx");
assert.deepEqual(MODOS12.map(m=>m.nome),["Rouden Auto","Rouden Fast","Rouden Think","Rouden Code"]);
assert.deepEqual(MODOS12.map(m=>iaDoModo(m.id)),["v6:auto","v6:fast","v6:think","v6:code"]);
assert.equal(iaDoModo("v6:p110:gemma31"),"v6:p110:gemma31");      // a escolha manual passa inteira
for(const x of [undefined,null,"","web","outro"])assert.equal(iaDoModo(x),"v6:auto");
assert.equal(modo12("v6:fast"),null);
assert(app.includes('[modo102,setModo102]=useState("auto")'));
const seletor=v110.slice(v110.indexOf("export function Modelos110"),v110.indexOf("// Configurações avançadas"));
assert(!/Atualizar|versoes|familia/i.test(seletor),"o seletor voltou a parecer catálogo");
assert(!/modelos\.map/.test(seletor),"modelo externo no seletor principal");
assert(seletor.includes("Google Gemini"));                        // atribuição preservada
const avancado=v110.slice(v110.indexOf("export function Avancado12"),v110.indexOf("const reais=c=>"));
for(const x of ["modelos.map","Atualizar lista","m.empresa","OpenRouter","não treina modelos próprios"])assert(avancado.includes(x),x);
assert(!lab.includes("nomeIA110")&&lab.includes("MODOS12.map"));
assert(app.includes('{id:"laboratorio",label:MARCA.lab')&&app.includes('aba==="chat"||aba==="laboratorio"'));
assert(v110.includes('laboratorio:"M'));
assert(app.includes('item.id!=="voz"||catalogo12.voz===true'));
assert(!/BOTTOM_NAV = \[[^\n]*id:"voz"/.test(app));
assert(app.includes('if(routed.type==="voice"&&!vozAtiva)'));
assert(conta.includes('t!=="audio"||todas.some'));
assert(app.includes("Cada opção usa 1 mensagem do dia."));
assert(app.includes('params.get("login")==="convite"'));
console.log("beta12 ok");
