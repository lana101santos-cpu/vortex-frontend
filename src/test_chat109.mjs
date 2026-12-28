import assert from "node:assert/strict";
import {executarLab109 as exec,podeTestar109,nomeConta109,separarFontes109,saudacao109} from "./vortexLab109.mjs";
let total=0;
for(const [codigo,out] of [
 ['print("Olá, mundo!")','Olá, mundo!'],
 ["print('Olá')","Olá"],
 ['nome = "Vortex"\nprint("Olá", nome)','Olá Vortex'],
 ['x=850\nprint(x*(1-37/100))','535.5'],
 ['print(2+3*4)','14'],
 ['print((2+3)*4)','20'],
 ['print(-5%3)','1'],
 ['print("a"+"b")','ab'],
 ['print("a\\n b")','a\n b'],
 ['print("a\\\"b")','a"b'],
 ['print("")',''],
 ['print()',''],
 ['print("a",2,3)','a 2 3'],
 ['x=3\n# stop\nprint(x)','3'],
 ['print("a b")','a b'],
 ['print("https://exemplo.com")','https://exemplo.com'],
 ['print("x",)','x']
]){assert.equal(exec(codigo),out,codigo);total++}
for(const codigo of [
 'import os','open("secret")','print(fetch("https://test.invalid"))','print(1/0)','print=3','print(nome)',
 'print(1e20)','print(10**50)','print("a"*3)','print("a"+2)','print(1, )\nfor i in range(10):','x = document.cookie',
 'constructor=7','__proto__=1','eval("4")','print("incompleto)','print(2+)', 'print((2)', 'print(1);print(2)',
 'print(9999999999999999)','print("a")\n'.repeat(61),'#'+'x'.repeat(3000),'print('+ '('.repeat(25)+'1'+')'.repeat(25)+')',
]){assert.throws(()=>exec(codigo),undefined,codigo);total++}
assert.equal(podeTestar109('print("ok")','python'),true);total++;
assert.equal(podeTestar109('import os','python'),false);total++;
assert.equal(podeTestar109('print(1)','js'),false);total++;
assert.equal(nomeConta109({nome:"Google",preferencias:{nome:"Servidor"}}),"Servidor");total++;
assert.equal(nomeConta109({nome:" Google ",preferencias:{}}),"Google");total++;
assert.equal(nomeConta109(null),"");total++;
const src='Resumo\n\n### Fontes consultadas\n- [1. Página](https://example.com/a) — 21/12/2026';
assert.equal(separarFontes109(src).texto,"Resumo");assert.equal(separarFontes109(src).fontes[0].host,"example.com");total++;
for(const t of ['### Fontes consultadas\n- [link](javascript:alert(1))','### Fontes consultadas\n- [link](https://user:pass@example.com)','### Fontes consultadas\nNão é uma lista de fontes','```\n### Fontes consultadas\n- [a](https://example.com)\n```']){
 assert.deepEqual(separarFontes109(t),{texto:t,fontes:[]});total++;
}
assert(saudacao109({role:"assistant",boasVindas109:true},0));total++;
assert(!saudacao109({role:"assistant",boasVindas109:true},1));total++;
assert(!saudacao109({role:"assistant",text:"Resposta anterior"},0));total++;
console.log("Vortex V10.9:",total,"testes de laboratório, fontes e perfil aprovados.");
