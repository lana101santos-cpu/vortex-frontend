import React, {useEffect,useRef,useState} from "react";
import eclipse from "./vortex-eclipse110.svg";
import "./vortex110.css";

export function Marca110({size=24}){
  return <img className="eclipse110" width={size} src={eclipse} alt="" aria-hidden="true"/>;
}
export function nome110(nome){
  const partes=String(nome||"").trim().replace(/\s+/g," ").split(" ");
  const simples=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const nomes=partes.slice(0,2);
  if(nomes.length>1 && (simples(nomes[0])===simples(nomes[1]) || partes.length>2 || /^(de|d[oa]s?|e)$/i.test(nomes[1])))nomes.pop();
  return nomes.join(" ");
}
const chave=id=>"vortex-vision110:"+String(id);
export function vision110(id){
  try{return !!id&&localStorage.getItem(chave(id))==="sim"}catch{return false}
}
export function Preferencia110({uid,auto}){
  const [on,set]=useState(()=>vision110(uid));
  const [aviso,alerta]=useState("");
  return <><label className="v7-check"><input type="checkbox" disabled={!uid||!auto} checked={auto&&on} onChange={e=>{
    try{localStorage.setItem(chave(uid),e.target.checked?"sim":"nao");set(e.target.checked);alerta("")}
    catch{alerta("Não foi possível salvar a permissão neste navegador.")}
  }}/> Buscar imagens semelhantes com o Google Cloud Vision</label>
  <p>Se faltar informação sobre um objeto público, esta opção permite enviar a foto ao Google Cloud Vision, além da análise do Gemini. Vale para esta conta neste navegador. Deixe desligada para pesquisar só por descrição. Evite anexar dados pessoais.</p>{aviso&&<small role="alert">{aviso}</small>}</>;
}
export function Modelos110({modo,mudar,modelos,anexo,ocupado,erro}){
  const painel=useRef(null),abrir=useRef(null);
  const atual=modelos.find(m=>m.id===modo);
  const titulo=anexo?"Anexo":modo==="auto"?"Vortex Auto":modo==="pensar"?"Pensar":atual?.curto||"Indisponível";
  const linha=(id,nome,descricao,tag,icone)=><button type="button" key={id} aria-pressed={modo===id} onClick={()=>{mudar(id);painel.current.close()}}>
    <i>{icone||<Marca110 size={23}/>}</i><span><b>{nome}</b><small>{descricao}</small></span>
    {tag&&<em>{tag}</em>}{modo===id&&<strong>✓</strong>}</button>;
  return <div className="v6-modelo vx-escolha">
    <button className="vx-gatilho v110-trigger" type="button" ref={abrir} disabled={anexo||ocupado} aria-label={"Escolher modelo, "+titulo} aria-haspopup="dialog" onClick={()=>{
      const d=painel.current,r=abrir.current.getBoundingClientRect();
      d.style.setProperty("--left",Math.max(12,Math.min(innerWidth-384,r.right-360))+"px");
      d.style.setProperty("--bot",Math.max(12,Math.min(innerHeight-r.top+12,innerHeight-662))+"px");
      d.showModal();d.querySelector('[aria-pressed="true"]')?.focus();
    }}><Marca110 size={20}/><span>{titulo}</span><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 6l5 5 5-5"/></svg></button>
    <dialog className="v110-dialog" aria-label="Modelos de conversa" ref={painel} onClose={()=>abrir.current?.focus()} onClick={e=>{if(e.target===painel.current)painel.current.close()}}>
      <div><header>Escolher modelo<button type="button" aria-label="Fechar modelos" onClick={()=>painel.current.close()}>×</button></header>
      {linha("auto","Vortex Auto","Seleciona a IA da conversa.")}
      {linha("pensar","Pensar","Confere os passos antes de responder.",null,"∴")}
      {["free","pago"].map(grupo=>{
        const a=modelos.filter(m=>m.tipo===grupo);
        return a.length?<section key={grupo}><h4>{grupo==="free"?"Grátis · cota diária":"Com créditos · por resposta"}</h4>
          {a.map(m=>linha(m.id,m.nome,m.empresa,m.tipo==="pago"?m.custo+" cr":null,m.empresa.slice(0,1)))}</section>:null})}
      {erro&&<p role="status">Catálogo temporariamente indisponível.</p>}
      {!erro&&!modelos.length&&<p>Sem outros modelos habilitados.</p>}
      <p>O modelo escolhido vale para o texto. O Gemini analisa os anexos.</p></div>
    </dialog>
  </div>;
}
const reais=c=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(c/100);
export function Recarga110({uid,base,headers,ativo,atualizar}){
  const [itens,lista]=useState([]),[id,escolhe]=useState(""),[modo,modoSet]=useState("");
  const [aviso,dizer]=useState("Consultando pacotes…"),[busy,rodar]=useState(false);
  const [ciclo,recarregar]=useState(0), trava=useRef(false), controller=useRef(null);
  const p=itens.find(x=>x.id===id);
  const pendente="pedido110:"+uid;
  useEffect(()=>{
    let vivo=true;
    const c=new AbortController(),timer=setTimeout(()=>c.abort(),14000);
    async function obter(){
      try{
        const r=await fetch(base+"/v110/catalogo",{headers:headers(),cache:"no-store",credentials:"include",signal:c.signal});
        const d=await r.json();
        if(!vivo)return;
        if(!r.ok||String(d.usuario_id)!==String(uid))throw Error();
        lista(d.pacotes||[]);modoSet(d.ambiente||"");
        dizer(d.ambiente?"":"Recarga indisponível no momento.");
        const ref=localStorage.getItem(pendente);
        if(!ref||!/^[a-f0-9]{32}$/.test(ref))return;
        const s=await fetch(base+"/v110/pedido/"+ref,{headers:headers(),cache:"no-store",credentials:"include",signal:c.signal});
        if(!vivo||!s.ok)return;
        const x=await s.json();if(!vivo)return;
        if(x.estado==="aprovado"){
          localStorage.removeItem(pendente);
          dizer(x.teste?"Teste aprovado. Nenhum crédito real foi adicionado.":"Recarga confirmada. Seu saldo foi atualizado.");
          atualizar();window.dispatchEvent(new Event("vortexSaldoV7"));
        }else if(["cancelado","estornado","revisao"].includes(x.estado)){
          localStorage.removeItem(pendente);dizer("Pedido em "+({cancelado:"cancelamento",estornado:"estorno",revisao:"revisão"}[x.estado])+". Consulte as movimentações.");
        }else dizer("Pedido aguardando confirmação. Confira o saldo antes de pagar de novo.");
      }catch{if(vivo)dizer("Não foi possível consultar as recargas agora.")}
      finally{clearTimeout(timer)}
    }
    obter();return()=>{vivo=false;c.abort();controller.current?.abort();clearTimeout(timer)}
  },[base,uid,ciclo]);
  async function pagar(){
    if(!p||!ativo||trava.current||!modo)return;
    trava.current=true;rodar(true);dizer("Abrindo o Mercado Pago…");
    const c=new AbortController();controller.current=c;const tm=setTimeout(()=>c.abort(),20000);
    try{
      const r=await fetch(base+"/v110/recarga",{method:"POST",credentials:"include",headers:headers(),body:JSON.stringify({pacote:p.id,centavos:p.centavos,creditos:p.creditos,ambiente:modo,conta:String(uid),pedido:crypto.randomUUID().replaceAll("-","")}),signal:c.signal});
      const d=await r.json();if(!r.ok||d.ambiente!==modo||!/^[a-f0-9]{32}$/.test(d.ref))throw Error();
      const u=new URL(d.checkout);
      if(u.protocol!=="https:"||u.username||u.password||u.port||!["www.mercadopago.com.br","sandbox.mercadopago.com.br","www.mercadopago.com","sandbox.mercadopago.com"].includes(u.hostname))throw Error();
      if(c.signal.aborted)return;
      localStorage.setItem(pendente,d.ref);location.assign(u.href);
    }catch{dizer("Checkout indisponível. Confira o pedido antes de tentar de novo.");rodar(false);trava.current=false}
    finally{clearTimeout(tm)}
  }
  return <section className="vx107-panel topup110">
    <h2>Recarregar créditos</h2>
    {modo==="teste"&&<p>Ambiente de teste · sem créditos reais</p>}
    {itens.length>0&&<><small>Compra avulsa pelo Mercado Pago</small><div className="packs110">{itens.map(x=><button key={x.id} disabled={busy||!modo} type="button" aria-pressed={id===x.id} onClick={()=>escolhe(x.id)}><b>{x.creditos.toLocaleString("pt-BR")} créditos</b><span>{reais(x.centavos)}</span></button>)}</div>
    <button type="button" disabled={!p||!modo||busy||!ativo} className="pagar110" onClick={pagar}>{busy?"Aguarde…":p?(modo==="teste"?"Testar ":"Pagar ")+reais(p.centavos)+" no Mercado Pago":"Escolha um pacote"}</button></>}
    <small role="status">{aviso}</small>
    <button type="button" className="vx104-copy" disabled={busy} onClick={()=>{atualizar();recarregar(x=>x+1)}}>Verificar recarga</button>
  </section>;
}
