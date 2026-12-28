import React from "react";

export function celulas12(linha){
  const partes=[""];
  let codigo=false;
  const s=linha.trim().replace(/^\|/,"").replace(/(?<!\\)\|$/,"");
  for(let i=0;i<s.length;i++){
    let c=s[i];
    if(c==="\\"&&s[i+1]==="|"){partes[partes.length-1]+="|";i++;continue}
    if(c==="\x60")codigo=!codigo;
    if(!codigo&&c==="|")partes.push("");
    else partes[partes.length-1]+=c;
  }
  return partes.map(x=>x.trim());
}
const tokens=/(\/\/[^\n]*|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|<\/?[\w-]+|#[a-fA-F\d]{3,8}\b|\b(?:const|let|var|import|export|return|await|async|function|class|def|for|if|else|from|while|new|try|catch|true|false|null|print|document|window)\b|\b\d+(?:\.\d+)?(?:px|em|rem|%|s)?\b)/g;
export function Realce12({texto}){
  return texto.split(tokens).map((s,i)=>i%2===0?s:<span key={i} style={{color:/^(\/|<!)/.test(s)?"#9c9cb7":/^['"]/.test(s)?"#9ee5bf":/^[0-9#]/.test(s)?"#ffbd87":s.startsWith("<")?"#86d3ff":"#d5a4ff"}}>{s}</span>);
}
