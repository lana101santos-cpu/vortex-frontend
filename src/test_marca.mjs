// Marca centralizada: o que o usuário lê muda, o que o sistema usa por dentro fica. Uso: node src/test_marca.mjs
import assert from "node:assert/strict";
import {existsSync,readdirSync,readFileSync} from "node:fs";
import {MARCA,preencher} from "./marca.mjs";
import {gerar} from "../marca.vite.mjs";
const ler=f=>readFileSync(new URL(f,import.meta.url),"utf8").replace(/^\uFEFF/,"");
assert.deepEqual([MARCA.produto,MARCA.empresa,MARCA.slogan],["ROUDEN AI","NOETRIUM","Intelligence Beyond Limits."]);

// 1. Nenhum texto antigo. Estes são identificadores internos, mantidos de propósito.
const INTERNOS=/navegarDALVA|X-Dalva-Conta|DALVA_AUTO_LABEL|(?:function |<|default function |const )?(?:DALVA(?:Chat|ContaV7|ClimaV77|Suporte108|Lab114|Studio)|MemoriaDALVA)\b|\bdalva(?:Aviso|Catalogo|Geracao|Musica)\b|["'`(]dalva-(?:volta|sync:|cena:|conversa:|envio:|chamado)|dalva-\|vortex|\{dalva:1|dalva12\.css/g;
const fontes=readdirSync(new URL(".",import.meta.url)).filter(f=>/\.(jsx|mjs|css)$/.test(f)&&!f.startsWith("test_"));
for(const f of fontes)for(const [i,l] of ler(f).split(/\r?\n/).entries()){
  if(l.includes('m.text==="Olá! Sou o **Vortex AI**'))continue; // reconhece a saudação de conversas já salvas
  const limpa=l.replace(/\/\/ .*$|\/\*.*?\*\//g,"").replace(INTERNOS,"");
  assert(!/dalva|DAL<span|vortex (ai|ia)\b/i.test(limpa),f+":"+(i+1)+" "+limpa.trim().slice(0,120));
}
// 2. O que não passa pelo React
const html=preencher(ler("../index.html")),manifesto=JSON.parse(gerar("manifest.json")),sw=gerar("sw.js");
for(const t of [html,JSON.stringify(manifesto),sw])assert(!/dalva|vortex|\{\{/i.test(t));
assert(html.includes("<title>ROUDEN AI</title>")&&html.includes(MARCA.slogan)&&html.includes(MARCA.simbolo));
assert.deepEqual([manifesto.name,manifesto.short_name,manifesto.id,manifesto.start_url],["ROUDEN AI","ROUDEN AI","/","/"]); // mesmo id: o app instalado é atualizado, não duplicado
assert(/rouden-static-v\d{8}/.test(sw)&&sw.includes("data.title || 'ROUDEN AI'"));
assert(existsSync(new URL("../public"+MARCA.simbolo,import.meta.url))&&existsSync(new URL("../public/capa.jpg",import.meta.url)));
assert.throws(()=>preencher("{{naoExiste}}"));
// 3. Compatibilidade: sem estas chaves o usuário perderia sessão, rascunho ou histórico
const tudo=fontes.map(ler).join("\n");
for(const k of ['"dalva-sync:"','"dalva-cena:"','"dalva-conversa:"','"dalva-chamado"','"X-Dalva-Conta"','"vortex-v7-draft'])assert(tudo.includes(k),k);
// 4. Nada secreto no arquivo público, nem promessa de uso ilimitado
assert(!/(sk|gsk|AIza|sb_secret|APP_USR|key|secret|token)[-_:=][\w-]{8,}/i.test(ler("marca.mjs")));
assert(!/ilimitad|sem limites?\b|unlimited/i.test(tudo),"promessa de uso ilimitado");
assert(!/PLANOS_BASE|PLANO_FREE|preco_mensal/.test(tudo),"tabela de planos na tela: os valores vêm do servidor");
console.log("marca ok");
