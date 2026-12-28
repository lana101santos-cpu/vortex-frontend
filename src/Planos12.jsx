// Vitrine dos planos. Preço, crédito e limite vêm do servidor; a tela não guarda valores.
import {MARCA} from "./marca.mjs";
import {useEffect,useState} from "react";
import {avisar,confirmar,irPara,num,reais} from "./ui12.jsx";

const ROTA=/^\/[a-z0-9_-]{1,30}\/[a-z0-9_-]{1,30}$/;
const nivel=p=>String(p||"free").replace(/_(mensal|anual|lifetime)$/,"");
const PARA={
  free:`Para conhecer a ${MARCA.produto} e tirar dúvidas do dia a dia.`,
  starter:"Para quem conversa todo dia e cria de vez em quando.",
  creator:"Para quem produz imagens com frequência.",
  pro:`Para quem trabalha com a ${MARCA.produto} e também cria vídeos.`,
  elite:"Para uso intenso, com os maiores limites."
};
const porDia=n=>n==null?"—":num(n);

export function Planos12({base,uid,plano,atualizar}){
  const [d,setD]=useState(null),[falha,setFalha]=useState(false),[ciclo,setCiclo]=useState(0),[anual,setAnual]=useState(false);
  const [custos,setCustos]=useState([]),[busy,setBusy]=useState(false);
  useEffect(()=>{
    let vivo=true;setFalha(false);
    fetch(base+"/planos",{cache:"no-store",signal:AbortSignal.timeout(15000)}).then(async r=>{if(!r.ok)throw Error();const x=await r.json();if(!Array.isArray(x.planos))throw Error();if(vivo)setD(x)}).catch(()=>{if(vivo)setFalha(true)});
    return()=>{vivo=false};
  },[base,ciclo]);
  useEffect(()=>{
    let vivo=true;setCustos([]);if(!uid)return;
    fetch(base+"/v12/midia",{credentials:"include",cache:"no-store",signal:AbortSignal.timeout(20000)}).then(r=>r.ok?r.json():null).then(x=>{
      if(!vivo||!x)return;
      const m=new Map();
      for(const o of x.ofertas)if(o.custo>0&&!o.motivo&&!(m.get(o.nome)?.custo<=o.custo))m.set(o.nome,{nome:o.nome,tipo:o.tipo,custo:o.custo,segundos:o.segundos});
      setCustos([...m.values()].sort((a,b)=>a.custo-b.custo));
    }).catch(()=>{});
    return()=>{vivo=false};
  },[base,uid]);
  if(falha)return <section className="d12-cartao"><h2>Planos</h2><p role="alert">Não foi possível consultar os planos agora.</p><button type="button" className="d12-btn" onClick={()=>setCiclo(x=>x+1)}>Tentar de novo</button></section>;
  if(!d)return <section className="d12-cartao"><h2>Planos</h2><p role="status">Consultando os planos…</p></section>;
  const rota=ROTA.test(d.contratacao?.rota||"")?d.contratacao.rota:"";
  const atual=uid&&plano?nivel(plano):"",p=x=>anual?x.anual:x.mensal;
  async function contratar(item,nome,centavos,creditos){
    if(!uid){window.__vortexPedirLogin?.("Entre na sua conta para contratar.");return}
    if(busy||!await confirmar({titulo:"Simular a contratação de "+nome+"?",texto:reais(centavos)+" · "+num(creditos)+" créditos. Este é o ambiente de teste: nenhuma cobrança é feita e nenhum dado de pagamento é pedido.",sim:"Simular contratação"}))return;
    setBusy(true);
    try{
      const r=await fetch(base+rota,{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({item}),signal:AbortSignal.timeout(20000)});
      const x=await r.json().catch(()=>null);
      if(!r.ok||!x?.ok)throw Error(typeof x?.detail==="string"?x.detail:"");
      avisar("Contratação simulada: "+nome+", com "+num(x.creditos)+" créditos.");
      window.dispatchEvent(new Event("vortexSaldoV7"));atualizar?.();
    }catch(e){avisar(e.message&&e.name==="Error"?e.message:"A simulação não foi confirmada. Confira seu saldo antes de repetir.")}
    finally{setBusy(false)}
  }
  const linhas=[
    ["Mensagens no chat por dia",x=>porDia(x.mensagens_dia)],
    ["Créditos",x=>p(x)?num(p(x).creditos_mes)+" por mês":x.creditos_iniciais+" ao criar a conta"],
    ["Análise de arquivos",x=>x.anexos_dia==null?"Usa as mensagens do dia":porDia(x.anexos_dia)+" por dia"],
    ["Pesquisas na internet por dia",x=>porDia(x.pesquisas_dia)],
    ["Memória da conversa",x=>"até "+num(x.memoria)+" caracteres"],
    ["Imagens, vídeos e música",()=>"Com créditos"],
  ];
  return <section className="d12-planos" aria-labelledby="d12-planos-titulo">
    <div className="d12-topo"><div><h2 id="d12-planos-titulo">Planos</h2><p>Todo plano inclui o chat, a análise de arquivos e o {MARCA.lab}.</p></div>
      <div className="d12-abas" role="group" aria-label="Período"><button type="button" aria-pressed={!anual} onClick={()=>setAnual(false)}>Mensal</button><button type="button" aria-pressed={anual} onClick={()=>setAnual(true)}>Anual</button></div></div>
    <p className="d12-faixa" role="note">{rota?<><b>Ambiente de teste.</b> A contratação abaixo é simulada: nada é cobrado.</>:<><b>Assinaturas ainda não abertas.</b> Os valores abaixo são uma prévia e podem mudar até o lançamento. Hoje não é possível contratar nem ser cobrado.</>}</p>
    <div className="d12-planogrid">{d.planos.map(x=>{const v=p(x);return <article key={x.id} data-atual={atual===x.id}>
      <h3>{x.nome}{atual===x.id&&<span>Seu plano</span>}</h3>
      <div className="d12-preco">{v?<><b>{reais(anual?v.por_mes:v.centavos)}</b><small>por mês{anual?", "+reais(v.centavos)+" no ano":""}</small></>:<><b>Grátis</b><small>sem cartão</small></>}</div>
      <p>{PARA[x.id]}</p>
      <ul><li><b>{num(x.mensagens_dia)}</b> mensagens por dia</li><li><b>{v?num(v.creditos_mes):x.creditos_iniciais}</b> créditos {v?"por mês":"ao criar a conta"}</li><li><b>{x.pesquisas_dia}</b> {x.pesquisas_dia===1?"pesquisa":"pesquisas"} na internet por dia</li></ul>
      {v?rota?<button type="button" className="d12-btn d12-principal" disabled={busy} onClick={()=>contratar(v.id,x.nome+(anual?" anual":" mensal"),v.centavos,v.creditos_mes)}>{atual===x.id?"Renovar (simulação)":"Contratar (simulação)"}</button>:<span className="d12-breve">Em breve</span>:!uid?<button type="button" className="d12-btn d12-principal" onClick={()=>window.__vortexPedirLogin?.("Entre com Google para usar o plano gratuito.")}>Começar grátis</button>:null}
    </article>})}</div>
    <h3>Compare os planos</h3>
    <div className="d12-tabela" tabIndex={0} role="region" aria-label="Comparação dos planos"><table><thead><tr><th scope="col">O que inclui</th>{d.planos.map(x=><th scope="col" key={x.id}>{x.nome}</th>)}</tr></thead>
      <tbody>{linhas.map(([nome,f])=><tr key={nome}><th scope="row">{nome}</th>{d.planos.map(x=><td key={x.id}>{f(x)}</td>)}</tr>)}</tbody></table></div>
    <div className="d12-duplo">
      <article className="d12-cartao"><h3>Mensagens e créditos são coisas diferentes</h3><p><b>Mensagens</b> servem para conversar e analisar arquivos. Renovam todo dia à meia-noite de Brasília e não acumulam.</p><p><b>Créditos</b> servem para gerar imagens, vídeos e músicas. Ficam no seu saldo até você usar. Se uma geração falhar, eles voltam.</p></article>
      <article className="d12-cartao"><h3>Quanto custa cada criação</h3>
        {custos.length?<ul className="d12-custos">{custos.map(c=><li key={c.nome}><span>{c.tipo==="video"?"Vídeo":"Imagem"} · {c.nome}</span><b>{num(c.custo)} créditos</b></li>)}<li><span>Música de até 22 s</span><b>3 créditos</b></li></ul>:<p>{uid?"O valor de cada geração aparece antes de você confirmar. As opções disponíveis agora não foram informadas pelo serviço.":"Entre na conta para ver o valor de cada tipo de geração. Ele também aparece antes de você confirmar."}</p>}</article>
    </div>
    {d.pacotes?.length>0&&<><h3>Créditos avulsos</h3><p>Para completar o saldo sem mudar de plano.</p><div className="d12-pacotes">{d.pacotes.map(x=><article key={x.id}><b>{num(x.creditos)} créditos</b><span>{reais(x.centavos)}</span>{rota?<button type="button" className="d12-btn" disabled={busy} onClick={()=>contratar(x.id,x.nome,x.centavos,x.creditos)}>Comprar (simulação)</button>:<span className="d12-breve">Em breve</span>}</article>)}</div></>}
    <p className="d12-nota">Quem já assina mantém as condições do próprio contrato. Dúvidas sobre o seu contrato? <button type="button" className="d12-link" onClick={()=>irPara("suporte")}>Fale com o suporte</button>. Leia também os <button type="button" className="d12-link" onClick={()=>irPara("termos")}>termos de uso</button>.</p>
  </section>;
}
