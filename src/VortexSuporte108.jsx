import {MARCA} from "./marca.mjs";
import {useCallback,useEffect,useRef,useState} from "react";
import {irPara,PedirLogin} from "./ui12.jsx";
import "./vortex-suporte108.css";

const EMAIL="vortexiaia88@gmail.com";
const CATEGORIAS=[
  ["","Escolha um motivo"],["problema","Problema técnico"],["chat","Chat e respostas"],["conta","Conta e acesso"],
  ["midia","Imagens, áudio e vídeo"],["app","Aplicativo e interface"],["saldo","Saldo e limites"],
  ["sugestao","Sugestão"],["reclamacao","Reclamação"],["exclusao","Exclusão da conta e dos dados"],["outro","Outro assunto"]
];
const AJUDA=[
  ["Minhas mensagens acabaram. E agora?","As mensagens do chat renovam todo dia à meia-noite de Brasília. O horário aparece embaixo do campo de mensagem. Planos maiores têm limites maiores."],
  ["A geração falhou. Perdi meus créditos?","Não. Se a geração falhar, os créditos reservados voltam ao saldo. Confira em Créditos, na lista de movimentações."],
  ["Onde estão minhas conversas e imagens?","Em Histórico de conversas e Minhas criações, no menu. Elas ficam na sua conta e aparecem em qualquer aparelho em que você entrar."],
  ["Quais arquivos posso enviar no chat?","Imagens (JPG, PNG, WebP), PDF, Word (.docx), Excel (.xlsx), texto, áudio e vídeo de até 12 MB. Arquivos com senha não são aceitos."],
  ["Não consigo entrar",`Confira a conexão e se o navegador aceita cookies. A senha é a da sua conta Google; a ${MARCA.produto} nunca pede essa senha.`],
  ["Como instalo no celular?","Use a opção Baixar aplicativo no menu. No iPhone, toque em Compartilhar e em Adicionar à Tela de Início."]
];
const ESTADOS={aguardando:"Aguardando resposta",respondido:"Respondido",encerrado:"Encerrado"};
const data=t=>{const d=new Date(typeof t==="number"?t*1000:t);return isNaN(d)?"":d.toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"})};
const RASCUNHO="dalva-chamado";
function novoId(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,"0")).join("");
}
function temSegredo(t){
  const padrao=/(?:\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{25,}|hf_[A-Za-z0-9]{18,}|Bearer\s+[A-Za-z0-9._-]{16,})\b|\b(?:api[_ -]?key|senha|password|token|chave secreta)\s*[:=]\s*\S{5,})/i;
  if(padrao.test(t))return true;
  return Array.from(t.matchAll(/(?<!\d)(?:\d[ -]?){13,19}(?!\d)/g)).some(m=>{
    const d=m[0].replace(/\D/g,"").split("").reverse().map(Number);
    return d.length>=13&&d.reduce((a,n,i)=>a+(i%2?(n*2>9?n*2-9:n*2):n),0)%10===0;
  });
}
export default function DALVASuporte108({backend,usuario,headers}){
  const [cat,setCat]=useState(""),[texto,setTexto]=useState(()=>{try{return sessionStorage.getItem(RASCUNHO)||""}catch{return ""}}),[consent,setConsent]=useState(false);
  const [lista,setLista]=useState(null),[emailAtivo,setEmailAtivo]=useState(false),[falha,setFalha]=useState(false);
  const [aviso,setAviso]=useState(null),[busy,setBusy]=useState(false);
  // O mesmo código vale até o servidor confirmar: repetir o envio não abre dois chamados.
  const id=useRef(novoId()),trava=useRef(false),uid=usuario?.id;
  const carregar=useCallback(async()=>{
    if(!uid)return;
    try{
      const r=await fetch(backend+"/v12/chamados",{headers:headers(),credentials:"include",cache:"no-store",signal:AbortSignal.timeout(20000)});
      if(!r.ok)throw Error();
      const d=await r.json();setLista(d.chamados);setEmailAtivo(d.email_ativo===true);setFalha(false);
    }catch{setFalha(true)}
  },[backend,uid]);
  useEffect(()=>{setLista(null);carregar();const t=setInterval(()=>{if(document.visibilityState==="visible")carregar()},20000);return()=>clearInterval(t)},[carregar]);
  useEffect(()=>{try{texto?sessionStorage.setItem(RASCUNHO,texto):sessionStorage.removeItem(RASCUNHO)}catch{}},[texto]);
  const n=texto.trim().length,segredo=temSegredo(texto);
  const falta=!cat?"Escolha o motivo do contato.":n<10?"Descreva o que aconteceu com pelo menos 10 caracteres.":segredo?"Remova a senha, chave ou número de cartão do texto.":!consent?"Marque a autorização para continuar.":"";
  async function enviar(e){
    e.preventDefault();
    if(trava.current||falta)return;
    trava.current=true;setBusy(true);setAviso(null);
    try{
      const r=await fetch(backend+"/v12/chamados",{method:"POST",headers:headers(),credentials:"include",signal:AbortSignal.timeout(40000),body:JSON.stringify({categoria:cat,descricao:texto.trim(),id:id.current,consentimento:true})});
      const d=await r.json().catch(()=>null);
      if(!r.ok){
        setAviso({erro:true,texto:r.status===401?"Entre de novo para enviar.":typeof d?.detail==="string"?d.detail:"Não foi possível enviar agora. Seu texto continua aqui."});
        if(r.status===409)id.current=novoId();
        return;
      }
      id.current=novoId();setTexto("");setCat("");setConsent(false);
      setAviso({texto:"Chamado "+d.chamado.protocolo+" registrado na sua conta."+(d.email==="enviado"?" A equipe também foi avisada por e-mail.":"")+" Acompanhe a resposta em Meus chamados."});
      setLista(l=>[d.chamado,...(l||[]).filter(x=>x.protocolo!==d.chamado.protocolo)]);
    }catch{setAviso({erro:true,texto:"A conexão caiu antes da confirmação. Toque em Enviar de novo: o mesmo chamado não será aberto duas vezes."})}
    finally{trava.current=false;setBusy(false)}
  }
  return <section className="vx108-support" aria-labelledby="vx108-heading">
    <header className="vx108-hero"><div><h1 id="vx108-heading">Central de suporte</h1><p>Abra um chamado e acompanhe a resposta por aqui.</p></div></header>
    <div className="vx108-layout">
      <div className="vx108-aside">
      {!usuario?<div className="vx108-panel"><h2>Novo chamado</h2><PedirLogin texto="Entre na sua conta para abrir e acompanhar chamados."/></div>:
      <form onSubmit={enviar} className="vx108-panel">
        <h2>Novo chamado</h2>
        <label htmlFor="vx108-cat">Motivo do contato</label>
        <select id="vx108-cat" value={cat} disabled={busy} onChange={e=>setCat(e.target.value)}>{CATEGORIAS.map(([v,t])=><option key={v} value={v} disabled={!v}>{t}</option>)}</select>
        {cat==="exclusao"&&<p>A exclusão da conta é feita pela equipe depois de confirmar que o pedido é seu. Para apagar só as conversas e criações, use o <button type="button" className="d12-link" onClick={()=>irPara("historico_chat")}>histórico</button>.</p>}
        <label htmlFor="vx108-txt">O que aconteceu?</label>
        <textarea id="vx108-txt" maxLength={1500} rows={7} value={texto} disabled={busy} onChange={e=>setTexto(e.target.value)} placeholder="Conte o que você tentou fazer, o que apareceu na tela e o que esperava."/>
        <div className="vx108-meta"><span>Não envie senhas, documentos ou dados de cartão.</span><span>{texto.length}/1500</span></div>
        {segredo&&<p className="vx108-error" role="alert">O texto parece conter senha, chave ou número de cartão. Remova antes de enviar.</p>}
        <label className="vx108-check"><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/><span>Autorizo a equipe da {MARCA.produto} a ler este relato e a me responder, aqui ou no e-mail da minha conta.</span></label>
        <button className="vx108-primary" type="submit" disabled={!!falta||busy} aria-describedby={falta?"vx108-falta":undefined}>{busy?"Enviando…":"Enviar chamado"}</button>
        {falta&&(cat||texto)&&<p id="vx108-falta">{falta}</p>}
        {aviso&&<div role={aviso.erro?"alert":"status"} className={"vx108-notice "+(aviso.erro?"":"vx108-ok")}>{aviso.texto}</div>}
      </form>}
      {usuario&&<section className="vx108-panel" aria-labelledby="vx108-meus"><h2 id="vx108-meus">Meus chamados</h2>
        {falha&&<p role="alert">Não foi possível consultar seus chamados agora. <button type="button" className="d12-link" onClick={carregar}>Tentar de novo</button></p>}
        {!lista?!falha&&<p role="status">Consultando…</p>:!lista.length?<p>Você ainda não abriu nenhum chamado.</p>:lista.map(c=><details key={c.protocolo} className="vx108-chamado"><summary><span><b>{c.categoria}</b><small>{c.protocolo} · {data(c.criado_em)}</small></span><span className="vx108-pill" data-estado={c.estado}>{ESTADOS[c.estado]||c.estado}</span></summary>
          <p className="vx108-relato">{c.descricao}</p>{c.resposta&&<div className="vx108-notice vx108-ok"><b>Resposta da equipe</b><small> {data(c.respondido_em)}</small><p className="vx108-relato">{c.resposta}</p></div>}</details>)}
      </section>}
      </div>
      <aside className="vx108-aside">
        <article className="vx108-panel"><h2>Perguntas frequentes</h2>{AJUDA.map(([t,d])=><details key={t}><summary>{t}</summary><p>{d}</p></details>)}</article>
        <article className="vx108-panel"><h2>Prefere e-mail?</h2><a className="vx108-email" href={"mailto:"+EMAIL+"?subject="+encodeURIComponent(`[${MARCA.produto}] Atendimento`)}>{EMAIL}</a><p>{usuario&&lista&&!emailAtivo?"O aviso automático por e-mail ainda não está ligado. Os chamados ficam guardados na sua conta.":"Ainda não há prazo de resposta definido."}</p></article>
        <article className="vx108-panel"><h2>Seus direitos</h2><p><button type="button" className="d12-link" onClick={()=>irPara("termos")}>Termos de uso</button> e <button type="button" className="d12-link" onClick={()=>irPara("privacidade")}>política de privacidade</button>.</p></article>
      </aside>
    </div>
  </section>;
}
