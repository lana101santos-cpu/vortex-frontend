// Histórico e galeria da conta aberta: uma única cópia viva para todas as telas.
import {MARCA} from "./marca.mjs";
import {useEffect,useMemo,useState,useSyncExternalStore} from "react";
import {criarHistorico,novoId} from "./historicoConta.mjs";
import {avisar,confirmar,PedirLogin} from "./ui12.jsx";

let loja=null,versao=0,agendado=0;
const ouvintes=new Set();
const mudou=()=>{versao++;ouvintes.forEach(f=>f())};
const ouvir=f=>{ouvintes.add(f);return()=>ouvintes.delete(f)};
const sincronizar=()=>loja?.sincronizar();
const visivel=()=>{if(document.visibilityState==="visible")sincronizar()};

export function abrirHistorico(uid,base){
  if(loja?.uid===uid)return;
  fecharHistorico();
  loja=criarHistorico({uid,armazenamento:localStorage,avisar:mudou,pedir:async(metodo,caminho,corpo)=>{
    const r=await fetch(base+"/v12/historico"+caminho,{method:metodo,credentials:"include",cache:"no-store",signal:AbortSignal.timeout(40000),
      headers:{"Content-Type":"application/json","X-Dalva-Conta":uid},body:corpo?JSON.stringify(corpo):undefined});
    if(!r.ok){
      if(r.status===401||r.status===409)window.dispatchEvent(new Event("vortexAuthV72"));
      throw Object.assign(Error("Histórico indisponível."),{status:r.status});
    }
    return r.json();
  }});
  const relogio=setInterval(visivel,45000);
  for(const e of ["focus","online","offline"])window.addEventListener(e,visivel);
  loja.parar=()=>{clearInterval(relogio);clearTimeout(agendado);for(const e of ["focus","online","offline"])window.removeEventListener(e,visivel)};
  mudou();sincronizar();
}
export function fecharHistorico(){
  if(!loja)return;
  loja.parar();loja.fechar();loja=null;mudou();
}
// Sair da conta: envia o que falta e apaga a cópia local. Se algo não subiu, a cópia fica para não se perder.
export async function sairDoHistorico(){
  if(!loja)return true;
  await Promise.race([loja.sincronizar(),new Promise(r=>setTimeout(r,6000))]);
  return loja?loja.esquecerLocal():true;
}
export function useHistorico(){useSyncExternalStore(ouvir,()=>versao);return loja}
function mandar(){clearTimeout(agendado);agendado=setTimeout(sincronizar,800)}

// Só grava se a conta aberta ainda é a de quem pediu.
export function gravar(uid,tipo,item){
  if(!loja||loja.uid!==uid)return false;
  if(!loja.gravar(tipo,item))avisar("O armazenamento deste navegador está cheio. O item segue para a sua conta.");
  mandar();return true;
}
export function excluir(tipo,id){loja?.excluir(tipo,id);mandar()}
export function guardarCriacao(uid,tipo,url,prompt,modelo,id=novoId()){
  if(typeof url!=="string"||!/^(https?:\/\/|data:(image|audio|video)\/)/i.test(url))return false;
  if(!uid||loja?.uid!==uid||loja.achar("criacao",id))return false;
  return gravar(uid,"criacao",{id,tipo,url,prompt:String(prompt||""),modelo:String(modelo||""),data:Date.now()});
}

// Gerações em andamento: "dalva-cena:conta:pedido" guarda a descrição até o arquivo ficar pronto.
const prefixo=uid=>"dalva-cena:"+uid+":";
export const lembrarCena=(uid,id,texto)=>{try{localStorage.setItem(prefixo(uid)+id,texto)}catch{}};
export const emCurso=r=>r&&["enviando","fila","processando","cancelando","incerto"].includes(r.estado);
function cenas(uid){try{return Object.keys(localStorage).filter(k=>k.startsWith(prefixo(uid))).map(k=>k.slice(prefixo(uid).length))}catch{return []}}
export function concluirGeracao(uid,r){
  if(emCurso(r))return false;
  let texto;
  try{texto=localStorage.getItem(prefixo(uid)+r.id)}catch{return false}
  if(texto===null)return false;
  if(r.estado==="pronto"&&r.url&&!guardarCriacao(uid,r.tipo,r.url,texto,r.modelo,"m-"+r.id)&&!loja?.achar("criacao","m-"+r.id))return false;
  localStorage.removeItem(prefixo(uid)+r.id);
  window.dispatchEvent(new Event("vortexSaldoV7"));
  return true;
}
// Acompanha o pedido mesmo com a pessoa em outra tela.
export function useGeracoes(uid,base,telaAtual){
  useEffect(()=>{
    if(!uid)return;
    let vivo=true,timer;
    const sumiu=new Map();
    async function ciclo(){
      let espera=20000;
      for(const id of cenas(uid)){
        try{
          const r=await fetch(base+"/v12/midia/"+encodeURIComponent(id),{credentials:"include",cache:"no-store",signal:AbortSignal.timeout(20000)});
          if(!vivo)return;
          if(r.status===404){
            // O pedido pode estar chegando ao servidor. Só esquece depois de três minutos.
            if(!sumiu.has(id))sumiu.set(id,Date.now());
            else if(Date.now()-sumiu.get(id)>180000)localStorage.removeItem(prefixo(uid)+id);
            continue;
          }
          if(!r.ok)continue;
          const d=await r.json();
          if(!vivo)return;
          if(emCurso(d)){if(d.estado!=="incerto")espera=5000;continue}
          if(!concluirGeracao(uid,d))continue;
          const video=d.tipo==="video",aba=video?"videos":"imagens";
          if(d.estado==="pronto")avisar(video?"Seu vídeo ficou pronto e está em Minhas criações.":"Sua imagem ficou pronta e está em Minhas criações.",{aba:"biblioteca",rotulo:"Ver"});
          else if(telaAtual()!==aba)avisar(d.estado==="cancelado"?"Geração cancelada. Créditos devolvidos.":"A geração falhou. Os créditos foram devolvidos.",{aba,rotulo:"Abrir"});
        }catch{if(!vivo)return}
      }
      if(vivo)timer=setTimeout(ciclo,espera);
    }
    const ja=()=>{clearTimeout(timer);timer=setTimeout(ciclo,4000)};
    window.addEventListener("dalvaGeracao",ja);
    timer=setTimeout(ciclo,1500);
    return()=>{vivo=false;clearTimeout(timer);window.removeEventListener("dalvaGeracao",ja)};
  },[uid,base]);
}

const ESTADOS={
  local:["Preparando a sincronização…",""],
  sincronizando:["Sincronizando com a sua conta…",""],
  ok:["Sincronizado com a sua conta. Você encontra tudo aqui em qualquer aparelho.","ok"],
  pendente:["Sem conexão com a sua conta agora. O que você fizer fica guardado neste navegador e sobe sozinho depois.","atencao"],
  cheia:["O espaço da sua conta acabou. Itens novos ficam só neste navegador até você excluir algum.","atencao"],
  sessao:["Sua sessão precisa ser confirmada. Entre de novo para sincronizar.","atencao"],
};
export function Sincronia12(){
  const h=useHistorico();
  if(!h)return null;
  const [texto,tom]=ESTADOS[h.estado()]||ESTADOS.local;
  return <p className="d12-sincronia" data-tom={tom} role="status"><i aria-hidden="true"/><span>{texto} {h.estado()==="pendente"&&<button type="button" className="d12-link" onClick={sincronizar}>Tentar agora</button>}</span></p>;
}
const quando=t=>{
  const d=(Date.now()-t)/1000;
  if(!t)return "";
  if(d<60)return "agora";
  if(d<3600)return "há "+Math.floor(d/60)+" min";
  const dia=x=>new Date(x).toLocaleDateString("pt-BR");
  if(dia(t)===dia(Date.now()))return "hoje, "+new Date(t).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});
  if(dia(t)===dia(Date.now()-86400000))return "ontem";
  return new Date(t).toLocaleDateString("pt-BR",{day:"2-digit",month:"short",year:"numeric"});
};
const simples=t=>String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function baixarTexto(nome,texto){
  const url=URL.createObjectURL(new Blob([texto],{type:"text/plain;charset=utf-8"})),a=document.createElement("a");
  a.href=url;a.download=nome;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
const conversaTexto=c=>"# "+(c.title||"Conversa")+"\n"+(c.messages||[]).filter(m=>!m.boasVindas109).map(m=>"\n"+(m.role==="user"?"Você":MARCA.produto)+":\n"+m.text+"\n").join("");

export function Historico12({onOpen,usuario}){
  const h=useHistorico(),[busca,setBusca]=useState(""),[apagando,setApagando]=useState(false);
  const todas=h?.lista("conversa")||[],termo=simples(busca.trim());
  const itens=useMemo(()=>!termo?todas:todas.filter(c=>simples(c.title).includes(termo)||(c.messages||[]).some(m=>simples(m.text).includes(termo))),[todas,termo]);
  async function apagar(c){
    if(await confirmar({titulo:"Excluir esta conversa?",texto:"“"+(c.title||"Conversa")+"” sai da sua conta e de todos os seus aparelhos. Não dá para desfazer.",sim:"Excluir",perigo:true}))excluir("conversa",c.id);
  }
  async function apagarTudo(){
    if(!await confirmar({titulo:"Apagar todas as conversas e criações?",texto:"Tudo o que está no histórico e em Minhas criações sai da sua conta, em todos os aparelhos. Saldo, plano e configurações não mudam. Não dá para desfazer.",sim:"Apagar tudo",perigo:true}))return;
    setApagando(true);
    try{await h.apagarTudo();avisar("Conversas e criações apagadas da sua conta.")}
    catch{avisar("Não foi possível apagar agora. Nada foi removido.")}
    finally{setApagando(false)}
  }
  return <section className="d12-pagina d12-estreita">
    <header className="d12-topo"><div><h1>Histórico de conversas</h1><p>Continue de onde parou.</p></div><button type="button" className="d12-btn d12-principal" onClick={()=>onOpen(null)}>Nova conversa</button></header>
    {!usuario||!h?<PedirLogin texto="Entre na sua conta para guardar e encontrar suas conversas."/>:<>
      <Sincronia12/>
      {todas.length>0&&<input className="d12-campo" type="search" aria-label="Buscar nas conversas" placeholder="Buscar no título ou no texto" value={busca} onChange={e=>setBusca(e.target.value)}/>}
      {!todas.length&&<div className="d12-vazio"><h2>Nenhuma conversa ainda</h2><p>Assim que você conversar com a {MARCA.produto}, a conversa aparece aqui.</p></div>}
      {todas.length>0&&!itens.length&&<p role="status">Nenhuma conversa encontrada para “{busca}”.</p>}
      <ul className="d12-lista">{itens.map(c=><li key={c.id}>
        <button type="button" className="d12-abrir" onClick={()=>onOpen(c.id)}><b>{c.title||"Conversa"}</b><small>{quando(c.updatedAt)} · {num((c.messages||[]).filter(m=>m.role==="user").length,"pergunta")}{h.soAqui("conversa",c.id)&&["pendente","cheia"].includes(h.estado())?" · só neste navegador":""}</small></button>
        <button type="button" className="d12-btn" aria-label={"Excluir a conversa "+(c.title||"")} onClick={()=>apagar(c)}>Excluir</button>
      </li>)}</ul>
      {(todas.length>0||h.lista("criacao").length>0)&&<footer className="d12-acoes"><button type="button" className="d12-btn" disabled={!todas.length} onClick={()=>baixarTexto(`${MARCA.arquivo}-conversas.txt`,todas.map(conversaTexto).join("\n---\n\n"))}>Baixar minhas conversas</button><button type="button" className="d12-btn d12-perigo" disabled={apagando} onClick={apagarTudo}>{apagando?"Apagando…":"Apagar conversas e criações"}</button></footer>}
    </>}
  </section>;
}
function num(n,palavra){return n+" "+palavra+(n===1?"":"s")}

const TIPOS=[["imagem","Imagens","imagens","Criar imagem"],["video","Vídeos","videos","Criar vídeo"],["musica","Músicas","musica","Criar música"],["audio","Áudios","voz","Abrir Voz IA"]];
const MODELOS={flux:"FLUX Schnell",wan:"Wan 2.2 Turbo",veo:"Veo 3 Fast"};
export const nomeModelo=m=>MODELOS[m]||String(m||"").replaceAll("_"," ");
export function Miniatura12({tipo,url}){
  const [falhou,setFalhou]=useState(false);
  if(!url||falhou)return <span className="d12-semfoto">{falhou?"Arquivo expirado ou indisponível":"Sem prévia"}</span>;
  return tipo==="video"?<video src={url+(url.startsWith("data:")?"":"#t=0.1")} preload="metadata" muted playsInline tabIndex={-1} aria-hidden="true" onError={()=>setFalhou(true)}/>:<img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>setFalhou(true)}/>;
}
function Midia({item}){
  const [falhou,setFalhou]=useState(false),erro=()=>setFalhou(true);
  if(falhou)return <div className="d12-semfoto" role="status">O link deste arquivo expirou ou está indisponível.</div>;
  if(item.tipo==="imagem")return <a href={item.url} target="_blank" rel="noreferrer"><img src={item.url} alt={item.prompt||"Imagem gerada"} loading="lazy" referrerPolicy="no-referrer" onError={erro}/></a>;
  if(item.tipo==="video")return <video src={item.url+(item.url.startsWith("data:")?"":"#t=0.1")} controls playsInline preload="metadata" onError={erro}/>;
  return <audio src={item.url} controls preload="metadata" onError={erro}/>;
}
export async function baixarArquivo(url,nome){
  try{
    const r=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer"});
    if(!r.ok)throw Error();
    const b=URL.createObjectURL(await r.blob()),a=document.createElement("a");
    a.href=b;a.download=nome;a.click();setTimeout(()=>URL.revokeObjectURL(b),20000);
  }catch{avisar("Não foi possível baixar direto. Abra o arquivo e use Salvar como.")}
}
const EXT={imagem:".jpg",video:".mp4",audio:".mp3",musica:".mp3"};
export function Biblioteca12({usuario,criar}){
  const h=useHistorico(),todas=h?.lista("criacao")||[];
  const [tipo,setTipo]=useState(()=>todas[0]?.tipo||"imagem");
  const lista=todas.filter(x=>x.tipo===tipo),atual=TIPOS.find(t=>t[0]===tipo)||TIPOS[0];
  async function apagar(x){
    if(await confirmar({titulo:"Excluir esta criação?",texto:"Ela sai de Minhas criações em todos os seus aparelhos. Os créditos usados não voltam.",sim:"Excluir",perigo:true}))excluir("criacao",x.id);
  }
  return <section className="d12-pagina">
    <header className="d12-topo"><div><h1>Minhas criações</h1><p>O que você gera na {MARCA.produto} aparece aqui sozinho, assim que fica pronto.</p></div></header>
    {!usuario||!h?<PedirLogin texto="Entre na sua conta para ver suas criações."/>:<>
      <Sincronia12/>
      <div className="d12-abas" role="group" aria-label="Tipos de criação">{TIPOS.filter(([t])=>t!=="audio"||todas.some(x=>x.tipo==="audio")).map(([id,nome])=><button type="button" key={id} aria-pressed={tipo===id} onClick={()=>setTipo(id)}>{nome} <small>{todas.filter(x=>x.tipo===id).length}</small></button>)}</div>
      {!lista.length?<div className="d12-vazio"><h2>Nada em {atual[1].toLowerCase()} ainda</h2><p>Sua próxima geração aparece aqui automaticamente.</p><button type="button" className="d12-btn d12-principal" onClick={()=>criar(atual[2])}>{atual[3]}</button></div>:
      <div className="d12-galeria">{lista.map(x=><article key={x.id}>
        <div className="d12-midia"><Midia item={x}/></div>
        <p title={x.prompt}>{x.prompt||"Sem descrição"}</p><small>{[nomeModelo(x.modelo),quando(x.data)].filter(Boolean).join(" · ")}</small>
        <div className="d12-acoes"><button type="button" className="d12-btn" onClick={()=>baixarArquivo(x.url,MARCA.arquivo+"-"+x.tipo+"-"+x.id.slice(-6)+(x.url.startsWith("data:audio/wav")?".wav":EXT[x.tipo]||""))}>Baixar</button><button type="button" className="d12-btn" aria-label="Excluir criação" onClick={()=>apagar(x)}>Excluir</button></div>
      </article>)}</div>}
      {lista.some(x=>/^https?:/.test(x.url))&&<p className="d12-nota">Os arquivos ficam no serviço que os gerou, e o link pode expirar. Baixe o que for importante.</p>}
    </>}
  </section>;
}
