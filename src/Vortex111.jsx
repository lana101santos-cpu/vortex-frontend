import {Convidados12} from "./Convidados12.jsx";
import React,{useEffect,useState} from "react";

const box={border:"1px solid #7955aa80",borderRadius:16,background:"#151020",color:"#f1e8ff",padding:14,margin:"14px 0",overflowWrap:"anywhere"};
const btn={border:"1px solid #9771db77",borderRadius:10,background:"#301d51",color:"#f5eaff",padding:"9px 13px",cursor:"pointer",fontSize:14};
const tags=new Set("article address main nav header footer section aside div p span strong b em i u small code pre h1 h2 h3 h4 h5 h6 label button a ul ol li table thead tbody th tr td tfoot dl dt dd blockquote details summary progress meter time br hr figure figcaption style".split(" "));
function montar(html,css){
  const t=document.createElement("template");
  t.innerHTML=html;
  const saida=document.createElement("div");
  let n=0;
  function copiar(no,pai,nivel){
    if(++n>2500||nivel>45)throw Error();
    if(no.nodeType===3){pai.append(document.createTextNode(no.nodeValue));return;}
    if(no.nodeType!==1||!tags.has(no.localName)||no.namespaceURI!=="http://www.w3.org/1999/xhtml")return;
    const novo=document.createElement(no.localName);
    for(const a of ["class","id","style","title","lang","dir","open","value","max","min","colspan","rowspan"])
      if(no.hasAttribute(a))novo.setAttribute(a,no.getAttribute(a));
    if(no.localName==="style")novo.textContent=no.textContent.replaceAll("<"," ");
    else for(const filho of no.childNodes)copiar(filho,novo,nivel+1);
    pai.append(novo);
  }
  for(const filho of t.content.childNodes)copiar(filho,saida,0);
  const politica="default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline'; object-src 'none'; connect-src 'none'";
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+politica+'"><style>body{font:16px system-ui;background:white}'+css.replaceAll("<"," ")+'</style></head><body>'+saida.innerHTML+'<style>*{animation:none!important;transition:none!important}</style></body></html>';
}
export function Previa111({texto}){
  const [doc,setDoc]=useState(""),[movel,setMovel]=useState(false),[erro,setErro]=useState(false);
  useEffect(()=>{setDoc("");setErro(false)},[texto]);
  if(typeof texto!=="string"||texto.length>90000)return null;
  const blocos=[...texto.matchAll(/^\x60{3}(html|css)\s*\r?\n([\s\S]*?)^\x60{3}[ \t]*\r?$/gim)];
  const html=blocos.find(m=>m[1].toLowerCase()==="html")?.[2];
  if(!html)return null;
  function alternar(){
    if(doc){setDoc("");return}
    try{setDoc(montar(html,blocos.filter(m=>m[1].toLowerCase()==="css").map(m=>m[2]).join("\n")));setErro(false)}
    catch{setErro(true)}
  }
  return <section style={box}>
    <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:10}}>
      <strong style={{flex:1}}>Prévia do app</strong>
      {doc&&<button type="button" style={btn} onClick={()=>setMovel(!movel)}>{movel?"Expandir":"Celular"}</button>}
      <button type="button" aria-expanded={!!doc} style={btn} onClick={alternar}>{doc?"Fechar prévia":"Visualizar HTML"}</button>
    </div>
    <p style={{fontSize:13,color:"#cec0e1",marginBottom:0}}>Layout estático em HTML e CSS. Scripts, formulários e recursos externos ficam desativados. Alguns elementos podem mudar.</p>
    {erro&&<p role="alert">Página muito complexa. Peça um exemplo menor em HTML.</p>}
    {doc&&<iframe title="Prévia estática do app" sandbox="" referrerPolicy="no-referrer" srcDoc={doc} style={{display:"block",margin:"12px auto 0",width:"100%",maxWidth:movel?360:"100%",height:430,background:"white",border:0,borderRadius:10}}/>}
  </section>;
}

export function Painel111({base,headers}){
  const [d,setD]=useState(null),[ciclo,setCiclo]=useState(0);
  useEffect(()=>{
    const c=new AbortController();
    let exp;
    const t=setTimeout(()=>c.abort(),12000);
    fetch(base+"/v111/admin",{credentials:"include",headers:headers(),signal:c.signal,cache:"no-store"})
      .then(r=>r.ok?r.json():null).then(x=>{
        if(c.signal.aborted)return;
        setD(x);
        if(x?.admin)exp=setTimeout(()=>setD(null),Math.max(0,x.ate*1000-Date.now()));
      }).catch(()=>{}).finally(()=>clearTimeout(t));
    return ()=>{clearTimeout(t);clearTimeout(exp);c.abort()};
  },[base,ciclo]);
  if(d?.vincular)return <section style={box}><strong>Vincular administração</strong><p>Configure VORTEX_ADMIN_SUB no servidor com este identificador da sua conta Google. Mantenha-o privado.</p><code>{d.sub}</code></section>;
  if(!d?.admin||!d.fluxo||!d.janela)return null;
  const f=d.fluxo,j=d.janela;
  return <><Convidados12 base={base} headers={headers}/><section style={box}>
    <strong>Administração · Chat Free</strong>
    <p>{f.em_uso} de {f.vagas} vagas ocupadas · {j.ultimos60} de {j.rpm} tentativas no último minuto</p>
    <p>{f.concluidas||0} concluídas · {f.falhas||0} falhas · {f.canceladas||0} canceladas</p>
    <p>{f.lotacao||0} recusas por lotação · {f.repetidas||0} simultâneas da mesma conta · {j.recusas} tentativas bloqueadas por ritmo ou pausa</p>
    <p>Armazenamento da cota — {d.cota}. Chave do roteador {d.roteador?"presente":"ausente"}. Conexão não verificada.</p>
    <p>Leitura de um processo desde a inicialização, há {Math.floor(f.segundos/60)} min. Inclui diagnósticos Free.</p>
    <button type="button" style={btn} onClick={()=>{setD(null);setCiclo(c=>c+1)}}>Atualizar leitura</button>
  </section></>;
}
