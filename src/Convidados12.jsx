import React,{useEffect,useState} from "react";
import {confirmar} from "./ui12.jsx";

// Só aparece para a administração: o servidor confere a permissão em cada pedido.
export function Convidados12({base,headers}){
  const [d,setD]=useState(null),[email,setEmail]=useState(""),[aviso,setAviso]=useState(""),[ocupado,setOcupado]=useState(false);
  async function chamar(caminho,corpo){
    const r=await fetch(base+"/v12/convidados"+caminho,{method:corpo?"POST":"GET",credentials:"include",cache:"no-store",headers:{...headers(),...(corpo?{"Content-Type":"application/json"}:{})},body:corpo?JSON.stringify(corpo):undefined,signal:AbortSignal.timeout(15000)});
    const x=await r.json().catch(()=>({}));
    if(!r.ok)throw Error(typeof x.detail==="string"?x.detail:"Não foi possível concluir agora.");
    return x;
  }
  useEffect(()=>{let vivo=true;chamar("").then(x=>vivo&&setD(x)).catch(e=>vivo&&setAviso(e.message));return()=>{vivo=false}},[base]);
  async function agir(caminho,corpo,ok){
    if(ocupado)return;setOcupado(true);setAviso("");
    try{await chamar(caminho,corpo);setD(await chamar(""));setAviso(ok);return true}catch(e){setAviso(e.message)}finally{setOcupado(false)}
  }
  async function remover(c){
    if(await confirmar({titulo:"Remover da lista?",texto:c.email+" perde o acesso em até um minuto. Os dados e os créditos da conta são mantidos.",sim:"Remover",perigo:true}))agir("/remover",{email:c.email},"Convite removido.");
  }
  const cheia=d&&d.ocupadas>=d.vagas;
  return <section className="d12-convidados" aria-label="Lista de convidados">
    <strong>Administração · Convidados</strong>
    {d&&<p>{d.ocupadas} de {d.vagas} vagas ocupadas. {d.valendo?"Só entra quem está na lista.":"A lista não está valendo neste servidor: qualquer conta entra."}</p>}
    <form onSubmit={async e=>{e.preventDefault();if(await agir("",{email:email.trim()},"Convite incluído. Avise a pessoa para entrar com esta conta Google."))setEmail("")}}>
      <label htmlFor="convite12">E-mail da conta Google</label>
      <div><input id="convite12" type="email" required maxLength={254} autoComplete="off" value={email} onChange={e=>setEmail(e.target.value)} disabled={!d||cheia}/><button className="d12-btn d12-principal" disabled={!d||cheia||ocupado}>Convidar</button></div>
    </form>
    {cheia&&<p>Todas as vagas estão ocupadas. Remova alguém para convidar outra pessoa.</p>}
    <p role="status">{aviso}</p>
    {d&&(d.convidados.length?<ul>{d.convidados.map(c=><li key={c.email}><span>{c.email}<small>{c.entrou?"Já entrou":"Ainda não entrou"}</small></span><button type="button" className="d12-btn" disabled={ocupado} aria-label={"Remover "+c.email} onClick={()=>remover(c)}>Remover</button></li>)}</ul>:<p>Ninguém foi convidado ainda.</p>)}
  </section>;
}
