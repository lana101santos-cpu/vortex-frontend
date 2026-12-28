import {MARCA} from "./marca.mjs";
// Os quatro modos de conversa. O roteamento é decidido no servidor (vortex_modos_v12.py);
// aqui ficam só os nomes e o que muda para quem usa. Cada texto precisa bater com a regra de lá.
export const MODOS12=[
  {id:"auto",ia:"v6:auto",nome:MARCA.auto,texto:"Recomendado. Escolhe o modelo conforme a pergunta."},
  {id:"fast",ia:"v6:fast",nome:MARCA.fast,texto:"Respostas curtas, pelo modelo que está respondendo mais rápido. Não pesquisa sozinha."},
  {id:"think",ia:"v6:think",nome:MARCA.think,texto:"Raciocina mais e confere os passos. Pode demorar."},
  {id:"code",ia:"v6:code",nome:MARCA.code,texto:"Programação: código completo, erros tratados e como testar."}
];
export const modo12=id=>MODOS12.find(m=>m.id===id)||null;
// "auto" vira "v6:auto"; a escolha manual já é o código do modelo.
export const iaDoModo=id=>modo12(id)?.ia||(typeof id==="string"&&id.startsWith("v6:")?id:"v6:auto");
