import {MARCA} from "./marca.mjs";
import React,{useEffect,useRef,useState} from "react";
import {ARQUIVOS114,exemplo114,validar114,extrair114,prompt114,documento114,LIMITE114} from "./vortexLab114.mjs";
import {confirmar} from "./ui12.jsx";
import {MODOS12} from "./modos12.mjs";
import "./vortex-lab114.css";

export default function DALVALab114({uid="",consultar,autenticado,ocupado,ativo,Texto}){
 const [arquivos,setArquivos]=useState(()=>({...exemplo114})),[aba,setAba]=useState("html"),[src,setSrc]=useState(""),[run,setRun]=useState(0),[mobile,setMobile]=useState(false);
 const [pedido,setPedido]=useState(""),[modelo,setModelo]=useState("auto"),[mensagens,setMensagens]=useState([]),[sugestao,setSugestao]=useState(null),[busy,setBusy]=useState(false),[aviso,setAviso]=useState("");
 const trava=useRef(false),vivo=useRef(true),log=useRef(null);
 const conta=String(uid||"visitante");
 const CHAVE114="vortex.lab114.projetos.v1:"+conta;
 const ATUAL114="vortex.lab114.atual:"+conta;
 const [projetos,setProjetos]=useState(()=>{try{const dados=JSON.parse(localStorage.getItem(CHAVE114)||"[]");return Array.isArray(dados)?dados:[]}catch{return []}});
 const [projetoAtual,setProjetoAtual]=useState(()=>{try{return localStorage.getItem(ATUAL114)||""}catch{return ""}});
 const [nomeProjeto,setNomeProjeto]=useState("Projeto sem nome");
 useEffect(()=>{
  if(!projetoAtual)return;
  const projeto=projetos.find(p=>p.id===projetoAtual);
  if(projeto){setArquivos({...exemplo114,...projeto.arquivos});setNomeProjeto(projeto.nome||"Projeto sem nome")}
 },[]);
 useEffect(()=>{
  if(!projetoAtual)return;
  const timer=setTimeout(()=>{
   setProjetos(lista=>{
    const atual={id:projetoAtual,nome:nomeProjeto,arquivos:{...arquivos},atualizadoEm:Date.now()};
    const novos=lista.some(p=>p.id===projetoAtual)?lista.map(p=>p.id===projetoAtual?atual:p):[atual,...lista];
    try{localStorage.setItem(CHAVE114,JSON.stringify(novos));localStorage.setItem(ATUAL114,projetoAtual)}catch{}
    return novos;
   });
  },500);
  return()=>clearTimeout(timer);
 },[arquivos,nomeProjeto,projetoAtual]);
 function novoProjeto(){
  const id=globalThis.crypto?.randomUUID?crypto.randomUUID():String(Date.now());
  setArquivos({...exemplo114});setNomeProjeto("Projeto sem nome");setProjetoAtual(id);setSrc("");setSugestao(null);setAviso("Novo projeto criado.");
 }
 function abrirProjeto(id){
  const projeto=projetos.find(p=>p.id===id);if(!projeto)return;
  setProjetoAtual(id);setArquivos({...exemplo114,...projeto.arquivos});setNomeProjeto(projeto.nome||"Projeto sem nome");setSrc("");setSugestao(null);
  try{localStorage.setItem(ATUAL114,id)}catch{}
 }
 async function excluirProjeto(id){
  if(!await confirmar({titulo:"Excluir este projeto?",texto:"Ele está guardado só neste navegador. Não dá para desfazer.",sim:"Excluir",perigo:true}))return;
  setProjetos(lista=>{
   const novos=lista.filter(p=>p.id!==id);
   try{localStorage.setItem(CHAVE114,JSON.stringify(novos))}catch{}
   return novos;
  });
  if(projetoAtual===id){setProjetoAtual("");setArquivos({...exemplo114});setNomeProjeto("Projeto sem nome");try{localStorage.removeItem(ATUAL114)}catch{}}
 }
 const total=ARQUIVOS114.reduce((n,k)=>n+arquivos[k].length,0);
 useEffect(()=>{vivo.current=true;return()=>{vivo.current=false}},[]);
 useEffect(()=>{log.current?.scrollTo({top:log.current.scrollHeight})},[mensagens,busy]);
 useEffect(()=>{if(!ativo)setSrc("")},[ativo]);
 function executar(){try{setSrc(documento114(arquivos));setRun(x=>x+1);setAviso("")}catch(e){setAviso(e.message)}}
 async function enviar(e){
  e.preventDefault();
  if(trava.current||!pedido.trim()||!autenticado||ocupado||!consultar)return;
  let prompt;try{prompt=prompt114(pedido,arquivos);if(prompt.length>19000)throw Error("Reduza o pedido ou o código antes de enviar.")}catch(err){setAviso(err.message);return}
  const anterior={...arquivos}, pergunta=pedido.trim();
  trava.current=true;setBusy(true);setAviso("");setSugestao(null);setPedido("");
  setMensagens(m=>[...m.slice(-11),{role:"user",text:pergunta}]);
  try{
   const historico=mensagens.slice(-6).map(m=>({role:m.role,content:m.text.slice(0,1200)}));
   const resposta=await consultar(prompt,modelo,historico);
   if(!vivo.current)return;
   const candidato=extrair114(resposta);
   if(candidato)setSugestao({arquivos:candidato,anterior});
   setMensagens(m=>[...m,{role:"assistant",text:candidato?"Preparei os três arquivos. Revise e aplique a sugestão quando estiver pronto.":resposta}]);
  }catch(e){if(vivo.current){setAviso(e?.message||"Não foi possível consultar o modelo.");setPedido(p=>p||pergunta)}}
  finally{trava.current=false;if(vivo.current)setBusy(false)}
 }
 async function aplicar(){
  if(!sugestao)return;
  if(ARQUIVOS114.some(k=>arquivos[k]!==sugestao.anterior[k])&&!await confirmar({titulo:"Substituir seu código?",texto:`Você mudou o código enquanto a ${MARCA.produto} respondia. A sugestão troca os três arquivos.`,sim:"Substituir"}))return;
  setArquivos(sugestao.arquivos);setSugestao(null);setSrc("");setAviso("Código aplicado. Revise e clique em Executar.");
 }
 function baixar(){
  try{const url=URL.createObjectURL(new Blob([documento114(arquivos)],{type:"text/html;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=`${MARCA.arquivo}-app.html`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){setAviso(e.message)}
 }
 return <section className="vx114-workspace">
  <div className="vx114-panel vx114-ai">
   <div className="vx114-heading"><strong>Assistente de código</strong><small>Usa suas mensagens do dia</small></div>
   <label htmlFor="vx114-model">Modo da {MARCA.curto}</label>
   <select id="vx114-model" value={modelo} onChange={e=>setModelo(e.target.value)} disabled={busy}>
    {MODOS12.map(m=><option key={m.id} value={m.id}>{m.nome}</option>)}
   </select>
   <div className="vx114-log" ref={log} role="log" aria-live="polite">{!mensagens.length&&<p>Descreva o app que deseja criar ou peça ajuda com o código.</p>}{mensagens.map((m,i)=><div key={i} data-role={m.role}><b>{m.role==="user"?"Você":MARCA.produto}</b>{m.role==="assistant"&&Texto?<div className="vx114-texto"><Texto texto={m.text}/></div>:<span>{m.text}</span>}</div>)}{busy&&<p>Escrevendo…</p>}</div>
   {sugestao&&<details className="vx114-proposta"><summary>Revisar código proposto</summary>{ARQUIVOS114.map(k=><div key={k}><b>{k.toUpperCase()}</b><pre>{sugestao.arquivos[k]}</pre></div>)}<button type="button" onClick={aplicar}>Aplicar ao editor</button></details>}
   <form onSubmit={enviar}><label htmlFor="vx114-pedido">Sua mensagem</label><textarea id="vx114-pedido" rows={3} maxLength={1800} value={pedido} onChange={e=>setPedido(e.target.value)} placeholder="Crie uma lista de tarefas..."/><button type="submit" className="vx114-primary" disabled={!autenticado||!consultar||busy||ocupado||!pedido.trim()}>Enviar</button></form>
   <small>{!autenticado?"Entre na conta para usar a IA; o editor funciona sem login.":"Cada pedido usa uma mensagem do dia, como no chat."}</small>
  </div>
  <div className="vx114-panel vx114-editor">
   <div className="vx114-heading"><strong>Editor</strong><small>{total.toLocaleString("pt-BR")} / {LIMITE114.toLocaleString("pt-BR")}</small></div>
   <div className="vx114-projetos">
    <input aria-label="Nome do projeto" value={nomeProjeto} onChange={e=>setNomeProjeto(e.target.value)} disabled={!projetoAtual}/>
    <select aria-label="Projetos salvos" value={projetoAtual} onChange={e=>abrirProjeto(e.target.value)}><option value="">Projetos salvos</option>{projetos.map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}</select>
    <button type="button" onClick={novoProjeto}>Novo projeto</button>
    {projetoAtual&&<button type="button" onClick={()=>excluirProjeto(projetoAtual)}>Excluir</button>}
   </div>
   <div role="group" aria-label="Arquivos" className="vx114-tabs">{ARQUIVOS114.map(k=><button key={k} type="button" aria-pressed={aba===k} onClick={()=>setAba(k)}>{{html:"index.html",css:"style.css",js:"script.js"}[k]}</button>)}</div>
   <textarea aria-label={"Editor "+aba} spellCheck={false} className="vx114-code" value={arquivos[aba]} onChange={e=>{const v=e.target.value;setArquivos(a=>({...a,[aba]:v}))}} maxLength={LIMITE114} onKeyDown={e=>{if(e.key==="Tab"&&!e.shiftKey){e.preventDefault();const t=e.currentTarget,p=t.selectionStart,end=t.selectionEnd;setArquivos(a=>({...a,[aba]:a[aba].slice(0,p)+"  "+a[aba].slice(end)}));requestAnimationFrame(()=>t.setSelectionRange(p+2,p+2))}}}/>
   <div className="vx114-actions"><button type="button" onClick={async()=>{if(await confirmar({titulo:"Voltar ao exemplo?",texto:"O código atual será substituído pelo exemplo.",sim:"Substituir"})){setArquivos({...exemplo114});setSrc("");setSugestao(null)}}}>Exemplo</button><button type="button" onClick={baixar} disabled={total>LIMITE114}>Baixar HTML</button></div>
  </div>
  <div className="vx114-panel vx114-preview">
   <div className="vx114-heading"><strong>Prévia</strong><small>{src?"Em execução":"Sem execução"}</small></div>
   <div className="vx114-actions"><button type="button" aria-pressed={!mobile} onClick={()=>setMobile(false)}>Desktop</button><button type="button" aria-pressed={mobile} onClick={()=>setMobile(true)}>Celular</button></div>
   <div className="vx114-previewbox">{src?<iframe key={run} title="Prévia isolada do aplicativo" sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={src} className={mobile?"vx114-mobile":""}/>:<div className="vx114-empty"><strong>Seu aplicativo aparece aqui</strong><p>Execute o código para visualizar e interagir.</p></div>}</div>
   <div className="vx114-actions"><button type="button" className="vx114-primary" onClick={executar} disabled={total>LIMITE114}>Executar</button><button type="button" disabled={!src} onClick={()=>setSrc("")}>Parar</button></div>
   <small>Prévia isolada, sem APIs ou bibliotecas externas. Execute apenas código revisado; loops infinitos podem travar a aba. Os projetos ficam só neste navegador: baixe o HTML para guardar uma cópia.</small>
  </div>
  {aviso&&<div className="vx114-notice" role="status">{aviso}</div>}
 </section>
}


