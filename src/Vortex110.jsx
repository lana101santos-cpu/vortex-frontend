import React, {useEffect,useRef,useState} from "react";
import eclipse from "./vortex-orbita113.webp";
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
  <p>Permite pesquisar por foto quando necessário.</p><details><summary>Saiba mais</summary><p>Se faltar informação sobre um objeto público, a foto pode ser enviada ao Google Cloud Vision, além do Gemini. Vale para esta conta neste navegador. Desligue para pesquisar só pela descrição. Evite anexar dados pessoais.</p></details>{aviso&&<small role="alert">{aviso}</small>}</>;
}
export function MenuIcon113({tipo}){
  const paths={chat:"M4 4h16v13H9l-5 4V4Z",imagens:"M3 4h18v16H3z M3 16l6-6 4 4 3-3 5 5 M15 8h.01",videos:"M3 5h18v14H3z M10 9l5 3-5 3z",voz:"M9 4a3 3 0 0 1 6 0v8a3 3 0 0 1-6 0z M5 10v2a7 7 0 0 0 14 0v-2 M12 19v3 M9 22h6",musica:"M9 18V5l11-2v13 M9 18a3 3 0 1 1-3-3h3 M20 16a3 3 0 1 1-3-3h3",suporte:"M4 13V9a8 8 0 0 1 16 0v4 M4 12h3v6H4z M17 12h3v6h-3z M17 20h-5",instalar:"M5 18v3h14v-3 M12 3v13 M7 11l5 5 5-5",historico_chat:"M3 12a9 9 0 1 0 3-7 M3 4v8h8 M12 7v5l3 2",biblioteca:"M3 6h7l2 2h9v12H3z",creditos:"M12 2L3 9l9 13 9-13z M3 9h18 M8 9l4 13 4-13",config:"M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2"};
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[tipo]||paths.chat}/></svg>;
}
export function Modelos110({modo,mudar,modelos,versoes=[],anexo,ocupado,erro,atualizar}){
  const painel=useRef(null),abrir=useRef(null);
  const [grupo,setGrupo]=useState(""),[busca,setBusca]=useState("");
  const atual=modelos.find(m=>m.id===modo);
  const titulo=anexo?"Anexo":modo==="auto"?"Vortex Auto":modo==="pensar"?"Pensar":atual?.curto||"Indisponível";
  const familia=m=>m.familia||(m.empresa==="OpenAI"?"GPT":m.empresa==="Anthropic"?"Claude":m.empresa==="Google"?(/^gemma/i.test(m.nome)?"Gemma":"Gemini"):m.empresa);
  const familias=[...new Set(["GPT","Claude","Gemini","DeepSeek",...modelos.map(familia),...versoes.map(m=>m.familia)])].filter(Boolean);
  const filtra=m=>String(m.nome).toLocaleLowerCase().includes(busca.trim().toLocaleLowerCase());
  const abrirGrupo=g=>{setGrupo(g);setBusca("")};
  const linha=(id,nome,descricao,tag,icone)=><button type="button" key={id} aria-pressed={modo===id} onClick={()=>{mudar(id);painel.current.close()}}>
    <i>{icone||<Marca110 size={23}/>}</i><span><b>{nome}</b><small>{descricao}</small></span>
    {tag&&<em>{tag}</em>}{modo===id&&<strong>✓</strong>}</button>;
  const seleciona=m=>linha(m.id,m.nome,m.empresa,m.tipo==="pago"?m.custo+" cr":"Grátis",familia(m).slice(0,1));
  const disponiveis=modelos.filter(m=>familia(m)===grupo&&filtra(m));
  const bloqueados=versoes.filter(m=>m.familia===grupo&&filtra(m));
  return <div className="v6-modelo vx-escolha">
    <button className="vx-gatilho v110-trigger" type="button" ref={abrir} disabled={anexo||ocupado} aria-label={"Escolher modelo, "+titulo} aria-haspopup="dialog" onClick={()=>{
      abrirGrupo("");const d=painel.current,r=abrir.current.getBoundingClientRect();
      d.style.setProperty("--left",Math.max(12,Math.min(innerWidth-384,r.right-360))+"px");
      d.style.setProperty("--bot",Math.max(12,Math.min(innerHeight-r.top+12,innerHeight-662))+"px");
      d.showModal();
    }}><Marca110 size={20}/><span>{titulo}</span><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 6l5 5 5-5"/></svg></button>
    <dialog className="v110-dialog v113-dialog" aria-label="Modelos de conversa" ref={painel} onClose={()=>abrir.current?.focus()} onClick={e=>{if(e.target===painel.current)painel.current.close()}}>
      <div><header>{grupo?<button className="v113-voltar" type="button" aria-label="Voltar às famílias" onClick={()=>abrirGrupo("")}>‹</button>:null}<span>{grupo||"Escolher IA"}</span><button type="button" aria-label="Fechar modelos" onClick={()=>painel.current.close()}>×</button></header>
      {!grupo?<>{linha("auto","Vortex Auto","Seleciona a IA da conversa.")}{linha("pensar","Pensar","Confere os passos antes de responder.",null,"∴")}
      <h4>Modelos por família</h4>
      {familias.map(g=>{const n=modelos.filter(m=>familia(m)===g).length;return <button className="v113-familia" key={g} type="button" onClick={()=>abrirGrupo(g)}><i>{g.slice(0,1)}</i><span><b>{g}</b><small>{n? n+" disponíveis":"Nenhum habilitado"}</small></span><strong>›</strong></button>})}
      </>:<><input className="v113-busca" aria-label="Buscar versões" placeholder="Buscar versões" value={busca} onChange={e=>setBusca(e.target.value)}/>
      {disponiveis.length>0&&<h4>Disponíveis para conversar</h4>}
      {disponiveis.map(seleciona)}
      {bloqueados.length>0&&<h4>No catálogo · ainda indisponíveis</h4>}
      {bloqueados.map(m=><div className="v113-bloqueado" key={m.modelo}><span><b>{m.nome}</b><small>{m.motivo}</small></span><span aria-hidden="true">–</span></div>)}
      {!disponiveis.length&&!bloqueados.length&&<p>{busca?"Nenhuma versão corresponde à busca.":"Nenhuma versão disponível nesta sessão."}</p>}
      </>}
      {erro&&<p role="status">Não foi possível atualizar o catálogo. Vortex Auto continua disponível quando o serviço estiver ativo.</p>}
      <button className="v113-refresh" type="button" onClick={atualizar}>Atualizar catálogo</button>
      <p>O modelo escolhido vale para texto. Os anexos são analisados pelo Gemini.</p></div>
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
        dizer(d.ambiente?"":"Recargas temporariamente indisponíveis. Nenhuma cobrança será iniciada.");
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
  return <section className="vx107-panel topup110">
    <h2>Recarregar créditos</h2>
    {modo==="teste"&&<p>Ambiente de teste · sem créditos reais</p>}
    {itens.length>0&&<><small>Compra avulsa pelo Mercado Pago</small><div className="packs110">{itens.map(x=><button key={x.id} disabled={busy||!modo} type="button" aria-pressed={id===x.id} onClick={()=>escolhe(x.id)}><b>{x.creditos.toLocaleString("pt-BR")} créditos</b><span>{reais(x.centavos)}</span></button>)}</div>
    <button type="button" disabled={!p||!modo||busy||!ativo} className="pagar110" onClick={pagar}>{busy?"Aguarde…":p?(modo==="teste"?"Testar ":"Pagar ")+reais(p.centavos)+" no Mercado Pago":"Escolha um pacote"}</button></>}
    <small role="status">{aviso}</small>
    <button type="button" className="vx104-copy" disabled={busy} onClick={()=>{atualizar();recarregar(x=>x+1)}}>Verificar recarga</button>
  </section>;
}
