import React,{useState,useRef,useEffect} from "react";
import "./vortex-suporte108.css";

const EMAIL="vortexiaia88@gmail.com";
const CATEGORIAS=[
  ["reclamacao","Reclamação"],["problema","Problema técnico"],["chat","Chat e respostas"],["conta","Conta e acesso"],
  ["midia","Imagens, áudio e vídeo"],["app","Aplicativo e interface"],["saldo","Saldo e limites"],
  ["sugestao","Sugestão"],["outro","Outro assunto"]
];
const AJUDA=[
  ["Conta e acesso","Confira sua conexão, tente entrar novamente e verifique se os cookies estão habilitados. Nunca envie sua senha."],
  ["Chat e respostas","Se a resposta estiver incorreta, descreva o problema e o resultado esperado. Não inclua dados pessoais nem a conversa inteira."],
  ["Imagens, áudio e vídeo","Confira o formato e o tamanho do arquivo. Se ocorrer erro, informe somente a mensagem de erro, sem anexar mídia pessoal."],
  ["Saldo e limites","Confira o histórico da conta. Se houver divergência, descreva a situação sem informar dados financeiros, senhas ou chaves."],
  ["Instalação","No celular, use o menu do navegador para adicionar o Vortex à tela inicial, quando disponível."],
  ["Sugestões","Conte qual recurso gostaria de encontrar no Vortex e como ele ajudaria."]
];
function novoId(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,"0")).join("");
}
function protocolo(id){return "VX-"+id.slice(0,12).toUpperCase();}
function temSegredo(t){
  const padrao=/(?:\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{25,}|hf_[A-Za-z0-9]{18,}|Bearer\s+[A-Za-z0-9._-]{16,})\b|\b(?:api[_ -]?key|senha|password|token|chave secreta)\s*[:=]\s*\S{5,})/i;
  if(padrao.test(t))return true;
  return Array.from(t.matchAll(/(?<!\d)(?:\d[ -]?){13,19}(?!\d)/g)).some(m=>{
    const d=m[0].replace(/\D/g,"").split("").reverse().map(Number);
    return d.length>=13&&d.reduce((a,n,i)=>a+(i%2?(n*2>9?n*2-9:n*2):n),0)%10===0;
  });
}
export default function VortexSuporte108({backend,usuario,headers}){
  const [cat,setCat]=useState("reclamacao"),[texto,setTexto]=useState(""),[consent,setConsent]=useState(false);
  const [direto,setDireto]=useState(false),[estado,setEstado]=useState(""),[notice,setNotice]=useState("");
  const [id,setId]=useState(novoId),[busy,setBusy]=useState(false);
  const lock=useRef(false),mounted=useRef(true),sendController=useRef(null);
  const titulo=CATEGORIAS.find(x=>x[0]===cat)?.[1]||"Outro assunto";
  const assunto="[Vortex] "+protocolo(id)+" | "+titulo;
  const corpo="Protocolo: "+protocolo(id)+"\nCategoria: "+titulo+"\n\nDescrição:\n"+texto.trim();
  useEffect(()=>{
    mounted.current=true;
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
    setDireto(false);
    fetch(backend+"/v108/suporte/status",{headers:headers(),credentials:"include",cache:"no-store",signal:controller.signal})
      .then(r=>r.ok?r.json():null).then(d=>{if(mounted.current&&d?.envio_direto===true)setDireto(true);}).catch(()=>{}).finally(()=>clearTimeout(timer));
    return()=>{mounted.current=false;controller.abort();clearTimeout(timer);sendController.current?.abort();};
  },[backend,usuario?.id]);
  const valido=texto.trim().length>=10&&texto.trim().length<=1500&&consent&&!temSegredo(texto);
  const terminal=estado==="aceito"||estado==="incerto";
  function reset(){setTexto("");setConsent(false);setId(novoId());setEstado("");setNotice("");}
  function alterar(fn){if(!terminal&&!busy){fn();setEstado("");setNotice("");}}
  async function copiar(){
    if(!valido){setNotice("Confira a descrição e confirme o envio.");return false;}
    try{await navigator.clipboard.writeText(assunto+"\n\n"+corpo);setNotice("Relato copiado. Nenhum envio foi realizado.");return true;}
    catch{setNotice("Não foi possível copiar. Selecione o texto da descrição manualmente.");return false;}
  }
  async function enviar(e){
    e.preventDefault();
    if(lock.current||terminal||!valido)return;
    if(!direto||!usuario){setNotice("Envio indisponível. Entre na conta e tente novamente mais tarde.");return;}
    lock.current=true;setBusy(true);setNotice("");setEstado("");
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
    sendController.current=controller;
    try{
      const r=await fetch(backend+"/v108/suporte",{method:"POST",headers:headers(),credentials:"include",signal:controller.signal,
        body:JSON.stringify({categoria:cat,descricao:texto.trim(),id,consentimento:true})});
      const d=await r.json().catch(()=>null);
      if(!mounted.current)return;
      if(r.ok&&d?.estado==="aceito"&&d.protocolo===protocolo(id)){
        setEstado("aceito");setNotice("O servidor de e-mail aceitou seu relato. A entrega à caixa de entrada ainda não está confirmada. Aguarde resposta no e-mail da sua conta.");
      }else if(r.status===401){setNotice("Faça login novamente para enviar.");setDireto(false);}
      else if(r.status===429){setNotice("Limite temporário de contatos. Aguarde para enviar outro.");}
      else if(r.status===503&&d?.detail==="Envio direto ainda não configurado."){setNotice("O atendimento ainda não está conectado ao servidor de e-mail.");setDireto(false);}
      else if([400,403,409,413,415].includes(r.status)){setNotice("Não foi possível validar o relato. Confira os campos e não inclua dados sensíveis.");}
      else{setEstado("incerto");setNotice("A entrega ainda não foi confirmada. Para evitar duplicidade, não reenviamos automaticamente.");}
    }catch{if(mounted.current){setEstado("incerto");setNotice("A conexão foi interrompida; o relato pode ter sido aceito. Não houve reenvio automático.");}}
    finally{clearTimeout(timer);lock.current=false;if(mounted.current)setBusy(false);sendController.current=null;}
  }
  return <section className="vx108-support" aria-labelledby="vx108-heading">
    <header className="vx108-hero"><span className="vx108-icon" aria-hidden="true">✦</span><div><h2 id="vx108-heading">Central de suporte</h2><p>Relate problemas, envie sugestões e fale com a equipe Vortex.</p></div></header>
    <div className="vx108-layout">
      <form onSubmit={enviar} className="vx108-panel">
        <div className="vx108-formhead"><div><h3>Novo atendimento</h3><p>Protocolo: <strong>{protocolo(id)}</strong></p></div><span className="vx108-pill">{direto&&usuario?"Envio direto":!usuario?"Entre na conta":"Envio indisponível"}</span></div>
        <label htmlFor="vx108-cat">Motivo do contato</label>
        <select id="vx108-cat" value={cat} disabled={busy||terminal} onChange={e=>alterar(()=>setCat(e.target.value))}>{CATEGORIAS.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>
        <label htmlFor="vx108-txt">O que aconteceu?</label>
        <textarea id="vx108-txt" required minLength={10} maxLength={1500} rows={7} value={texto} disabled={busy||terminal} onChange={e=>alterar(()=>setTexto(e.target.value))} placeholder="Descreva o problema, como aconteceu e o que você esperava que funcionasse."/>
        <div className="vx108-meta"><span>Não envie senhas, chaves de API, documentos ou dados de cartão.</span><span>{texto.length}/1500</span></div>
        {temSegredo(texto)&&<p className="vx108-error" role="alert">Remova possíveis segredos ou dados de cartão.</p>}
        <label className="vx108-check"><input type="checkbox" checked={consent} disabled={busy||terminal} onChange={e=>alterar(()=>setConsent(e.target.checked))}/><span>Concordo em encaminhar minha descrição ao suporte. No envio direto, o e-mail da minha conta será usado para responder.</span></label>
        {!terminal&&<button className="vx108-primary" type="submit" disabled={!valido||busy||!direto||!usuario}>{busy?"Enviando…":"Enviar ao suporte"}</button>}
        {!terminal&&!direto&&<p role="status">O envio direto está indisponível. Copie o relato e abra seu aplicativo de e-mail para enviar. Nenhum relato foi enviado automaticamente.</p>}
        {!usuario&&<p>Entre na conta para que a equipe consiga responder ao seu e-mail.</p>}
        <div className="vx108-actions">
          {estado!=="aceito"&&<button type="button" disabled={!valido||busy} onClick={copiar}>Copiar relato</button>}
          {terminal&&<button type="button" disabled={busy} onClick={reset}>Novo atendimento</button>}
        </div>
        {notice&&<div role="status" className={"vx108-notice "+(estado==="aceito"?"vx108-ok":"")}>{notice}</div>}
      </form>
      <aside className="vx108-aside">
        <article className="vx108-panel"><h3>Canal de atendimento</h3><p>Escreva para:</p><a className="vx108-email" href={"mailto:"+EMAIL}>{EMAIL}</a><p>As respostas são enviadas pela equipe por e-mail. Não há prazo de atendimento confirmado.</p></article>
        <article className="vx108-panel"><h3>Dúvidas frequentes</h3>{AJUDA.map(([t,d])=><details key={t}><summary>{t}</summary><p>{d}</p></details>)}</article>
      </aside>
    </div>
  </section>;
}
