import {MARCA} from "./marca.mjs";
import React, {useEffect,useRef,useState} from "react";
import {MODOS12,modo12} from "./modos12.mjs";
import "./vortex110.css";

export function Marca110({size=24}){
  return <img className="eclipse110" width={size} src={MARCA.simbolo} alt="" aria-hidden="true"/>;
}
export function nome110(nome){
  const partes=String(nome||"").trim().replace(/\s+/g," ").split(" ");
  const simples=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const nomes=partes.slice(0,2);
  if(nomes.length>1 && (simples(nomes[0])===simples(nomes[1]) || partes.length>2 || /^(de|d[oa]s?|e)$/i.test(nomes[1])))nomes.pop();
  return nomes.join(" ");
}
const chave=id=>"vortex-vision110:"+String(id);
// "gemma-4-31b-it" vira "Gemma 4 31B": o nome técnico não ajuda quem escolhe.
export function nomeIA110(n){
  const s=String(n||"");
  if(/\s/.test(s)||!s.includes("-"))return s;
  return s.replace(/([-:](it|instruct|chat|free))+$/i,"").split("-").map(p=>/^(glm|gpt|ai|a?\d+(\.\d+)?[bkm])$/i.test(p)?p.toUpperCase():p[0].toUpperCase()+p.slice(1)).join(" ").replace(/\s+/g," ");
}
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
  <p>Permite pesquisar por foto quando necessário.</p><details><summary>Saiba mais</summary><p>Se faltar informação sobre um objeto público, a foto pode ser enviada ao Google Cloud Vision, além do Gemini. Vale para esta conta neste navegador. Desligue para pesquisar só pela descrição. Evite anexar dados pessoais.</p></details>{aviso&&<small role="alert">{aviso}</small>}</>;
}
export function MenuIcon113({tipo}){
  const paths={chat:"M4 4h16v13H9l-5 4V4Z",imagens:"M3 4h18v16H3z M3 16l6-6 4 4 3-3 5 5 M15 8h.01",videos:"M3 5h18v14H3z M10 9l5 3-5 3z",voz:"M9 4a3 3 0 0 1 6 0v8a3 3 0 0 1-6 0z M5 10v2a7 7 0 0 0 14 0v-2 M12 19v3 M9 22h6",laboratorio:"M9 3h6 M10 3v6L4 19a1.5 1.5 0 0 0 1.4 2h13.2A1.5 1.5 0 0 0 20 19L14 9V3 M7 15h10",musica:"M9 18V5l11-2v13 M9 18a3 3 0 1 1-3-3h3 M20 16a3 3 0 1 1-3-3h3",suporte:"M4 13V9a8 8 0 0 1 16 0v4 M4 12h3v6H4z M17 12h3v6h-3z M17 20h-5",instalar:"M5 18v3h14v-3 M12 3v13 M7 11l5 5 5-5",historico_chat:"M3 12a9 9 0 1 0 3-7 M3 4v8h8 M12 7v5l3 2",biblioteca:"M3 6h7l2 2h9v12H3z",creditos:"M12 2L3 9l9 13 9-13z M3 9h18 M8 9l4 13 4-13",config:"M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2"};
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[tipo]||paths.chat}/></svg>;
}
const SINAIS12={fast:"M13 2 5 14h6l-1 8 8-12h-6z",think:"M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z",code:"m8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16"};
export function SinalModo12({id,size=20}){
  return SINAIS12[id]?<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={SINAIS12[id]}/></svg>:<Marca110 size={size+3}/>;
}
export function Modelos110({modo,mudar,modelos,anexo,ocupado,erro,avancado}){
  const painel=useRef(null),abrir=useRef(null);
  const manual=modo12(modo)?null:modelos.find(m=>m.id===modo);
  const titulo=anexo?"Anexo":modo12(modo)?.nome||(manual&&nomeIA110(manual.curto||manual.nome))||"Indisponível";
  return <div className="v6-modelo vx-escolha">
    <button className="vx-gatilho v110-trigger" type="button" ref={abrir} disabled={anexo||ocupado} aria-label={"Escolher modo, "+titulo} aria-haspopup="dialog" onClick={()=>{
      const d=painel.current,r=abrir.current.getBoundingClientRect();
      d.style.setProperty("--left",Math.max(12,Math.min(innerWidth-384,r.right-360))+"px");
      d.style.setProperty("--bot",Math.max(12,Math.min(innerHeight-r.top+12,innerHeight-520))+"px");
      d.showModal();
    }}>{SINAIS12[modo]&&!anexo?<SinalModo12 id={modo} size={18}/>:<Marca110 size={20}/>}<span>{titulo}</span><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 6l5 5 5-5"/></svg></button>
    <dialog className="v110-dialog v113-dialog" aria-label={`Modos da ${MARCA.produto}`} ref={painel} onClose={()=>abrir.current?.focus()} onClick={e=>{if(e.target===painel.current)painel.current.close()}}>
      <div><header><span>Como a {MARCA.curto} deve responder?</span><button type="button" aria-label="Fechar modos" onClick={()=>painel.current.close()}>×</button></header>
      {MODOS12.map(m=><button type="button" key={m.id} aria-pressed={modo===m.id} onClick={()=>{mudar(m.id);painel.current.close()}}>
        <i><SinalModo12 id={m.id}/></i><span><b>{m.nome}</b><small>{m.texto}</small></span>{modo===m.id&&<strong>✓</strong>}</button>)}
      {manual&&<p role="status">Em uso: <b>{nomeIA110(manual.nome)}</b>, escolhido nas configurações avançadas. Toque em um modo para voltar a ele.</p>}
      {erro&&<p role="status">Nenhum provedor disponível agora. Tente de novo em instantes.</p>}
      <p>Todos os modos usam uma mensagem do dia por resposta. Arquivos, fotos e áudios são analisados pelo Google Gemini. <button type="button" className="d12-link" onClick={()=>{painel.current.close();avancado()}}>Configurações avançadas</button></p></div>
    </dialog>
  </div>;
}
// Configurações avançadas: escolha manual e transparência sobre quem responde.
const FAMILIAS12={"Google":"Gemma, do Google","Z-Ai":"GLM, da Z.ai"};
export function Avancado12({modo,mudar,catalogo,mostrarModelo,mudarMostrar,abrirChat}){
  const {modelos=[],erro}=catalogo||{};
  const manual=!modo12(modo);
  return <article className="d12-avancado"><h2>Modelos e transparência</h2>
    <p>A {MARCA.produto} não treina modelos próprios. Ela encaminha sua mensagem a modelos de outras empresas, e o modo escolhido no chat define qual deles é tentado primeiro.</p>
    <label className="v7-check"><input type="checkbox" checked={!!mostrarModelo} onChange={e=>mudarMostrar(e.target.checked)}/> Mostrar em cada resposta qual modelo respondeu</label>
    <h3>Escolher um modelo específico</h3>
    <p>Vale para as próximas mensagens de texto, até você escolher um modo ou recarregar a página. Sem troca automática: se o modelo estiver ocupado, a resposta falha e a mensagem do dia é devolvida.</p>
    <div className="d12-modelos" role="radiogroup" aria-label="Modelo de conversa">
      <label><input type="radio" name="modelo12" checked={!manual} onChange={()=>mudar("auto")}/><span><b>Deixar a {MARCA.curto} escolher</b><small>{manual?`Volta ao ${MARCA.auto}`:"Em uso: "+modo12(modo).nome}</small></span></label>
      {modelos.map(m=><label key={m.id}><input type="radio" name="modelo12" checked={modo===m.id} onChange={()=>mudar(m.id)}/><span><b>{nomeIA110(m.nome)}</b><small>{FAMILIAS12[m.empresa]||m.empresa} · pela OpenRouter · {m.tipo==="pago"?m.custo+" créditos por resposta":"sem créditos"}</small><small className="d12-codigo">{m.modelo}</small></span></label>)}
    </div>
    {!modelos.length&&<p role="status">{erro?"Não foi possível consultar os modelos agora.":"Nenhum modelo disponível para escolha manual neste momento."}</p>}
    <div className="d12-acoes"><button type="button" className="d12-btn" onClick={()=>window.dispatchEvent(new Event("dalvaCatalogo"))}>Atualizar lista</button><button type="button" className="d12-btn" onClick={abrirChat}>Abrir o chat</button></div>
    <small>O Google Gemini analisa arquivos, fotos e áudios. As imagens e os vídeos são criados na FAL, e o gerador mostra o nome do modelo. Os serviços que recebem seus dados estão na <button type="button" className="d12-link" onClick={()=>window.dispatchEvent(new CustomEvent("navegarDALVA",{detail:"privacidade"}))}>política de privacidade</button>.</small>
  </article>;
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
        dizer(d.ambiente?"":"As recargas ainda não foram abertas. Avisaremos nesta página quando a compra estiver disponível. Nenhuma cobrança é feita.");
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
      }catch{if(vivo)dizer("Não foi possível consultar as recargas agora. Use Verificar recarga para tentar novamente.")}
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
  if(!modo)return <section className="vx107-panel topup110"><h2>Recarga pelo Mercado Pago</h2><small role="status">{aviso}</small><button type="button" className="vx104-copy" onClick={()=>{atualizar();recarregar(x=>x+1)}}>Verificar recarga</button></section>;
  return <section className="vx107-panel topup110">
    <h2>Recarregar créditos</h2>
    {modo==="teste"&&<p>Ambiente de teste · sem créditos reais</p>}
    <small role="status">{aviso}</small>
    {itens.length>0&&<><small>Compra avulsa pelo Mercado Pago</small><div className="packs110">{itens.map(x=><button key={x.id} disabled={busy||!modo} type="button" aria-pressed={id===x.id} onClick={()=>escolhe(x.id)}><b>{x.creditos.toLocaleString("pt-BR")} créditos</b><span>{reais(x.centavos)}</span></button>)}</div>
    <button type="button" disabled={!p||!modo||busy||!ativo} className="pagar110" onClick={pagar}>{busy?"Aguarde…":p?(modo==="teste"?"Testar ":"Pagar ")+reais(p.centavos)+" no Mercado Pago":modo?"Escolha um pacote":"Recarga indisponível"}</button></>}
    <button type="button" className="vx104-copy" disabled={busy} onClick={()=>{atualizar();recarregar(x=>x+1)}}>Verificar recarga</button>
  </section>;
}



