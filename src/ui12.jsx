// Avisos e confirmações da ROUDEN AI, no lugar das janelas do navegador.
import {useEffect,useRef,useState} from "react";

export function avisar(texto,destino){
  window.dispatchEvent(new CustomEvent("dalvaAviso",{detail:{texto,...destino}}));
}
let abrir=null;
export function confirmar(pedido){
  return new Promise(ok=>abrir?abrir({...pedido,ok}):ok(false));
}
export function Dialogos12(){
  const [d,setD]=useState(null),ref=useRef(null),fechado=useRef(null);
  useEffect(()=>{
    abrir=p=>{fechado.current?.(false);fechado.current=p.ok;setD(p)};
    return()=>{abrir=null;fechado.current?.(false)};
  },[]);
  useEffect(()=>{if(d&&!ref.current.open)ref.current.showModal()},[d]);
  const sair=v=>{fechado.current?.(v);fechado.current=null;ref.current.close();setD(null)};
  return <dialog ref={ref} className="d12-dialogo" aria-labelledby="d12-dialogo-titulo" onCancel={e=>{e.preventDefault();sair(false)}} onClick={e=>{if(e.target===ref.current)sair(false)}}>
    {d&&<div><h2 id="d12-dialogo-titulo">{d.titulo}</h2>{d.texto&&<p>{d.texto}</p>}
      <div className="d12-acoes"><button type="button" className="d12-btn" autoFocus onClick={()=>sair(false)}>{d.nao||"Cancelar"}</button><button type="button" className={"d12-btn "+(d.perigo?"d12-perigo":"d12-principal")} onClick={()=>sair(true)}>{d.sim||"Confirmar"}</button></div></div>}
  </dialog>;
}
export function PedirLogin({texto}){
  return <div className="d12-vazio"><p>{texto}</p><button type="button" className="d12-btn d12-principal" onClick={()=>window.__vortexPedirLogin?.(texto)}>Entrar com Google</button></div>;
}
export const irPara=aba=>window.dispatchEvent(new CustomEvent("navegarDALVA",{detail:aba}));
export const reais=c=>(c/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
export const num=n=>Number(n).toLocaleString("pt-BR");
