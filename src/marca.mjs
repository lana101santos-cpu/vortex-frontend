// Identidade pública. ÚNICO lugar para mudar nome, slogan e nomes das ferramentas na tela.
// O servidor tem o par deste arquivo em vortex_marca.py; test_marca.mjs confere se os dois batem.
// Tudo aqui vai para o navegador de qualquer visitante: nunca coloque chaves, senhas ou tokens.
export const MARCA=Object.freeze({
  produto:"ROUDEN AI",
  curto:"ROUDEN",
  empresa:"NOETRIUM",
  slogan:"Intelligence Beyond Limits.",
  descricao:"Assistente de inteligência artificial para conversar, estudar, programar e criar imagens.",
  chat:"Rouden Chat",
  auto:"Rouden Auto",
  fast:"Rouden Fast",
  think:"Rouden Think",
  code:"Rouden Code",
  lab:"Rouden Lab",
  studio:"Rouden Studio",
  suporte:"Suporte ROUDEN AI",
  arquivo:"rouden",          // começo do nome dos arquivos baixados
  simbolo:"/orbital.svg"
});
// Troca {{produto}}, {{slogan}} etc. nos arquivos que não passam pelo React: index.html, manifesto e sw.js.
export function preencher(texto){
  return texto.replace(/\{\{(\w+)\}\}/g,(_,k)=>{if(!(k in MARCA))throw Error("Campo de marca desconhecido: "+k);return MARCA[k]});
}
