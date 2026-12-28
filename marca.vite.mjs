// Aplica src/marca.mjs ao index.html, ao manifesto e ao service worker, ao servir e ao montar.
import {readFileSync} from "node:fs";
import {preencher} from "./src/marca.mjs";
const ARQUIVOS={"/manifest.json":["manifest.json","application/manifest+json"],"/sw.js":["sw.js","text/javascript"]};
export const gerar=nome=>preencher(readFileSync(new URL("./src/pwa/"+nome,import.meta.url),"utf8").replace(/^\uFEFF/,""));
export function marca(){
  return {
    name:"marca",
    transformIndexHtml:{order:"pre",handler:preencher},
    configureServer(s){s.middlewares.use((req,res,next)=>{
      const a=ARQUIVOS[(req.url||"").split("?")[0]];if(!a)return next();
      res.setHeader("Content-Type",a[1]);res.setHeader("Cache-Control","no-cache");res.end(gerar(a[0]));
    })},
    generateBundle(){for(const [nome] of Object.values(ARQUIVOS))this.emitFile({type:"asset",fileName:nome,source:gerar(nome)})}
  };
}
