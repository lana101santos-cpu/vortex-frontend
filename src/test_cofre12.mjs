// Operação Cofre: nada privado no JavaScript público. Valores inventados.
import assert from "node:assert";import fs from "node:fs";import os from "node:os";import path from "node:path";
import {PUBLICAS,cofre,examinar,examinarPasta,lerEnv,privados} from "../cofre.vite.mjs";
const NOME="VITE_TESTE"+"_KEY";
const falso="inventado"+"A1b2C3d4E5f6G7h8";
assert.deepEqual(cofre().config().envPrefix,PUBLICAS);
assert.match(fs.readFileSync("vite.config.js","utf8"),/plugins:\s*\[[^\]]*cofre\(\)/);
// só variáveis públicas declaradas são usadas no código
for(const f of fs.readdirSync("src").filter(f=>/\.(jsx?|mjs)$/.test(f)&&!f.startsWith("test_")))
  for(const m of fs.readFileSync("src/"+f,"utf8").matchAll(/import\.meta\.env(?:\.(\w+))?/g))
    assert(["DEV","PROD","MODE",...PUBLICAS].includes(m[1]),f+" usa "+m[0]);
for(const l of fs.readFileSync(".env.example","utf8").split(/\r?\n/))assert(!l||l[0]==="#"||l.endsWith("="),"modelo com valor");
assert.deepEqual(examinar("const a=1;const chave=usuario.id"),[]);
assert.deepEqual(examinar("x='gsk"+"_"+"a1".repeat(26)+"'"),["Groq"]);
assert.deepEqual(examinar("x='"+falso+"'",[["MINHA_KEY",falso]]),["valor de MINHA_KEY"]);
assert.deepEqual(examinar(btoa(falso),[["MINHA_KEY",falso]]),["valor de MINHA_KEY"]);
const d=fs.mkdtempSync(path.join(os.tmpdir(),"cofre-"));
try{
  fs.writeFileSync(path.join(d,".env"),Buffer.concat([Buffer.from([255,254]),Buffer.from(NOME+"="+falso+"\r\n","utf16le")]));
  assert.equal(lerEnv(path.join(d,".env"))[NOME],falso,"arquivo UTF-16");
  assert(privados(d,{}).some(([k,v])=>k===NOME&&v===falso));
  fs.mkdirSync(path.join(d,"dist"));fs.writeFileSync(path.join(d,"dist","a.js"),"let q='"+falso+"'");
  const r=examinarPasta(path.join(d,"dist"),privados(d,{}));
  assert.deepEqual(r.achados,["a.js: valor de "+NOME]);assert(!JSON.stringify(r).includes(falso));
}finally{fs.rmSync(d,{recursive:true})}
console.log("cofre ok");
