import {MARCA} from "./marca.mjs";
import React,{useEffect,useRef,useState} from "react";
import {Marca110} from "./Vortex110.jsx";
import {baixarArquivo,concluirGeracao,emCurso as pendente,lembrarCena,Miniatura12,nomeModelo,useHistorico} from "./conta12.jsx";
import {irPara,num,PedirLogin} from "./ui12.jsx";
import "./midia12.css";

const nomes={texto:"Texto",foto:"Foto inicial",quadros:"Início e fim",som:"Texto com áudio"};
const estados={enviando:"Enviando pedido",fila:"Na fila",processando:"Gerando",cancelando:"Cancelamento solicitado",cancelado:"Cancelado. Créditos devolvidos.",incerto:"Envio sem confirmação. Consulte o suporte com o código do pedido.",falhou:"Falha na geração. Créditos devolvidos.",pronto:"Concluído"};
const motivos={
  "Oferta em revisão":"Esta opção está bloqueada porque o preço em créditos ainda está em revisão.",
  "Valor em créditos em revisão":"Esta opção está bloqueada porque o preço em créditos ainda está em revisão.",
  "Catálogo ou tarifa sem confirmação":"Não foi possível confirmar o serviço de geração agora. Nada será cobrado. Tente atualizar mais tarde.",
  "Geração pausada":"A geração está pausada no momento. Nada será cobrado.",
  "Acima do teto diário":"Esta opção custa mais que o limite diário de uso da conta."
};
const rascunhos=new Map(); // o texto fica ao trocar de tela
const escolhas=(lista,k)=>[...new Set(lista.map(o=>o[k]))];
async function foto(file){
  if(!file||file.size>12000000||!["image/jpeg","image/webp","image/png"].includes(file.type))throw Error("Use JPG, PNG ou WebP de até 12 MB.");
  const bitmap=await createImageBitmap(file);
  const escala=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
  const c=document.createElement("canvas");
  c.width=Math.round(bitmap.width*escala);c.height=Math.round(bitmap.height*escala);
  c.getContext("2d").drawImage(bitmap,0,0,c.width,c.height);bitmap.close();
  return c.toDataURL("image/jpeg",.82);
}

function Resultado({item,avisar}){
  const video=item.tipo==="video";
  const baixar=()=>baixarArquivo(item.url,MARCA.arquivo+"-"+item.id.slice(0,8)+(video?".mp4":".jpg"));
  return <>{video?<video src={item.url} controls playsInline preload="metadata" onError={()=>avisar("Vídeo indisponível. Verifique se o link expirou.")}/>:<img alt="Criação concluída" src={item.url} referrerPolicy="no-referrer" onError={()=>avisar("Imagem indisponível. Verifique se o link expirou.")}/>}
    <div className="vx12-actions"><button onClick={baixar}>Baixar {video?"vídeo":"imagem"}</button><a href={item.url} target="_blank" rel="noreferrer">Abrir arquivo ↗</a></div></>;
}

export default function Midia12({tipo,uid,base,headers,inicial="",saldo}){
  const video=tipo==="video", titulo=video?"Vídeos":"Imagens";
  const [texto,setTexto]=useState(()=>inicial||rascunhos.get(uid+tipo)||""),[lista,setLista]=useState([]),[hist,setHist]=useState([]),[sel,setSel]=useState({});
  const [arquivos,setArquivos]=useState({}),[ativo,setAtivo]=useState(""),[erro,setErro]=useState(""),[ciclo,recarregar]=useState(0);
  const [buscando,setBuscando]=useState(!!uid),[envio,setEnvio]=useState(false);
  const trava=useRef(false),dialog=useRef(null);
  const api=base+"/v12/midia";
  async function request(path="",opts={}){
    const r=await fetch(api+path,{headers:headers(),cache:"no-store",credentials:"include",signal:AbortSignal.timeout(35000),...opts});
    const d=await r.json().catch(()=>null);
    if(!r.ok||!d)throw Error(typeof d?.detail==="string"?d.detail:"Não foi possível confirmar o pedido. Atualize o histórico.");
    return d;
  }
  const h=useHistorico();
  useEffect(()=>{rascunhos.set(uid+tipo,texto)},[texto,uid,tipo]);
  function atualizar(r){
    concluirGeracao(uid,r);
    setHist(h=>[r,...h.filter(x=>x.id!==r.id)]);setAtivo(r.id);
    if(!pendente(r))window.dispatchEvent(new Event("vortexSaldoV7"));
  }
  useEffect(()=>{
    if(!uid)return;
    let vivo=true;setBuscando(true);setErro("");
    request().then(d=>{
      if(!vivo)return;
      if(String(d.usuario_id)!==String(uid))throw Error("Conta desatualizada. Entre novamente.");
      const op=d.ofertas.filter(o=>o.tipo===tipo);
      setLista(op);setHist(d.historico);d.historico.forEach(r=>concluirGeracao(uid,r));
      setSel(prev=>op.find(o=>o.modelo===prev.modelo&&o.formato===prev.formato&&o.modo===prev.modo&&o.segundos===prev.segundos)||op.find(o=>!o.motivo)||op[0]||{});
    }).catch(e=>{if(vivo)setErro(e.message)}).finally(()=>{if(vivo)setBuscando(false)});
    return()=>{vivo=false};
  },[ciclo,uid,tipo]);
  const itens=hist.filter(r=>r.tipo===tipo);
  const job=hist.find(pendente);
  const atual=itens.find(r=>r.id===ativo)||itens[0];
  useEffect(()=>{
    if(!job||job.estado==="incerto")return;
    let vivo=true,timer;
    async function acompanhar(){
      try{const r=await request("/"+job.id);if(vivo){atualizar(r);setErro("")}}
      catch{if(vivo){setErro("A consulta foi interrompida. Tentando novamente com o mesmo pedido…");timer=setTimeout(acompanhar,10000)}}
    }
    timer=setTimeout(acompanhar,3500);
    return()=>{vivo=false;clearTimeout(timer)};
  },[job]);
  function escolher(k,v){
    const campos=["modelo","modo","formato","segundos"];
    const novos=lista.filter(o=>o[k]===v&&campos.slice(0,campos.indexOf(k)).every(c=>o[c]===sel[c]));
    setSel(novos.find(o=>campos.every(c=>c===k||o[c]===sel[c]))||novos.find(o=>!o.motivo)||novos[0]);
    if(k==="modelo"||k==="modo")setArquivos({});
  }
  async function enviar(){
    if(trava.current||sel.motivo||job)return;
    trava.current=true;setEnvio(true);setErro("");dialog.current.close();
    try{
      const d={...sel,id:crypto.randomUUID().replaceAll("-",""),prompt:texto.trim(),conta:String(uid),confirmar:true};
      if(["foto","quadros"].includes(sel.modo))d.inicio=await foto(arquivos.inicio);
      if(sel.modo==="quadros")d.fim=await foto(arquivos.fim);
      lembrarCena(uid,d.id,d.prompt);window.dispatchEvent(new Event("dalvaGeracao"));
      atualizar(await request("",{method:"POST",body:JSON.stringify(d)}));
      window.dispatchEvent(new Event("vortexSaldoV7"));
    }catch(e){setErro(e.message);if(e.name!=="Error")recarregar(x=>x+1)}
    finally{trava.current=false;setEnvio(false)}
  }
  async function cancelar(){
    if(trava.current)return;
    trava.current=true;
    try{atualizar(await request("/"+job.id+"/cancelar",{method:"POST"}))}
    catch(e){setErro(e.message)}finally{trava.current=false}
  }
  const modelos=lista.filter(x=>x.modelo===sel.modelo);
  const modos=modelos.filter(x=>x.modo===sel.modo);
  const outras=sel.motivo&&lista.some(o=>!o.motivo);
  const faltam=!sel.motivo&&!job&&saldo!=null&&sel.custo>saldo?sel.custo-saldo:0;
  const falta=sel.motivo?(motivos[sel.motivo]||sel.motivo+".")+(outras?" Escolha outro formato ou modelo.":""):
    job?(job.estado==="incerto"?"Há um pedido sem confirmação. Fale com o suporte antes de gerar de novo.":"Aguarde a geração em andamento terminar ou cancele o pedido."):
    !texto.trim()?"Escreva a descrição da cena para continuar.":
    ["foto","quadros"].includes(sel.modo)&&!arquivos.inicio?"Envie a imagem inicial para continuar.":
    sel.modo==="quadros"&&!arquivos.fim?"Envie a imagem final para continuar.":"";
  const panel=(k,arr,label,format=x=>x)=><label>{label}<select value={sel[k]} onChange={e=>escolher(k,k==="segundos"?Number(e.target.value):e.target.value)}>{escolhas(arr,k).map(v=><option key={v} value={v}>{format(v)}</option>)}</select></label>;
  return <section className="vx12-media">
    <header><div><small>{MARCA.studio.toUpperCase()}</small><h1>{titulo} IA</h1></div>{uid&&<button disabled={buscando||envio} onClick={()=>recarregar(x=>x+1)}>Atualizar</button>}</header>
    {erro&&<p role="alert">{erro}</p>}
    {!uid?<PedirLogin texto={"Entre na sua conta para criar "+(video?"vídeos.":"imagens.")}/>:buscando?<div className="vx12-skeleton" role="status">Consultando catálogo e histórico…</div>:<>
    <div className="vx12-grid">
      <div className="vx12-card">
        <label>Descrição da cena<textarea maxLength={1200} value={texto} onChange={e=>setTexto(e.target.value)} placeholder={video?"Descreva a cena, o movimento e a luz…":"Descreva o assunto, as cores e a composição…"}/></label>
        <small>{texto.length} / 1.200</small>
        {sel.modelo&&<>
        <div className="vx12-fields">{panel("modelo",lista,"Modelo",v=>lista.find(x=>x.modelo===v)?.nome)}
          {video&&panel("modo",modelos,"Entrada",v=>nomes[v])}
          {panel("formato",modos,"Formato")}
          {video&&panel("segundos",modos,"Duração",x=>{const doFormato=modos.filter(o=>o.formato===sel.formato),o=doFormato.find(o=>o.segundos===x);return (x?x+" segundos":"Cerca de 5 s")+(o?.custo>0&&new Set(doFormato.map(o=>o.custo)).size>1?" · "+num(o.custo)+" créditos":"")})}
        </div>
        {new Set(modos.filter(o=>o.formato===sel.formato).map(o=>o.segundos)).size>1&&new Set(modos.map(o=>o.custo)).size===1&&<small>Todas as durações deste modelo custam o mesmo.</small>}
        {["foto","quadros"].includes(sel.modo)&&<label>Imagem inicial<input key={sel.modelo+sel.modo} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setArquivos({...arquivos,inicio:e.target.files[0]})}/></label>}
        {sel.modo==="quadros"&&<label>Imagem final<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setArquivos({...arquivos,fim:e.target.files[0]})}/></label>}
        <div className="vx12-price"><span>{sel.resolucao}{saldo!=null?" · Seu saldo: "+num(saldo)+" créditos":""}</span><b>{sel.custo>0?num(sel.custo)+" créditos":"Preço em revisão"}</b></div>
        {faltam>0?<div className="d12-falta" role="status"><p>Faltam {num(faltam)} créditos. Esta geração custa {num(sel.custo)} e seu saldo é {num(saldo)}.</p><button type="button" onClick={()=>irPara("creditos")}>Ver planos e créditos</button></div>:<>
        <button className="vx12-go" disabled={!!falta||envio} aria-describedby={falta?"vx12-falta":undefined} onClick={()=>dialog.current.showModal()}>{envio?"Enviando…":sel.motivo?"Indisponível no momento":"Revisar geração"}</button>
        {falta&&!envio&&<small id="vx12-falta" role="status">{falta}</small>}</>}
        <dialog ref={dialog} aria-label="Confirmar geração"><h2>Confirmar geração</h2><p>{sel.nome} · {sel.formato} · {sel.resolucao} {sel.segundos?sel.segundos+" s":""}</p><p>Custa {num(sel.custo)} créditos{saldo!=null?", e seu saldo ficará em "+num(saldo-sel.custo):""}. Se a geração falhar, eles voltam. A descrição{["foto","quadros"].includes(sel.modo)?" e as imagens são enviadas":" é enviada"} à FAL, que gera o arquivo.</p><div className="vx12-actions"><button onClick={()=>dialog.current.close()}>Voltar</button><button className="vx12-go" onClick={enviar}>Gerar por {sel.custo} créditos</button></div></dialog>
        </>}
        {!sel.modelo&&<p>Catálogo indisponível. Atualize para consultar de novo.</p>}
      </div>
      <div className="vx12-card vx12-view">
        {atual?.url?<Resultado key={atual.id} item={atual} avisar={setErro}/>:job&&job.id===atual?.id&&job.estado!=="incerto"?<Marca110 size={62}/>:<><Marca110 size={62}/><h2>{atual?estados[atual.estado]:"Sua criação aparece aqui"}</h2><p>{atual?(atual.url?"":"Código do pedido: "+atual.id.slice(0,10)):"Escolha o formato e confira o valor antes de gerar."}</p></>}
        {job&&<div role="status"><strong>{estados[job.estado]}{job.posicao>0?", posição "+job.posicao:""}</strong>{job.estado!=="incerto"&&<progress aria-label="Geração em andamento"/>}<small>Você pode usar outras telas. Avisamos quando terminar.</small>{job.cancelavel&&<button onClick={cancelar}>Solicitar cancelamento</button>}</div>}
      </div>
    </div>
    <h2>Gerações recentes</h2>
    {itens.length?<div className="vx12-history">{itens.map(r=><button key={r.id} aria-pressed={r.id===atual?.id} onClick={()=>setAtivo(r.id)}><Miniatura12 tipo={r.tipo} url={r.url}/><b>{h?.achar("criacao","m-"+r.id)?.prompt||nomeModelo(r.modelo)}</b><small>{estados[r.estado]}</small><small>{new Date(r.criado*1000).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"})} · {num(r.custo)} créditos</small></button>)}</div>:<p>Suas gerações aparecem aqui.</p>}
    </>}
  </section>
}
