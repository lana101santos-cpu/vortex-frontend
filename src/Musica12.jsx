import {MARCA} from "./marca.mjs";
import {useEffect,useState} from "react";
import {Marca110} from "./Vortex110.jsx";
import {baixarArquivo,guardarCriacao} from "./conta12.jsx";
import {avisar,irPara,num,PedirLogin} from "./ui12.jsx";
import "./midia12.css";

const ESTILOS=[["cinematic","Cinematográfico","Trailers e aberturas"],["lofi_chill","Lo-fi","Calmo, para estudo e rotina"],["ambient","Ambiente","Atmosfera e relaxamento"],["hype_trap","Trap","Energia para jogos e esportes"],["dark_electronic","Eletrônica sombria","Tensão e suspense"],["horror","Terror","Histórias assustadoras"]];
const CUSTO=3;
// A geração continua se a pessoa trocar de tela; por isso o trabalho mora fora do componente.
let trabalho={estado:"livre"},rascunho={uid:"",texto:"",estilo:"cinematic",duracao:15};
const mudou=t=>{trabalho=t;window.dispatchEvent(new Event("dalvaMusica"))};
async function gerar(uid,base,headers,{texto,estilo,duracao}){
  const nome=ESTILOS.find(e=>e[0]===estilo);
  mudou({estado:"gerando",uid});
  try{
    const r=await fetch(base+"/gerar-musica",{method:"POST",credentials:"include",headers:headers(),body:JSON.stringify({prompt:texto.trim()||nome[2],duracao,estilo})});
    const d=await r.json().catch(()=>null);
    if(!r.ok||!d?.audio_url)throw Object.assign(Error(typeof d?.detail==="string"&&d.detail.length<160?d.detail:"A música não pôde ser gerada agora."),{status:r.status});
    const guardou=guardarCriacao(uid,"musica",d.audio_url,texto.trim()||nome[1]+": "+nome[2].toLowerCase(),nome[1]);
    mudou({estado:"pronto",uid,url:d.audio_url});
    avisar(guardou?"Sua música ficou pronta e está em Minhas criações.":"Sua música ficou pronta. Baixe o arquivo para guardar.",{aba:guardou?"biblioteca":"musica",rotulo:"Ver"});
  }catch(e){mudou({estado:"erro",uid,texto:e.status?e.message:"A conexão caiu antes da confirmação. Confira seu saldo antes de gerar de novo."})}
  finally{window.dispatchEvent(new Event("vortexSaldoV7"))}
}
export default function Musica12({uid,base,headers,saldo}){
  const [t,setT]=useState(trabalho),[r,setR]=useState(()=>rascunho.uid===uid?rascunho:{uid,texto:"",estilo:"cinematic",duracao:15});
  useEffect(()=>{const f=()=>setT(trabalho);f();window.addEventListener("dalvaMusica",f);return()=>window.removeEventListener("dalvaMusica",f)},[]);
  useEffect(()=>{rascunho=r},[r]);
  const meu=t.uid===uid?t:{estado:"livre"},gerando=t.estado==="gerando",mudar=x=>setR(v=>({...v,...x}));
  const semSaldo=saldo!=null&&saldo<CUSTO;
  return <section className="vx12-media">
    <header><div><small>{MARCA.studio.toUpperCase()}</small><h1>Música IA</h1></div></header>
    <p>Trilhas instrumentais curtas, de até 22 segundos, para vídeos, aberturas e apresentações.</p>
    {!uid?<PedirLogin texto="Entre na sua conta para gerar músicas."/>:<div className="vx12-grid">
      <div className="vx12-card">
        <label>Descreva a música (opcional)<textarea maxLength={300} value={r.texto} disabled={gerando} onChange={e=>mudar({texto:e.target.value})} placeholder="Ex.: suspense com violinos graves e batida lenta"/></label>
        <small>{r.texto.length} / 300</small>
        <fieldset className="d12-estilos" disabled={gerando}><legend>Estilo</legend>{ESTILOS.map(([id,nome,uso])=><button type="button" key={id} aria-pressed={r.estilo===id} onClick={()=>mudar({estilo:id})}><b>{nome}</b><small>{uso}</small></button>)}</fieldset>
        <fieldset className="d12-abas" disabled={gerando}><legend>Duração</legend>{[5,10,15,22].map(s=><button type="button" key={s} aria-pressed={r.duracao===s} onClick={()=>mudar({duracao:s})}>{s} s</button>)}</fieldset>
        <div className="vx12-price"><span>Seu saldo: {saldo==null?"consultando…":num(saldo)+" créditos"}</span><b>{CUSTO} créditos</b></div>
        {semSaldo?<div className="d12-falta" role="status"><p>Faltam {num(CUSTO-saldo)} créditos para gerar uma música.</p><button type="button" onClick={()=>irPara("creditos")}>Ver planos e créditos</button></div>:
        <button type="button" className="vx12-go" disabled={gerando} onClick={()=>gerar(uid,base,headers,r)}>{gerando?"Gerando…":"Gerar por "+CUSTO+" créditos"}</button>}
        <small>A descrição é enviada à ElevenLabs. Se a geração falhar, os créditos voltam.</small>
      </div>
      <div className="vx12-card vx12-view">
        {meu.estado==="gerando"?<div role="status"><Marca110 size={62}/><strong>Compondo sua música…</strong><progress aria-label="Geração em andamento"/><small>Você pode usar outras telas. Avisamos quando terminar.</small></div>:
        meu.estado==="pronto"?<><h2>Música pronta</h2><audio src={meu.url} controls/><div className="vx12-actions"><button type="button" onClick={()=>baixarArquivo(meu.url,MARCA.arquivo+"-musica"+(meu.url.startsWith("data:audio/wav")?".wav":".mp3"))}>Baixar</button><button type="button" onClick={()=>irPara("biblioteca")}>Ver em Minhas criações</button></div></>:
        <><Marca110 size={62}/><h2>{meu.estado==="erro"?"Não deu certo desta vez":"Sua música aparece aqui"}</h2><p role={meu.estado==="erro"?"alert":undefined}>{meu.estado==="erro"?meu.texto:"Escolha o estilo, a duração e confira o valor antes de gerar."}</p></>}
      </div>
    </div>}
  </section>;
}
