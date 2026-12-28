// A tela publicada não pode ter chave de simulação, código de modelo na resposta nem narração com a voz desligada.
import fs from "node:fs";import path from "node:path";import {fileURLToPath} from "node:url";import assert from "node:assert";
const dir=path.dirname(fileURLToPath(import.meta.url));
const ler=f=>fs.readFileSync(path.join(dir,f),"utf8");
for(const f of fs.readdirSync(dir).filter(f=>/\.jsx$/.test(f)))assert(!/SIMULATE|VITE_SIMUL|amostras_simuladas|\/teste\//i.test(ler(f)),f+": simulação na tela");
const app=ler("App.jsx");
assert(/className="msg-name">\{MARCA\.produto\}<\/div>/.test(app)&&!/— \{m\.modelo\}/.test(app),"identidade");
assert(/Narrar=\{vozAtiva\?NarrarLocalV6:null\}/.test(app)&&/setVozAtiva\(d\.voz===true\)/.test(app),"narração");
assert(/BACKEND\.startsWith\("http:\/\/127\.0\.0\.1:"\) \? BACKEND : /.test(app),"login local iria à produção");
const motivos=[...ler("Midia12.jsx").matchAll(/^  "([^"]+)":"/gm)].map(x=>x[1]);
for(const m of ["Oferta em revisão","Valor em créditos em revisão","Catálogo ou tarifa sem confirmação","Geração pausada","Acima do teto diário"])assert(motivos.includes(m),"sem explicação: "+m);
console.log("Simulação V12: tela isolada, identidade, narração e avisos aprovados.");
