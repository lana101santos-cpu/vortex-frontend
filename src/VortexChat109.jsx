import {MARCA} from "./marca.mjs";
import React,{lazy,useEffect,useRef,useState,Suspense} from "react";
import {executarLab109,podeTestar109} from "./vortexLab109.mjs";
import "./vortex-chat109.css";
const DALVALab114=lazy(()=>import("./VortexLab114.jsx"));

const icons={
  copy:"M8 8h12v12H8z M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2",
  sound:"M3 9h4l5-4v14l-5-4H3z M16 9a4 4 0 0 1 0 6 M18 6a8 8 0 0 1 0 12",
  stop:"M6 6h12v12H6z",download:"M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4",
  share:"M12 15V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2",
  code:"m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18",
  web:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18",
  check:"m5 12 5 5L20 7", close:"M6 6l12 12M18 6 6 18",
  link:"M13 11a4 4 0 0 0-6-1l-3 3a4 4 0 1 0 6 6l2-2M11 13a4 4 0 0 0 6 1l3-3a4 4 0 0 0-6-6l-2 2",
  arrow:"M5 12h14m-6-6 6 6-6 6"
};
export function Icon109({tipo,size=19}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[tipo]||icons.link}/></svg>;
}
export function Acoes109({texto,Narrar,baixar}){
  const [status,setStatus]=useState(""),[copiado,setCopiado]=useState(false);
  const timer=useRef(null);
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  const avisar=(msg,ok=false)=>{setStatus(msg);setCopiado(ok);clearTimeout(timer.current);timer.current=setTimeout(()=>{setStatus("");setCopiado(false)},3200)};
  return <div className="vx109-actions">
    <button type="button" className="vx109-icon" title="Copiar resposta" aria-label="Copiar resposta" onClick={async()=>{try{await navigator.clipboard.writeText(texto);avisar("Resposta copiada",true)}catch{avisar("Selecione o texto para copiar")}}}><Icon109 tipo={copiado?"check":"copy"}/></button>
    {Narrar&&<div className="vx109-voz-preservada"><Narrar texto={texto} compacto109/></div>}
    <button type="button" className="vx109-icon" title="Baixar resposta" aria-label="Baixar resposta" onClick={()=>{try{baixar(texto);avisar("Download solicitado")}catch{avisar("Não foi possível baixar")}}}><Icon109 tipo="download"/></button>
    {typeof navigator.share==="function"&&<button type="button" className="vx109-icon" title="Compartilhar resposta" aria-label="Compartilhar resposta" onClick={async()=>{try{await navigator.share({title:`Resposta da ${MARCA.produto}`,text:texto})}catch(e){if(e?.name!=="AbortError")avisar("Não foi possível compartilhar")}}}><Icon109 tipo="share"/></button>}
    <span className="vx109-action-status" role="status">{status}</span>
  </div>;
}
export function Fontes109({fontes}){
  if(!fontes?.length)return null;
  return <section className="vx109-sources" aria-label="Fontes da resposta"><div className="vx109-source-title"><Icon109 tipo="web" size={17}/><strong>Fontes da resposta</strong><span>{fontes.length}</span></div>
    <div className="vx109-source-grid">{fontes.map((f,i)=><a key={i} href={f.url} target="_blank" rel="noopener noreferrer"><span className="vx109-domain">{f.host}<Icon109 tipo="arrow" size={14}/></span><b>{f.titulo}</b>{f.data&&<small>{f.data}</small>}</a>)}</div>
  </section>;
}
export function Lab109({consultar,autenticado,ocupado,uid,Texto,pedido,aoAbrir,aoFechar}){
  const [modo114,setModo114]=useState("web"),[aberto114,setAberto114]=useState(false);
  const ref=useRef(null), trigger=useRef(null),editor=useRef(null),retorno=useRef(null),porEndereco=useRef(false);
  const [codigo,setCodigo]=useState('print("Olá, mundo!")\nvalor = 850\nprint(valor * 0.63)'),[saida,setSaida]=useState(null);
  const abrir=(texto)=>{
    retorno.current=document.activeElement;
    if(typeof texto==="string"){setCodigo(texto);setSaida(null);setModo114("calc");}else setModo114("web");
    setAberto114(true);
    if(ref.current&&!ref.current.open)ref.current.showModal();
    requestAnimationFrame(()=>editor.current?.focus({preventScroll:true}));
  };
  // A tela do Laboratório tem endereço próprio: o menu e o botão Voltar abrem e fecham esta janela.
  useEffect(()=>{if(pedido){if(!ref.current?.open)abrir()}else if(ref.current?.open&&porEndereco.current)ref.current.close();porEndereco.current=!!pedido},[pedido]);
  useEffect(()=>{
    const handler=e=>{const s=e.detail;if(typeof s==="string"&&podeTestar109(s,"python"))abrir(s)};
    window.addEventListener("vortexLab109",handler);
    return ()=>window.removeEventListener("vortexLab109",handler);
  },[]);
  return <><button ref={trigger} type="button" className="vx109-tool" aria-haspopup="dialog" aria-label={MARCA.lab} onClick={()=>aoAbrir?aoAbrir():abrir()}><Icon109 tipo="code" size={16}/><span>Laboratório</span></button>
    <dialog ref={ref} className={"vx109-lab"+(modo114==="web"?" vx114-dialog":"")} aria-labelledby="vx109-lab-title" onClick={e=>{if(e.target===ref.current)ref.current.close()}} onClose={()=>{setAberto114(false);aoFechar?.();const el=retorno.current;if(el?.isConnected)el.focus({preventScroll:true});else trigger.current?.focus({preventScroll:true});}}>
      <div className="vx109-lab-inner">
        <header><div><strong id="vx109-lab-title">{MARCA.lab}</strong><small>Crie, edite e teste aplicativos</small></div><button type="button" className="vx109-icon" aria-label="Fechar laboratório" onClick={()=>ref.current.close()}><Icon109 tipo="close"/></button></header>
        <div className="vx114-mode"><button type="button" aria-pressed={modo114==="web"} onClick={()=>setModo114("web")}>Aplicativos web</button><button type="button" aria-pressed={modo114==="calc"} onClick={()=>setModo114("calc")}>Cálculos Python</button></div>
        <div hidden={modo114!=="web"}><Suspense fallback={<p role="status">Carregando laboratório…</p>}><DALVALab114 key={uid||"visitante"} uid={uid} consultar={consultar} autenticado={autenticado} ocupado={ocupado} ativo={aberto114&&modo114==="web"} Texto={Texto}/></Suspense></div>
        {modo114==="calc"&&<>
        <p>Use variáveis, números, textos e <code>print()</code>. Não executa Python completo, imports, rede ou arquivos.</p>
        <label htmlFor="vx109-code">Código</label>
        <textarea id="vx109-code" ref={editor} spellCheck={false} maxLength={3000} rows={7} value={codigo} onChange={e=>{setCodigo(e.target.value);setSaida(null)}}/>
        <div className="vx109-lab-actions"><button type="button" onClick={()=>{setCodigo('print("Olá, mundo!")');setSaida(null)}}>Exemplo</button><button type="button" className="vx109-run" onClick={()=>{try{setSaida({texto:executarLab109(codigo),erro:false})}catch(e){setSaida({texto:e.message,erro:true})}}}>Executar</button></div>
        <label>Saída</label><pre role="status" data-erro={!!saida?.erro}>{saida?saida.texto||"(linha em branco)":"Aguardando execução"}</pre></>}
      </div>
    </dialog>
  </>;
}
export function TestarCodigo109({codigo,lang}){
  if(!podeTestar109(codigo,lang))return null;
  return <button type="button" title="Abrir no laboratório de cálculos" onClick={()=>window.dispatchEvent(new CustomEvent("vortexLab109",{detail:codigo}))}><Icon109 tipo="code" size={14}/> Testar</button>;
}
export function Particulas109({ativo,discreto}){
  // Partículas determinísticas: sem canvas, vídeo ou requisições.
  const pontos=Array.from({length:36},(_,i)=>{
    const a=i*2.3999632297, raio=12+((i*37)%79), x=50+Math.cos(a)*raio*.46,y=50+Math.sin(a)*raio*.25;
    return <i key={i} style={{left:x+"%",top:y+"%","--d":(i%3+1)+"px","--delay":-(i%13)+"s","--c":i%5===0?"#839fff":i%3===0?"#a87bff":"#7041ce"}}/>;
  });
  return <div className="vx109-particles" data-ativo={!!ativo} data-discreto={!!discreto} aria-hidden="true">{pontos}</div>;
}


