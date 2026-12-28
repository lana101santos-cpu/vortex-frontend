// Impede que credenciais cheguem ao JavaScript público. Tudo o que o Vite monta pode ser lido por qualquer visitante.
// Uso direto: node cofre.vite.mjs <pasta montada>   (nunca mostra valores)
import {existsSync,readdirSync,readFileSync,statSync} from "node:fs";
import {join,relative,resolve} from "node:path";
import {fileURLToPath} from "node:url";
// Única variável que o Vite pode levar ao navegador. Para incluir outra, ela precisa ser pública de verdade.
export const PUBLICAS=["VITE_API_URL"];
const SENSIVEL=/(KEY|SECRET|TOKEN|PASSWORD|SENHA|ASSINATURA)(_\d+)?$/;
const FORMATOS={
  "OpenAI, OpenRouter ou Anthropic":/\bsk-(?:or-v1-|proj-|ant-)[A-Za-z0-9_-]{24,}/,
  "Groq":/\bgsk_[A-Za-z0-9]{30,}/,
  "Google":/\bAIza[0-9A-Za-z_-]{35}|\bGOCSPX-[\w-]{20,}/,
  "Mercado Pago":/\b(?:APP_USR|TEST)-[0-9]{8,}-[0-9A-Za-z-]{20,}/,
  "Supabase ou JWT":/\bsb_secret_\w{20,}|\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{20,}/,
  "Tavily":/\btvly-[\w-]{20,}/,
  "ElevenLabs":/\bsk_[0-9a-f]{40,}/,
  "fal":/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{32}\b/,
  "RapidAPI":/\b[0-9a-f]{10}msh[0-9a-f]{15}p1[0-9a-f]{6}jsn[0-9a-f]{12}\b/,
  "GitHub":/\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_\w{40,}/,
  "chave privada":/-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  "nome de credencial do servidor":/\b(?:VITE_[A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD)|SUPABASE_SERVICE_ROLE_KEY|GOOGLE_CLIENT_SECRET|JWT_SECRET)\b/
};
export function lerEnv(arquivo){
  const b=readFileSync(arquivo);const t=b[0]===0xff&&b[1]===0xfe?b.toString("utf16le"):b.toString("utf8");
  const r={};for(const l of t.replace(/^\uFEFF/,"").split(/\r?\n/)){const m=l.match(/^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=\s*["']?([^"'\s]*)/);if(m)r[m[1]]=m[2]}
  return r;
}
// Valores privados que existem nesta máquina: variáveis do sistema e arquivos .env da pasta e das de cima.
export function privados(pasta,ambiente=process.env){
  const r={...ambiente};let d=resolve(pasta);
  for(let i=0;i<4;i++){if(existsSync(d))for(const f of readdirSync(d))if(/^\.env($|\.(?!example$))/.test(f)&&statSync(join(d,f)).isFile())Object.assign(r,Object.fromEntries(Object.entries(lerEnv(join(d,f))).map(([k,v])=>[f+":"+i+":"+k,v])));const acima=resolve(d,"..");if(acima===d)break;d=acima}
  return Object.entries(r).filter(([k,v])=>SENSIVEL.test(k)&&v&&v.length>=12).map(([k,v])=>[k.split(":").pop(),v]);
}
// Devolve só os nomes do que encontrou.
export function examinar(texto,valores=[]){
  const r=Object.entries(FORMATOS).filter(([,p])=>p.test(texto)).map(([n])=>n);
  for(const [nome,v] of valores)if(texto.includes(v)||texto.includes(Buffer.from(v).toString("base64")))r.push("valor de "+nome);
  return [...new Set(r)];
}
export function examinarPasta(pasta,valores=[]){
  const achados=[];let lidos=0;
  const andar=d=>{for(const f of readdirSync(d,{withFileTypes:true})){const p=join(d,f.name);if(f.isDirectory()){andar(p);continue}
    lidos++;const n=relative(pasta,p);if(/^\.env/.test(f.name))achados.push(n+": arquivo de variáveis");
    for(const x of examinar(readFileSync(p).toString("latin1"),valores))achados.push(n+": "+x)}};
  andar(pasta);return {lidos,achados};
}
export function cofre(){
  let saida,raiz;
  return {name:"cofre",enforce:"post",
    config:()=>({envPrefix:PUBLICAS}),
    configResolved(c){saida=resolve(c.root,c.build.outDir);raiz=c.root},
    generateBundle(_,pacote){
      const valores=privados(raiz),ruins=[];
      for(const [n,a] of Object.entries(pacote))for(const x of examinar(a.type==="chunk"?a.code:Buffer.from(a.source).toString("latin1"),valores))ruins.push(n+": "+x);
      if(ruins.length)this.error("Montagem interrompida: informação privada no código público.\n"+ruins.join("\n"));
    },
    // A pasta public/ é copiada fora do pacote: confere o resultado inteiro.
    closeBundle(){if(!existsSync(saida))return;const {achados}=examinarPasta(saida,privados(raiz));if(achados.length)throw Error("Informação privada na pasta montada. Não publique.\n"+achados.join("\n"))}
  };
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const pasta=process.argv[2];if(!pasta||!existsSync(pasta)){console.log("Uso: node cofre.vite.mjs <pasta montada>");process.exit(2)}
  const {lidos,achados}=examinarPasta(pasta,privados("."));
  console.log(achados.length?"BLOQUEADO:\n"+achados.join("\n"):`Limpo: ${lidos} arquivos.`);process.exit(achados.length?1:0);
}
