import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const lab = await readFile("./src/VortexLab114.jsx","utf8");
assert(lab.includes("vortex.lab114.projetos.v1"));
assert(lab.includes("setTimeout"));
assert(lab.includes("localStorage.setItem(CHAVE114"));

const sw = await readFile("./public/sw.js","utf8");
assert(sw.includes("vortex-static-v20261223-1"));
assert(!sw.includes("onrender.com"));
assert(sw.includes("req.method !== 'GET'"));
assert(sw.includes("url.origin !== self.location.origin"));

const manifest = JSON.parse(await readFile("./public/manifest.json","utf8"));
assert(manifest.icons.some(i=>i.src === "/icon-192.png" && i.sizes === "192x192"));
assert(manifest.icons.some(i=>i.src === "/icon-512.png" && i.sizes === "512x512"));

console.log("V11.5 frontend: persistência/Laboratório, cache PWA e manifesto aprovados.");
