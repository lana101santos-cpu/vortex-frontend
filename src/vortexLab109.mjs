// Interpretador local de um subconjunto de expressões. Nunca executa JS/Python.
export function executarLab109(texto) {
  if (typeof texto !== "string" || texto.length > 3000) throw Error("Limite de 3.000 caracteres.");
  const linhas = texto.replace(/\r\n?/g, "\n").split("\n");
  if (linhas.length > 60) throw Error("Limite de 60 linhas.");
  const vars = new Map(), saida = [];
  let passos = 0;
  const reservado = new Set(["print","import","from","eval","exec","open","function","constructor","prototype","class","while","for","def","return","lambda","__proto__"]);
  const conferir = x => {
    if (typeof x === "string") {
      if (x.length > 1000) throw Error("Texto excede 1.000 caracteres.");
    } else if (typeof x !== "number" || !Number.isFinite(x) || Math.abs(x) > 1e15) throw Error("Resultado fora do limite numérico.");
    return x;
  };
  function tokens(s) {
    const ts = []; let i = 0;
    while (i < s.length) {
      if (/\s/.test(s[i])) { i++; continue; }
      const c = s[i];
      if (c === '"' || c === "'") {
        i++; let v = "", fechou = false;
        while (i < s.length) {
          const a = s[i++];
          if (a === c) { fechou = true; break; }
          if (a === "\\") {
            const b = s[i++], escapes = {"n":"\n","t":"\t","r":"\r","\\":"\\",'"':'"',"'":"'"};
            if (!Object.hasOwn(escapes,b)) throw Error("Escape de texto não suportado.");
            v += escapes[b];
          } else v += a;
        }
        if (!fechou) throw Error("Texto sem aspas de fechamento.");
        ts.push({tipo:"str",v:conferir(v)});
      } else {
        const m = /^(?:\d+(?:\.\d+)?|[A-Za-z][A-Za-z0-9_]{0,23}|[+*/%(),\-])/.exec(s.slice(i));
        if (!m) throw Error("Expressão não suportada.");
        const v=m[0];i+=v.length;
        ts.push({tipo:/^\d/.test(v)?"num":/^[A-Za-z]/.test(v)?"nome":"op",v});
      }
      if (ts.length > 100) throw Error("Limite de complexidade.");
    }
    return ts;
  }
  function avaliar(s,imprimir=false) {
    const ts=tokens(s);let i=0;
    const op=()=>ts[i]?.tipo==="op"?ts[i].v:null;
    const num=x=>{if(typeof x!=="number")throw Error("Esta operação exige números.");return x;};
    function prim(n){
      if(n>20||++passos>2000)throw Error("Limite de complexidade.");
      const t=ts[i++];
      if(!t)throw Error("Expressão incompleta.");
      if(t.tipo==="op"&&t.v==="("){const x=soma(n+1);if(op()!==")")throw Error("Parênteses inválidos.");i++;return x;}
      if(t.tipo==="op"&&["-","+"].includes(t.v))return conferir((t.v==="-"?-1:1)*num(prim(n+1)));
      if(t.tipo==="str")return t.v;
      if(t.tipo==="num")return conferir(Number(t.v));
      if(t.tipo==="nome"&&vars.has(t.v))return vars.get(t.v);
      throw Error("Número, texto ou variável desconhecida.");
    }
    function mult(n){let x=prim(n);while(["*","/","%"].includes(op())){const k=ts[i++].v,y=num(prim(n));x=num(x);if((k==="/"||k==="%")&&y===0)throw Error("Divisão por zero.");x=conferir(k==="*"?x*y:k==="/"?x/y:((x%y)+y)%y);}return x;}
    function soma(n){let x=mult(n);while(["+","-"].includes(op())){const k=ts[i++].v,y=mult(n);x=conferir(k==="+"&&typeof x==="string"&&typeof y==="string"?x+y:k==="+"?num(x)+num(y):num(x)-num(y));}return x;}
    if(imprimir&&ts.length===0)return "";
    const xs=[soma(0)];
    if(imprimir)while(op()===","){i++;if(i===ts.length)break;xs.push(soma(0));}
    if(i!==ts.length)throw Error("Expressão não suportada ou incompleta.");
    return imprimir?xs.map(String).join(" "):xs[0];
  }
  for(let l of linhas){
    l=l.trim();if(!l||l.startsWith("#"))continue;
    const p=/^print\s*\((.*)\)$/.exec(l),a=/^([A-Za-z][A-Za-z0-9_]{0,23})\s*=\s*(.+)$/.exec(l);
    if(p)saida.push(avaliar(p[1],true));
    else if(a){if(reservado.has(a[1]))throw Error("Nome não permitido.");vars.set(a[1],avaliar(a[2]));}
    else saida.push(String(avaliar(l)));
    if(saida.join("\n").length>8000)throw Error("Limite de saída.");
  }
  return saida.length?saida.join("\n"):"Concluído sem saída. Use print(expressão).";
}
export function podeTestar109(codigo,lang){
  if(!/^(?:python|py)$/i.test(String(lang).trim())||typeof codigo!=="string"||!codigo.trim()||codigo.length>3000)return false;
  try{executarLab109(codigo);return true;}catch{return false;}
}
// O nome confirmado no servidor tem prioridade sobre o cache do aparelho.
export function nomeConta109(usuario){
  const nome=usuario?.preferencias?.nome;
  for(const n of [nome,usuario?.nome])if(typeof n==="string"&&n.trim())return n.trim().slice(0,60);
  return "";
}
// Reconhece apenas o rodapé de links que o chat já apresenta. Não marca como verificado.
export function separarFontes109(texto){
  const original=String(texto??""); const linhas=original.replace(/\r\n?/g,"\n").split("\n");
  let emCodigo=false,candidato=-1;
  for(let i=0;i<linhas.length;i++){
    if(/^\s*```/.test(linhas[i]))emCodigo=!emCodigo;
    else if(!emCodigo&&/^#{1,6}\s+Fontes consultadas\s*$/i.test(linhas[i].trim()))candidato=i;
  }
  if(candidato<0||emCodigo)return {texto:original,fontes:[]};
  const fontes=[];
  for(const l of linhas.slice(candidato+1)){
    if(!l.trim())continue;
    const m=/^\s*[-*]\s+\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)(?:\s+—\s+([^\n]+))?\s*$/i.exec(l);
    if(!m)return {texto:original,fontes:[]};
    try{const u=new URL(m[2]);if(!["http:","https:"].includes(u.protocol)||u.username||u.password)return {texto:original,fontes:[]};fontes.push({titulo:m[1],url:u.href,host:u.hostname,data:m[3]||""});}catch{return {texto:original,fontes:[]};}
    if(fontes.length>30)return {texto:original,fontes:[]};
  }
  return fontes.length?{texto:linhas.slice(0,candidato).join("\n").trimEnd(),fontes}:{texto:original,fontes:[]};
}
export function saudacao109(m,i=0){
  return i===0&&m?.role==="assistant"&&!m.imageUrl&&!m.videoUrl&&!m.audioUrl&&!m.clima_card&&
    (m.boasVindas109===true||m.text==="Olá! Sou o **Vortex AI**, seu assistente de inteligência artificial. ✨ Como posso ajudar hoje?"||/^Olá, [^\n]{1,60}! Como posso ajudar hoje\?$/.test(m.text||""));
}
