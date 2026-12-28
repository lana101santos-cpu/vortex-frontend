"""
VORTEX AI — Backend Unificado v4.0
Porta: 8082
Rodar: python server.py
   ou: uvicorn server:app --reload --port 8082
"""

import os, json, asyncio
from datetime import datetime, date
from typing import Optional, List
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import httpx

try:
    from dotenv import load_dotenv
    load_dotenv(".env/.env")
    load_dotenv(".env")
except ImportError:
    pass

# ── Módulos internos ──────────────────────────────────────────
from router import (
    classificar_tarefa,
    selecionar_modelo_texto,
    selecionar_modelo_imagem,
    selecionar_modelo_video,
    log_decisao,
    Complexidade,
)
from providers import (
    gerar_texto,
    gerar_imagem_wavespeed,
    gerar_video_wavespeed,
    GROQ_API_KEY,
    GEMINI_API_KEY,
)

# Variáveis que NÃO existem no providers.py — definidas aqui mesmo
import creditos as _cred
from creditos import (
    PLANOS, PRECOS,
    get_usuario, get_saldo, debitar_creditos, creditar,
    verificar_limite_diario, incrementar_limite_diario,
    checar_rate_limit, calcular_custo, historico_creditos,
    carregar_perfil, salvar_perfil,
)
from providers import chamar_groq
from fal_provider import gerar_video_fal, fal_configurado, FAL_MODELO_PADRAO

WAVESPEED_KEY = os.getenv("WAVESPEED_KEY", "")
OLLAMA_URL    = os.getenv("OLLAMA_URL", "http://localhost:11434")
OLLAMA_MODEL  = os.getenv("OLLAMA_MODEL", "llama3")

# ── Chaves extras ─────────────────────────────────────────────
MP_ACCESS_TOKEN = os.getenv("MP_ACCESS_TOKEN", "")
VORTEX_URL      = os.getenv("VORTEX_URL", "http://localhost:5173")
RAPIDAPI_KEY    = os.getenv("RAPIDAPI_KEY", "")
YOUTUBE_KEY     = os.getenv("YOUTUBE_KEY", "")
BACKEND_URL     = os.getenv("BACKEND_URL", "")

# ── App ───────────────────────────────────────────────────────
app = FastAPI(title="Vortex AI Backend", version="4.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Estado em memória ─────────────────────────────────────────
_perfil: dict = carregar_perfil() or {}

# Admin: usuário local sempre no plano elite (não altera o saldo)
import os as _os_adm
_u_admin = _cred.get_usuario("local") if _os_adm.getenv("VORTEX_DEV") == "1" else {}
_u_admin["plano"] = "elite_lifetime"
_cred_elite = _cred.PLANOS["elite_lifetime"].get("creditos", 0)
if isinstance(_cred_elite, int) and _u_admin.get("saldo", 0) < _cred_elite:
    _u_admin["saldo"] = _cred_elite
_limite = {"data": str(date.today()), "usado": 0, "limite": 100}
_feedbacks: list = []


# ══════════════════════════════════════════════════════════════
# UTILITÁRIOS
# ══════════════════════════════════════════════════════════════

def checar_limite():
    hoje = str(date.today())
    if _limite["data"] != hoje:
        _limite["data"] = hoje
        _limite["usado"] = 0
    return _limite


def formatar_numero(n: int) -> str:
    if n >= 1_000_000:
        return f"{round(n / 1_000_000, 1)}M"
    elif n >= 1_000:
        return f"{round(n / 1_000, 1)}K"
    return str(n)


def perfil_completo() -> bool:
    """Verifica se o perfil tem os campos mínimos para personalização."""
    campos_minimos = ["nicho", "plataformas", "tom_de_voz", "publico_alvo"]
    return all(_perfil.get(c) for c in campos_minimos)


# ── Cache de system prompt (reconstruído só quando perfil muda) ──
# ===== COBRANCA / CREDITOS / CHAT BASICO E ELITE =====
CHAT_NIVEIS = {"basico": None, "elite": "openai/gpt-oss-120b"}
PRECOS.setdefault("chat_elite", 3)

MAPA_LIMITE = {
    "chat": "chat", "chat_elite": "chat",
    "roteiro_curto": "roteiro", "roteiro_medio": "roteiro", "roteiro_longo": "roteiro",
    "analise_perfil": "analise", "tendencias": "tendencias",
    "gerar_imagem": "imagem", "gerar_video": "video", "gerar_voz": "voz",
}


def usuario_id_de(req: Request) -> str:
    uid = (req.headers.get("x-usuario-id") or "").strip()
    uid = "".join(c for c in uid if c.isalnum() or c in "-_.@")[:64]
    return uid or "local"


def plano_pago(uid: str) -> bool:
    return get_usuario(uid).get("plano", "free") != "free"


def cobrar(uid: str, chave_preco: str, **kw) -> int:
    chave_limite = MAPA_LIMITE.get(chave_preco, chave_preco)
    get_saldo(uid)
    if not checar_rate_limit(uid, chave_limite, 10):
        raise HTTPException(429, "Muitas requisi\u00e7\u00f5es seguidas. Espere um minuto.")
    if not verificar_limite_diario(uid, chave_limite):
        raise HTTPException(403, "Voc\u00ea atingiu o limite di\u00e1rio do seu plano para essa fun\u00e7\u00e3o. Fa\u00e7a upgrade para continuar.")
    custo = calcular_custo(chave_preco, **kw)
    try:
        debitar_creditos(uid, custo, chave_preco)
    except ValueError:
        raise HTTPException(402, "Cr\u00e9ditos insuficientes. Recarregue para continuar.")
    incrementar_limite_diario(uid, chave_limite)
    return custo


def estornar(uid: str, chave_preco: str, custo: int):
    try:
        creditar(uid, custo, motivo="estorno_" + chave_preco)
        chave_limite = MAPA_LIMITE.get(chave_preco, chave_preco)
        usados = get_usuario(uid).get("limites_usados", {})
        if usados.get(chave_limite, 0) > 0:
            usados[chave_limite] -= 1
    except Exception as e:
        print(f"[ESTORNO] falhou: {e}")


_system_cache: dict = {"hash": "", "prompt": ""}


def _perfil_hash() -> str:
    """Hash simples do perfil para detectar mudanças."""
    campos = ["nicho", "plataformas", "tom_de_voz", "publico_alvo", "nome_canal"]
    return "|".join(str(_perfil.get(c, "")) for c in campos)


def montar_contexto_criador() -> str:
    """
    Monta um bloco de contexto rico do criador para injetar nos prompts.
    Retorna string vazia se perfil não configurado.
    """
    if not _perfil:
        return ""

    partes = []

    if _perfil.get("nome_canal"):
        partes.append(f"Canal: {_perfil['nome_canal']}")

    if _perfil.get("nicho"):
        partes.append(f"Nicho: {_perfil['nicho']}")

    if _perfil.get("plataformas"):
        plats = _perfil["plataformas"]
        if isinstance(plats, list):
            partes.append(f"Plataformas: {', '.join(plats)}")
        else:
            partes.append(f"Plataformas: {plats}")

    if _perfil.get("publico_alvo"):
        partes.append(f"Público-alvo: {_perfil['publico_alvo']}")

    if _perfil.get("tom_de_voz"):
        partes.append(f"Tom de voz: {_perfil['tom_de_voz']}")

    if _perfil.get("nivel"):
        partes.append(f"Nível do criador: {_perfil['nivel']}")

    if _perfil.get("frequencia"):
        partes.append(f"Frequência de postagem: {_perfil['frequencia']}")

    if _perfil.get("dias_postagem"):
        dias = _perfil["dias_postagem"]
        if isinstance(dias, list):
            partes.append(f"Dias de postagem: {', '.join(dias)}")

    if _perfil.get("horario_preferido"):
        partes.append(f"Horário preferido: {_perfil['horario_preferido']}")

    if _perfil.get("objetivo"):
        partes.append(f"Objetivo principal: {_perfil['objetivo']}")

    if _perfil.get("estilo_conteudo"):
        partes.append(f"Estilo de conteúdo: {_perfil['estilo_conteudo']}")

    if _perfil.get("diferenciais"):
        partes.append(f"Diferenciais do canal: {_perfil['diferenciais']}")

    return " | ".join(partes)


def montar_system_vortex(extra: str = "") -> str:
    """
    Monta o system prompt base do Vortex com contexto do criador.
    Usa cache para não reconstruir a cada requisição.
    """
    global _system_cache

    h = _perfil_hash() + extra
    if _system_cache["hash"] == h:
        return _system_cache["prompt"]

    contexto = montar_contexto_criador()

    base = (
        "Você é o Vortex, assistente de IA para criadores de conteúdo em 2026. "
        "Direto, prático, linguagem do universo dos criadores. "
        "Nunca genérico. Responda no idioma da pergunta."
    )

    if contexto:
        base += f"\n🎯 CRIADOR: {contexto}"
        base += "\nUse SEMPRE esse perfil. Nicho, tom e plataformas guiam tudo."

    if extra:
        base += f"\n{extra}"

    _system_cache = {"hash": h, "prompt": base}
    return base


# ══════════════════════════════════════════════════════════════
# TENDÊNCIAS 2026
# ══════════════════════════════════════════════════════════════

TENDENCIAS_2026 = {
    "terror":      {"TikTok":["True crime em menos de 60s","Casos não resolvidos do Brasil","Narração ASMR de terror","POV: você é o sobrevivente","Sons ambientes assustadores"],"YouTube":["Documentários true crime longos","Casos policiais brasileiros","Análise de filmes de terror","Teorias sobre casos reais","True crime feminino"],"Instagram":["Carrosséis de casos misteriosos","Reels de 30s de horror","Stories interativos","Infográficos de crimes","Before/after de casos"]},
    "gaming":      {"TikTok":["Clips impossíveis de 15s","Fails engraçados","POV noob vs pro","Easter eggs descobertos","Speedrun highlights"],"YouTube":["Reviews honestos","Guias completos","Lore explicado","Top 10 momentos","Comparações de versões"],"Instagram":["Cosplay gaming","Setup tours","Fan art","Before/after de personagens","Reels de gameplay"]},
    "educacional": {"TikTok":["Fatos em 30s","Aprenda X em 1 minuto","Mitos que todo mundo acredita","Ciência do cotidiano","História esquecida do BR"],"YouTube":["Cursos gratuitos completos","Documentários educativos","Explica como funciona","História detalhada","Ciência profunda"],"Instagram":["Carrosséis didáticos","Infográficos virais","Quiz nos stories","Dicas visuais","Comparações educativas"]},
    "humor":       {"TikTok":["Situações do cotidiano BR","Humor de relacionamento","Personagem recorrente","Trend com twist","Duets engraçados"],"YouTube":["Sketches elaborados","Paródia de filmes","Reação com edição cômica","Vlogs engraçados","Compilações"],"Instagram":["Memes originais","Reels situacionais","Stories engraçados","Carrosséis de humor"]},
    "lifestyle":   {"TikTok":["Day in my life autêntico","Get ready with me","Rotina realista","Apartment tour honesto","Budget lifestyle"],"YouTube":["Vlogs semanais","Transformações reais","Challenges de 30 dias","Rotinas detalhadas","Hauls com review"],"Instagram":["Aesthetic feed temático","Stories do dia a dia","Reels de rotina","Antes e depois"]},
    "tecnologia":  {"TikTok":["IA explicada em 30s","App que mudou minha vida","Tech hack do dia","Gadget surpreendente","Prompt que funciona"],"YouTube":["Review completo de produto","Comparativo de IAs","Tutorial do zero","Tech news da semana","Desmontando gadgets"],"Instagram":["Reels de tech tips","Carrossel de apps úteis","Setup aesthetic","Gadgets review"]},
    "fitness":     {"TikTok":["Treino de 10 minutos em casa","Transformação com data","Erro de treino clássico","Receita fit rápida","Motivação real"],"YouTube":["Treino completo guiado","Dieta explicada","Suplementação honesta","Transformação documentada","FAQ de treino"],"Instagram":["Before/after com processo","Receitas fit aesthetic","Reels de exercício","Motivação diária"]},
    "culinaria":   {"TikTok":["Receita em 60s","5 ingredientes ou menos","Hack de cozinha surpreendente","Versão fit de clássico","Comida da vovó"],"YouTube":["Receita completa passo a passo","História do prato","Culinária regional BR","Técnicas profissionais","Erros e acertos"],"Instagram":["Foto aesthetic do prato","Reels de preparo","Stories de bastidores","Carrossel de receitas"]},
    "financas":    {"TikTok":["Quanto eu ganhei esse mês","Erro financeiro que cometi","Dica de R$50 investido","Mito do dinheiro","Independência financeira jovem"],"YouTube":["Como investir do zero","Carteira completa explicada","Review de plataforma","Erros que perdi dinheiro","Renda passiva real"],"Instagram":["Carrossel de dicas financeiras","Antes/depois financeiro","Reels de mentalidade rica","Infográfico de investimentos"]},
    "beleza":      {"TikTok":["Get ready with me","Produto que virou obsessão","Hack de maquiagem 30s","Duet com trend de beleza","Rotina noturna real"],"YouTube":["Tutorial completo passo a passo","Review honesto de produto","Rotina de skincare detalhada","Comparação de marcas","Transformação completa"],"Instagram":["GRWM aesthetic","Antes e depois","Reels de tutorial","Swatches e reviews"]},
}


def get_tendencias(nicho: str, plataforma: str) -> dict:
    nicho_data = TENDENCIAS_2026.get(nicho, TENDENCIAS_2026.get("lifestyle", {}))
    tendencias = nicho_data.get(plataforma, list(nicho_data.values())[0] if nicho_data else ["Conteúdo autêntico", "Consistência", "Engajamento real"])
    return {"nicho": nicho, "plataforma": plataforma, "tendencias_2026": tendencias}


# ══════════════════════════════════════════════════════════════
# SCHEMAS
# ══════════════════════════════════════════════════════════════

class ChatRequest(BaseModel):
    texto: str
    system_prompt: Optional[str] = ""
    historico: Optional[list] = []
    nivel: Optional[str] = "basico"


class ImageRequest(BaseModel):
    prompt: str
    estilo: Optional[str] = ""
    width: Optional[int] = 1024
    height: Optional[int] = 1024


class VideoRequest(BaseModel):
    prompt: str
    tipo: Optional[str] = "t2v"
    qualidade: Optional[str] = "normal"
    image_url: Optional[str] = ""
    duracao: Optional[int] = 5
    resolucao: Optional[str] = "720p"
    ratio: Optional[str] = "16:9"
    audio: Optional[bool] = False
    negative_prompt: Optional[str] = ""


class PerfilIn(BaseModel):
    nome_canal: Optional[str] = ""
    nicho: Optional[str] = ""
    plataformas: Optional[list] = []
    frequencia: Optional[str] = ""
    nivel: Optional[str] = ""
    tom_de_voz: Optional[str] = ""
    publico_alvo: Optional[str] = ""
    objetivo: Optional[str] = ""
    estilo_conteudo: Optional[str] = ""
    diferenciais: Optional[str] = ""


class OnboardingIn(BaseModel):
    nome_canal: Optional[str] = ""
    nicho: Optional[str] = ""
    plataformas: Optional[List[str]] = []
    dias_postagem: Optional[List[str]] = []
    horario_preferido: Optional[str] = ""
    frequencia: Optional[str] = ""
    nivel: Optional[str] = "iniciante"
    tom_de_voz: Optional[str] = ""
    publico_alvo: Optional[str] = ""
    objetivo: Optional[str] = ""
    estilo_conteudo: Optional[str] = ""
    diferenciais: Optional[str] = ""


class RoteiroIn(BaseModel):
    tema: str
    formato: Optional[str] = "curto"
    plataforma_alvo: Optional[str] = ""


class AnalisarIn(BaseModel):
    url: Optional[str] = ""
    tipo: Optional[str] = "url"
    descricao: Optional[str] = ""


class FeedbackIn(BaseModel):
    mensagem_ia: str
    tipo: str


class PagamentoRequest(BaseModel):
    pacote_id: str
    preco: float = 0
    creditos: int = 0
    descricao: str = ""


class AnalisarPerfilIn(BaseModel):
    rede: str
    perfil: str


# ══════════════════════════════════════════════════════════════
# ROTAS — STATUS E PERFIL
# ══════════════════════════════════════════════════════════════

@app.get("/")
async def raiz():
    return {"ok": True, "servico": "Vortex AI Backend"}

@app.get("/status")
def status():
    lim = checar_limite()
    return {
        "ok": True,
        "versao": "4.0.0",
        "status": "online",
        "perfil_configurado": perfil_completo(),
        "provedores": {
            "groq":      {"ok": bool(GROQ_API_KEY),   "uso": "texto simples/médio (Llama 3)"},
            "gemini":    {"ok": bool(GEMINI_API_KEY), "uso": "texto complexo (Gemini)"},
            "wavespeed": {"ok": bool(WAVESPEED_KEY),  "uso": "imagem e vídeo"},
            "ollama":    {"ok": True,                 "uso": f"fallback local ({OLLAMA_MODEL})"},
        },
        "roteamento": "inteligente — modelo escolhido por complexidade da tarefa",
        "limite_diario": lim,
    }


@app.get("/perfil")
def get_perfil():
    if not _perfil:
        return {
            "perfil_configurado": False,
            "onboarding_necessario": True,
            "mensagem": "Nenhum perfil configurado. Use POST /onboarding para configurar.",
        }
    return {
        "perfil_configurado": True,
        "onboarding_completo": perfil_completo(),
        **_perfil,
    }


@app.post("/perfil")
def save_perfil(data: PerfilIn):
    _perfil.update({k: v for k, v in data.dict().items() if v})
    salvar_perfil(_perfil)
    _system_cache["hash"] = ""
    return {"ok": True, "perfil": _perfil, "onboarding_completo": perfil_completo()}


@app.get("/historico")
def get_historico():
    return []


@app.delete("/historico")
def clear_historico():
    return {"ok": True}


# ══════════════════════════════════════════════════════════════
# ROTAS — ONBOARDING
# ══════════════════════════════════════════════════════════════

@app.get("/onboarding/opcoes")
def onboarding_opcoes():
    return {
        "nichos": [
            "Terror / True Crime", "Gaming", "Educacional", "Humor",
            "Lifestyle", "Tecnologia", "Fitness / Saúde", "Culinária",
            "Finanças", "Beleza / Moda", "Música", "Esportes",
            "Empreendedorismo", "Viagem", "Relacionamentos", "Outro",
        ],
        "plataformas": [
            "TikTok", "Instagram", "YouTube", "YouTube Shorts",
            "Twitter / X", "Kwai", "Pinterest", "LinkedIn",
        ],
        "dias_semana": [
            "segunda", "terça", "quarta", "quinta",
            "sexta", "sábado", "domingo",
        ],
        "horarios": ["manhã (6h-12h)", "tarde (12h-18h)", "noite (18h-00h)"],
        "frequencias": [
            "todos os dias", "5x por semana", "3x por semana",
            "2x por semana", "1x por semana", "quinzenal",
        ],
        "tons_de_voz": [
            "descontraído e informal", "educativo e didático",
            "engraçado e irreverente", "motivacional e inspirador",
            "direto e objetivo", "storytelling e narrativo",
            "provocador e polêmico", "íntimo e pessoal",
        ],
        "niveis": ["iniciante (0-1k)", "crescendo (1k-10k)", "intermediário (10k-100k)", "grande (100k+)"],
        "objetivos": [
            "crescer seguidores do zero", "aumentar engajamento",
            "monetizar o canal", "lançar produto/serviço",
            "construir autoridade no nicho", "viralizar conteúdo",
        ],
    }


@app.get("/onboarding/status")
def onboarding_status():
    if not _perfil:
        return {
            "onboarding_feito": False,
            "perfil_completo": False,
            "campos_faltando": ["nome_canal", "nicho", "plataformas", "tom_de_voz", "publico_alvo"],
            "mensagem": "Bem-vindo ao Vortex! Vamos configurar seu perfil para personalizar tudo para você. 🚀",
        }

    campos_faltando = []
    for campo in ["nicho", "plataformas", "tom_de_voz", "publico_alvo"]:
        val = _perfil.get(campo)
        if not val or (isinstance(val, list) and len(val) == 0):
            campos_faltando.append(campo)

    return {
        "onboarding_feito": True,
        "perfil_completo": len(campos_faltando) == 0,
        "campos_faltando": campos_faltando,
        "perfil_atual": _perfil,
    }


@app.post("/onboarding")
async def onboarding(data: OnboardingIn):
    dados = {}
    for k, v in data.dict().items():
        if v is None:
            continue
        if isinstance(v, list) and len(v) == 0:
            continue
        if isinstance(v, str) and v == "":
            continue
        dados[k] = v
    _perfil.update(dados)
    salvar_perfil(_perfil)
    _system_cache["hash"] = ""

    campos_obrigatorios = ["nicho", "plataformas", "tom_de_voz", "publico_alvo"]
    campos_faltando = [c for c in campos_obrigatorios if not _perfil.get(c)]

    if campos_faltando:
        return {
            "ok": True,
            "perfil_completo": False,
            "campos_faltando": campos_faltando,
            "perfil": _perfil,
            "mensagem": f"Perfil salvo parcialmente. Faltam: {', '.join(campos_faltando)}",
        }

    nicho = _perfil.get("nicho", "seu nicho")
    boas_vindas = (
        f"Perfil configurado! Agora o Vortex conhece você e vai gerar "
        f"conteúdo de {nicho} personalizado para o seu canal. 🚀"
    )

    if GROQ_API_KEY or GEMINI_API_KEY:
        try:
            contexto = montar_contexto_criador()
            prompt_bv = (
                f"O criador acabou de configurar seu perfil no Vortex:\n{contexto}\n\n"
                f"Escreva uma mensagem de boas-vindas CURTA (máx 3 linhas) e PERSONALIZADA para ele. "
                f"Mencione o nicho dele, as plataformas e o que o Vortex vai ajudá-lo a alcançar. "
                f"Use o tom de voz que ele escolheu. Seja empolgante mas direto. Use 1-2 emojis no máximo."
            )
            boas_vindas, _ = await gerar_texto(
                [{"role": "user", "content": prompt_bv}],
                system="Você é o Vortex, assistente de IA para criadores de conteúdo. Seja direto e personalizado.",
                max_tokens=150,
                provedor_preferido="groq",
            )
        except Exception as e:
            print(f"[Onboarding boas-vindas] {e}")

    return {
        "ok": True,
        "perfil_completo": True,
        "perfil": _perfil,
        "boas_vindas": boas_vindas,
    }


@app.post("/onboarding/gerar-sugestoes")
async def onboarding_sugestoes(data: dict):
    descricao = data.get("descricao", "")
    if not descricao:
        raise HTTPException(400, "Informe uma descrição do seu canal.")

    prompt = (
        f"Um criador de conteúdo descreveu seu canal assim: '{descricao}'\n\n"
        f"Com base nisso, sugira:\n"
        f"1. Nicho principal (1 palavra ou categoria)\n"
        f"2. Tom de voz ideal (ex: descontraído, educativo, engraçado, motivacional, informativo)\n"
        f"3. Público-alvo (ex: jovens de 18-25 anos interessados em tecnologia)\n"
        f"4. Plataformas recomendadas (máx 2)\n"
        f"5. Objetivo inicial recomendado\n\n"
        f'Responda APENAS em JSON: {{"nicho":"","tom_de_voz":"","publico_alvo":"","plataformas":[],"objetivo":""}}'
    )

    try:
        txt, _ = await gerar_texto(
            [{"role": "user", "content": prompt}],
            system="Você é um estrategista de conteúdo digital expert. Responda apenas JSON válido, sem markdown.",
            max_tokens=300,
            provedor_preferido="groq",
        )
        txt = txt.strip()
        if txt.startswith("```"):
            txt = txt.split("```")[1].lstrip("json").strip()
        sugestoes = json.loads(txt)
        return {"ok": True, "sugestoes": sugestoes}
    except Exception as e:
        print(f"[Onboarding sugestões] {e}")
        raise HTTPException(500, "Erro ao gerar sugestões.")


# ══════════════════════════════════════════════════════════════
# ROTA — CHAT
# ══════════════════════════════════════════════════════════════

@app.post("/chat")
async def chat(data: ChatRequest, req: Request):
    uid = usuario_id_de(req)
    lim = checar_limite()

    # Usuário novo pedindo conteúdo -> guia para onboarding
    if not _perfil and not data.system_prompt:
        texto_lower = data.texto.lower()
        palavras_conteudo = ["roteiro", "vídeo", "video", "post", "conteúdo", "ideia", "trend", "viral", "tiktok", "youtube", "instagram", "reels", "shorts"]
        if any(p in texto_lower for p in palavras_conteudo):
            return {
                "ok": True,
                "resposta": (
                    "Oi! 👋 Antes de criar conteúdo incrível pra você, preciso te conhecer melhor.\n\n"
                    "Ainda não configurei seu perfil — sem isso vou gerar conteúdo genérico, e isso não é o que o Vortex faz.\n\n"
                    "**Configure seu perfil agora** para eu saber:\n"
                    "• Seu nicho de conteúdo\n"
                    "• Suas plataformas\n"
                    "• Seu público-alvo\n"
                    "• Seu tom de voz\n\n"
                    "Vai levar menos de 2 minutos e cada resposta que eu der vai ser 100% personalizada pra você. 🎯"
                ),
                "onboarding_necessario": True,
                "modelo_usado": "sistema",
                "complexidade": "baixa",
                "motivo_roteamento": "usuário novo — redirecionado para onboarding",
                "limite_diario": lim,
            }

    nivel = (data.nivel or "basico").lower()
    if nivel not in CHAT_NIVEIS:
        nivel = "basico"
    if nivel == "elite" and not plano_pago(uid):
        raise HTTPException(403, "O chat Elite \u00e9 exclusivo dos planos pagos. Fa\u00e7a upgrade para usar.")
    chave_preco = "chat_elite" if nivel == "elite" else "chat"
    custo = cobrar(uid, chave_preco)

    complexidade = classificar_tarefa(data.texto)
    config = selecionar_modelo_texto(complexidade)
    log_decisao(data.texto, complexidade, config)

    system = data.system_prompt if data.system_prompt else montar_system_vortex()

    msgs = list((data.historico or [])[-10:])
    msgs.append({"role": "user", "content": data.texto})

    try:
        resposta = None
        if nivel == "elite":
            try:
                resposta = await chamar_groq(msgs, system, CHAT_NIVEIS["elite"], max(config["max_tokens"], 1500))
                provedor = "groq/" + CHAT_NIVEIS["elite"]
            except Exception as e:
                print(f"[CHAT elite] modelo elite falhou ({e}) - usando cascata")
                diferenca = custo - calcular_custo("chat")
                if diferenca > 0:
                    creditar(uid, diferenca, motivo="ajuste_elite_indisponivel")
                    custo -= diferenca
        if resposta is None:
            resposta, provedor = await gerar_texto(
                msgs,
                system=system,
                max_tokens=config["max_tokens"],
                provedor_preferido=config["provedor"],
            )
    except Exception as e:
        print(f"[CHAT] erro ao gerar texto: {e}")
        estornar(uid, chave_preco, custo)
        raise HTTPException(502, f"Erro ao gerar resposta: {str(e)[:200]}")

    lim["usado"] += 1

    return {
        "ok": True,
        "resposta": resposta,
        "modelo_usado": provedor,
        "complexidade": complexidade.value,
        "motivo_roteamento": config["motivo"],
        "limite_diario": lim,
        "nivel": nivel,
        "saldo": get_saldo(uid),
    }


# ══════════════════════════════════════════════════════════════
# ROTA — TENDÊNCIAS
# ══════════════════════════════════════════════════════════════

@app.get("/tendencias")
async def tendencias(nicho: str = "", plataforma: str = ""):
    nicho_final = nicho or _perfil.get("nicho", "lifestyle")
    plats = _perfil.get("plataformas", [])
    plataforma_final = plataforma or (plats[0] if plats else "TikTok")

    dados_locais = get_tendencias(nicho_final, plataforma_final)

    if GROQ_API_KEY or GEMINI_API_KEY:
        try:
            contexto = montar_contexto_criador()
            prompt = (
                f"Liste 5 tendências REAIS, ESPECÍFICAS e ACIONÁVEIS para criadores de '{nicho_final}' "
                f"no {plataforma_final} em 2026. "
                + (f"Contexto do criador: {contexto}. " if contexto else "")
                + 'Responda APENAS um JSON: {"tendencias_2026": ["tendencia1", ...]}. '
                "Cada tendência deve ser uma ação concreta (ex: 'Série de vídeos POV com personagem fixo'). "
                "Seja específico para o nicho, não genérico."
            )
            txt, _ = await gerar_texto(
                [{"role": "user", "content": prompt}],
                max_tokens=400,
                provedor_preferido="groq",
            )
            txt = txt.strip()
            if txt.startswith("```"):
                txt = txt.split("```")[1].lstrip("json").strip()
            ia_data = json.loads(txt)
            dados_locais["tendencias_2026"] = ia_data.get("tendencias_2026", dados_locais["tendencias_2026"])
            dados_locais["fonte"] = "ia"
        except Exception as e:
            print(f"[Tendências IA] {e}")
            dados_locais["fonte"] = "local"
    else:
        dados_locais["fonte"] = "local"

    return {"ok": True, "tendencias": dados_locais}


# ══════════════════════════════════════════════════════════════
# ROTA — ROTEIRO
# ══════════════════════════════════════════════════════════════

@app.post("/gerar-roteiro")
async def gerar_roteiro(data: RoteiroIn, req: Request):
    uid = usuario_id_de(req)
    chave_preco = {"curto": "roteiro_curto", "medio": "roteiro_medio", "longo": "roteiro_longo"}.get(data.formato, "roteiro_curto")
    custo = cobrar(uid, chave_preco)
    plataforma_alvo = data.plataforma_alvo
    if not plataforma_alvo and _perfil.get("plataformas"):
        plataforma_alvo = _perfil["plataformas"][0]
    if not plataforma_alvo:
        plataforma_alvo = "TikTok"

    formatos = {
        "curto": f"vídeo curto de 30-60 segundos para {plataforma_alvo}",
        "medio": f"vídeo médio de 2-5 minutos para {plataforma_alvo}",
        "longo": f"vídeo longo de 10-20 minutos para {plataforma_alvo} (YouTube)",
    }
    fmt = formatos.get(data.formato, formatos["curto"])

    MAX_TOKENS_ROTEIRO = {"curto": 500, "medio": 900, "longo": 1800}
    max_tokens = MAX_TOKENS_ROTEIRO.get(data.formato, 500)
    provedor = "gemini" if data.formato == "longo" else "groq"

    system = (
        "Você é o Vortex, especialista em roteiros virais para redes sociais em 2026. "
        "Seja direto, criativo e gere roteiros prontos para gravar. "
        "Responda no idioma da pergunta."
    )

    contexto = montar_contexto_criador()
    nicho = _perfil.get("nicho", "")
    tom = _perfil.get("tom_de_voz", "")
    publico = _perfil.get("publico_alvo", "")

    ctx_line = f"[CRIADOR: {contexto}]\n" if contexto else ""

    prompt = (
        f"{ctx_line}"
        f"Roteiro sobre '{data.tema}' | {fmt}"
        + (f" | Nicho: {nicho}" if nicho else "")
        + (f" | Tom: {tom}" if tom else "")
        + (f" | Público: {publico}" if publico else "")
        + "\n\n🎣 HOOK\n📖 DESENVOLVIMENTO\n🎯 CTA\n💡 EDIÇÃO"
        + ("\n\n⚠️ Perfil não configurado — roteiro genérico. Configure em /onboarding." if not contexto else "")
    )

    try:
        roteiro, modelo = await gerar_texto(
            [{"role": "user", "content": prompt}],
            system=system,
            max_tokens=max_tokens,
            provedor_preferido=provedor,
        )
    except Exception as e:
        estornar(uid, chave_preco, custo)
        raise HTTPException(502, f"Erro ao gerar roteiro: {str(e)[:200]}")

    return {
        "ok": True,
        "roteiro": roteiro,
        "tema": data.tema,
        "formato": data.formato,
        "plataforma": plataforma_alvo,
        "modelo": modelo,
        "personalizado": bool(contexto),
        "saldo": get_saldo(uid),
    }


# ══════════════════════════════════════════════════════════════
# ROTA — ANALISAR VÍDEO
# ══════════════════════════════════════════════════════════════

@app.post("/analisar-video")
async def analisar_video(data: AnalisarIn, req: Request):
    uid = usuario_id_de(req)
    if data.tipo == "url" and not data.url:
        raise HTTPException(400, "URL não fornecida")
    if data.tipo == "descricao" and not data.descricao:
        raise HTTPException(400, "Descrição não fornecida")

    custo = cobrar(uid, "analise_perfil")
    conteudo = f"URL do vídeo: {data.url}" if data.tipo == "url" else f"Descrição: {data.descricao}"
    contexto = montar_contexto_criador()

    system = montar_system_vortex(
        extra="Você é analista expert em performance de vídeos para redes sociais em 2026. "
              "Dê insights acionáveis e específicos, não genéricos."
    )

    prompt = (
        f"Analise este vídeo:\n{conteudo}\n"
        + (f"\nContexto do criador para comparação: {contexto}" if contexto else "")
        + "\n\nInclua:\n"
        "📊 PONTUAÇÃO GERAL (0-10) com justificativa\n"
        "✅ PONTOS FORTES (seja específico)\n"
        "⚠️ PONTOS FRACOS (seja específico)\n"
        "🚀 3 MELHORIAS IMEDIATAS (ações concretas)\n"
        "🎯 POTENCIAL VIRAL (baixo/médio/alto + motivo)\n"
        "💡 DICA BÔNUS 2026 (tendência específica do nicho)"
    )

    try:
        analise, modelo = await gerar_texto(
            [{"role": "user", "content": prompt}],
            system=system,
            max_tokens=1000,
            provedor_preferido="groq",
        )
    except Exception as e:
        estornar(uid, "analise_perfil", custo)
        raise HTTPException(502, f"Erro ao analisar: {str(e)[:200]}")

    return {"ok": True, "analise": analise, "modelo": modelo, "saldo": get_saldo(uid)}


# ══════════════════════════════════════════════════════════════
# ROTAS — IMAGEM E VÍDEO
# ══════════════════════════════════════════════════════════════

@app.post("/gerar-imagem")
async def gerar_imagem(request: ImageRequest, req: Request):
    uid = usuario_id_de(req)
    custo = cobrar(uid, "gerar_imagem")
    try:
        config = selecionar_modelo_imagem(request.estilo)
        print(f"[VORTEX IMAGEM] {config['motivo']}")
        url = await gerar_imagem_wavespeed(
            prompt=request.prompt,
            modelo=config["modelo"],
            width=request.width or 1024,
            height=request.height or 1024,
        )
    except Exception as e:
        print(f"[IMAGEM] erro: {type(e).__name__}: {e}")
        estornar(uid, "gerar_imagem", custo)
        raise HTTPException(502, f"Erro ao gerar imagem: {str(e)[:200]}")
    return {
        "ok": True,
        "imagem": url,
        "modelo": config["modelo"],
        "provedor": "wavespeed",
        "saldo": get_saldo(uid),
    }


# ── IMAGEM GRÁTIS (HuggingFace → Gemini → Pollinations) ───────
import os as _os_img
import base64 as _b64_img
import urllib.parse as _urlp_img
import httpx as _httpx_img


async def gerar_imagem_gemini(prompt: str) -> str:
    key = GEMINI_API_KEY or _os_img.getenv("GEMINI_API_KEY", "")
    if not key:
        raise HTTPException(500, "GEMINI_API_KEY não configurada")
    async with _httpx_img.AsyncClient(timeout=_httpx_img.Timeout(60.0)) as client:
        r = await client.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-preview-image-generation:generateContent?key={key}",
            headers={"Content-Type": "application/json"},
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"responseModalities": ["IMAGE", "TEXT"]},
            },
        )
        if not r.is_success:
            raise HTTPException(502, f"Gemini erro {r.status_code}: {r.text[:200]}")
        d = r.json()
        for part in d.get("candidates", [{}])[0].get("content", {}).get("parts", []):
            if part.get("inlineData"):
                mime = part["inlineData"].get("mimeType", "image/jpeg")
                return f"data:{mime};base64,{part['inlineData']['data']}"
        raise HTTPException(502, f"Gemini sem imagem na resposta: {str(d)[:200]}")


async def gerar_imagem_hf(prompt: str) -> str:
    key = _os_img.getenv("HF_API_KEY", "")
    if not key:
        raise HTTPException(500, "HF_API_KEY não configurada")
    modelos = [
        "black-forest-labs/FLUX.1-schnell",
        "stabilityai/stable-diffusion-xl-base-1.0",
        "ByteDance/SDXL-Lightning",
    ]
    async with _httpx_img.AsyncClient(timeout=_httpx_img.Timeout(120.0)) as client:
        for modelo in modelos:
            try:
                r = await client.post(
                    f"https://router.huggingface.co/hf-inference/models/{modelo}",
                    headers={"Authorization": f"Bearer {key}"},
                    json={"inputs": prompt},
                )
                if r.is_success and r.headers.get("content-type", "").startswith("image"):
                    img = _b64_img.b64encode(r.content).decode()
                    print(f"[HF IMG] ✅ {modelo}")
                    return f"data:image/jpeg;base64,{img}"
                print(f"[HF IMG] {modelo}: {r.status_code} {r.text[:80]}")
            except Exception as e:
                print(f"[HF IMG] {modelo} erro: {e}")
    raise HTTPException(502, "HuggingFace imagem indisponível")


def gerar_imagem_pollinations_url(prompt: str) -> str:
    p = _urlp_img.quote(prompt[:500])
    seed = abs(hash(prompt)) % 99999
    return (f"https://image.pollinations.ai/prompt/{p}"
            f"?width=1280&height=1280&model=flux&nologo=true&enhance=true&seed={seed}")


@app.post("/gerar-imagem-free")
async def gerar_imagem_free(request: ImageRequest, req: Request):
    prompt_en = request.prompt + ", highly detailed, cinematic, 8k uhd, professional photography"
    modelo_req = (getattr(request, "modelo", None) or "pollinations").strip()
    print(f"[IMG-FREE] modelo={modelo_req}")

    def _ok(url, nome):
        return {"ok": True, "imagem": url, "modelo": nome, "prompt_en": prompt_en}

    aviso = ""
    if modelo_req == "gemini":
        try:
            return _ok(await gerar_imagem_gemini(prompt_en), "✨ Gemini")
        except Exception as e:
            print(f"[Gemini] falhou: {e}")
            aviso = " (Gemini falhou, usei Pollinations)"
    elif modelo_req == "hf_flux":
        try:
            return _ok(await gerar_imagem_hf(prompt_en), "🤗 FLUX Schnell HF")
        except Exception as e:
            print(f"[HF] falhou: {e}")
            aviso = " (HuggingFace falhou, usei Pollinations)"

    return _ok(gerar_imagem_pollinations_url(prompt_en), "🌸 Pollinations" + aviso)

# ── VOZ GRÁTIS (edge-tts) ─────────────────────────────────────
import base64 as _b64_voz
from pydantic import BaseModel as _BM_voz
from typing import Optional as _Opt_voz


class VoiceRequest(_BM_voz):
    texto: str
    voz_id: _Opt_voz[str] = "pt-BR-FranciscaNeural"
    modelo: _Opt_voz[str] = ""


async def gerar_voz_edge(texto: str, voz: str) -> str:
    import edge_tts
    com = edge_tts.Communicate(texto, voz)
    audio = b""
    async for chunk in com.stream():
        if chunk["type"] == "audio":
            audio += chunk["data"]
    if not audio:
        raise HTTPException(502, "edge-tts não retornou áudio")
    return "data:audio/mpeg;base64," + _b64_voz.b64encode(audio).decode()


@app.post("/gerar-voz")
async def gerar_voz(request: VoiceRequest, req: Request):
    uid = usuario_id_de(req)
    chars = len(request.texto)
    custo = 0  # edge-tts é grátis

    if get_saldo(uid) < custo:
        raise HTTPException(402, f"Créditos insuficientes. Precisa de {custo}.")

    voz = request.voz_id if (request.voz_id or "").endswith("Neural") else "pt-BR-FranciscaNeural"

    try:
        audio_url = await gerar_voz_edge(request.texto, voz)
    except HTTPException:
        raise
    except Exception as e:
        print(f"[VOZ] erro: {type(e).__name__}: {e}")
        raise HTTPException(502, f"Erro ao gerar voz: {str(e)[:200]}")

    custo > 0 and debitar_creditos(uid, custo, "gerar_voz")
    return {
        "ok": True,
        "audio_url": audio_url,
        "modelo": f"edge-tts {voz}",
        "chars": chars,
        "creditos_debitados": custo,
        "saldo": get_saldo(uid),
    }


@app.get("/modelos-video")
async def listar_modelos():
    return {"modelos": [
        {"id": "wan-t2v",         "nome": "WaveSpeed WAN — Texto para Vídeo",       "preco_por_seg": 0.08, "tipo": "t2v"},
        {"id": "wan-t2v-premium", "nome": "WaveSpeed WAN — Texto para Vídeo (HD)",  "preco_por_seg": 0.10, "tipo": "t2v"},
        {"id": "wan-i2v",         "nome": "WaveSpeed WAN — Imagem para Vídeo 720p", "preco_por_seg": 0.12, "tipo": "i2v"},
    ]}


@app.post("/gerar-video")
async def gerar_video(request: VideoRequest, req: Request):
    uid = usuario_id_de(req)
    duracao = min(max(request.duracao or 5, 1), 10)
    custo = cobrar(uid, "gerar_video", duracao=duracao)
    print(f"[VIDEO] fal.ai | {duracao}s | {request.resolucao or '720p'}")
    try:
        url = await gerar_video_fal(
            prompt=request.prompt,
            duracao=duracao,
            resolucao=request.resolucao or "720p",
            ratio=request.ratio or "16:9",
            negative_prompt=request.negative_prompt or "",
            image_url=request.image_url or "",
        )
    except Exception as e:
        print(f"[VIDEO] erro: {type(e).__name__}: {e}")
        estornar(uid, "gerar_video", custo)
        raise HTTPException(502, f"Erro ao gerar video: {str(e)[:200]}")
    return {
        "ok": True,
        "video_url": url,
        "modelo": os.getenv("FAL_VIDEO_MODEL", "") or FAL_MODELO_PADRAO,
        "provedor": "fal.ai",
        "tipo": request.tipo,
        "saldo": get_saldo(uid),
    }


# ══════════════════════════════════════════════════════════════
# ROTA — FEEDBACK
# ══════════════════════════════════════════════════════════════

@app.post("/feedback")
def feedback(data: FeedbackIn):
    _feedbacks.append({**data.dict(), "ts": datetime.now().isoformat()})
    return {"ok": True}


@app.get("/feedback")
def get_feedbacks():
    total = len(_feedbacks)
    pos = sum(1 for f in _feedbacks if f["tipo"] == "positivo")
    return {"total": total, "positivos": pos, "negativos": total - pos}


# ══════════════════════════════════════════════════════════════
# ROTA — ANÁLISE DE PERFIL DE REDES SOCIAIS
# ══════════════════════════════════════════════════════════════

@app.post("/analisar-perfil")
async def analisar_perfil(data: AnalisarPerfilIn, req: Request):
    uid = usuario_id_de(req)
    rede = data.rede.lower()
    perfil = data.perfil.strip().lstrip("@").split("/")[-1]

    if not perfil:
        raise HTTPException(400, "Perfil não informado.")

    handlers = {
        "instagram": _analisar_instagram,
        "tiktok":    _analisar_tiktok,
        "youtube":   _analisar_youtube,
        "twitter":   _analisar_twitter,
    }

    handler = handlers.get(rede)
    if not handler:
        raise HTTPException(400, f"Rede '{rede}' não suportada. Use: instagram, tiktok, youtube, twitter.")

    custo = cobrar(uid, "analise_perfil")
    try:
        resultado = await handler(perfil)
    except HTTPException:
        estornar(uid, "analise_perfil", custo)
        raise
    except Exception as e:
        estornar(uid, "analise_perfil", custo)
        raise HTTPException(502, f"Erro ao buscar dados: {str(e)}")

    if GROQ_API_KEY or GEMINI_API_KEY:
        try:
            contexto = montar_contexto_criador()
            prompt_ia = (
                f"Dados de {rede} do @{perfil}: "
                f"Seguidores: {resultado.get('seguidores')}, "
                f"Engajamento: {resultado.get('engajamento')}, "
                f"Posts: {resultado.get('posts', resultado.get('videos', 'N/A'))}. "
                + (f"Perfil do criador: {contexto}. " if contexto else "")
                + "Dê 3 recomendações PRÁTICAS e ESPECÍFICAS para crescer nessa plataforma em 2026. "
                "Seja direto, máximo 3 linhas por recomendação. Baseie no nicho e dados reais."
            )
            recomendacao, _ = await gerar_texto(
                [{"role": "user", "content": prompt_ia}],
                system=montar_system_vortex(extra="Você é estrategista de crescimento orgânico em redes sociais."),
                max_tokens=300,
                provedor_preferido="groq",
            )
            resultado["recomendacao_ia"] = recomendacao
        except Exception as e:
            print(f"[Análise Perfil IA] {e}")

    return {"ok": True, "rede": rede, "perfil": perfil, **resultado}


async def _analisar_instagram(perfil: str) -> dict:
    if not RAPIDAPI_KEY:
        raise HTTPException(500, "RAPIDAPI_KEY não configurada no .env")
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.get(
            "https://instagram-scraper-api2.p.rapidapi.com/v1/info",
            headers={"x-rapidapi-key": RAPIDAPI_KEY, "x-rapidapi-host": "instagram-scraper-api2.p.rapidapi.com"},
            params={"username_or_id_or_url": perfil},
        )
        r.raise_for_status()
        data = r.json().get("data", {})
    seg = data.get("follower_count", 0)
    return {
        "seguidores":  formatar_numero(seg),
        "seguindo":    formatar_numero(data.get("following_count", 0)),
        "posts":       str(data.get("media_count", 0)),
        "engajamento": "Calculando...",
        "verificado":  data.get("is_verified", False),
        "bio":         (data.get("biography", "") or "")[:120],
    }


async def _analisar_tiktok(perfil: str) -> dict:
    if not RAPIDAPI_KEY:
        raise HTTPException(500, "RAPIDAPI_KEY não configurada no .env")
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.get(
            "https://tiktok-api23.p.rapidapi.com/api/user/info",
            headers={"x-rapidapi-key": RAPIDAPI_KEY, "x-rapidapi-host": "tiktok-api23.p.rapidapi.com"},
            params={"uniqueId": perfil},
        )
        r.raise_for_status()
        info  = r.json().get("userInfo", {})
        stats = info.get("stats", {})
        user  = info.get("user", {})
    seg = stats.get("followerCount", 0)
    cur = stats.get("heartCount", 0)
    return {
        "seguidores":  formatar_numero(seg),
        "curtidas":    formatar_numero(cur),
        "videos":      str(stats.get("videoCount", 0)),
        "engajamento": f"{round((cur / max(seg, 1)) * 100, 1)}%" if seg else "N/A",
        "verificado":  user.get("verified", False),
    }


async def _analisar_youtube(perfil: str) -> dict:
    if not YOUTUBE_KEY:
        raise HTTPException(500, "YOUTUBE_KEY não configurada no .env")
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.get(
            "https://www.googleapis.com/youtube/v3/search",
            params={"part": "snippet", "q": perfil, "type": "channel", "key": YOUTUBE_KEY},
        )
        r.raise_for_status()
        items = r.json().get("items", [])
    if not items:
        raise HTTPException(404, "Canal não encontrado.")
    channel_id = items[0]["id"]["channelId"]
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.get(
            "https://www.googleapis.com/youtube/v3/channels",
            params={"part": "statistics,snippet", "id": channel_id, "key": YOUTUBE_KEY},
        )
        r.raise_for_status()
        canal = r.json()["items"][0]
    stats   = canal["statistics"]
    snippet = canal["snippet"]
    return {
        "seguidores":  formatar_numero(int(stats.get("subscriberCount", 0))),
        "views_total": formatar_numero(int(stats.get("viewCount", 0))),
        "videos":      str(stats.get("videoCount", 0)),
        "engajamento": "Dados ao vivo",
        "descricao":   (snippet.get("description", "") or "")[:120],
    }


async def _analisar_twitter(perfil: str) -> dict:
    if not RAPIDAPI_KEY:
        raise HTTPException(500, "RAPIDAPI_KEY não configurada no .env")
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.get(
            "https://twitter-api45.p.rapidapi.com/screenname.php",
            headers={"x-rapidapi-key": RAPIDAPI_KEY, "x-rapidapi-host": "twitter-api45.p.rapidapi.com"},
            params={"screenname": perfil},
        )
        r.raise_for_status()
        data = r.json()
    return {
        "seguidores":  formatar_numero(data.get("followers_count", 0)),
        "seguindo":    formatar_numero(data.get("friends_count", 0)),
        "tweets":      formatar_numero(data.get("statuses_count", 0)),
        "engajamento": "Dados ao vivo",
        "verificado":  data.get("verified", False),
    }


# ══════════════════════════════════════════════════════════════
# ROTAS — PAGAMENTOS (Mercado Pago)
# ══════════════════════════════════════════════════════════════

@app.get("/creditos/saldo")
def creditos_saldo(req: Request):
    uid = usuario_id_de(req)
    saldo = get_saldo(uid)
    user = get_usuario(uid)
    plano = PLANOS.get(user["plano"], PLANOS["free"])
    pago = user["plano"] != "free"
    return {
        "ok": True,
        "usuario_id": uid,
        "saldo": saldo,
        "plano": user["plano"],
        "plano_nome": plano["nome"],
        "plano_pago": pago,
        "chat_niveis": ["basico", "elite"] if pago else ["basico"],
        "limites_diarios": plano["limites_diarios"],
        "limites_usados": user.get("limites_usados", {}),
    }


@app.get("/creditos/planos")
def creditos_planos():
    return {"ok": True, "planos": PLANOS, "precos": PRECOS}


@app.get("/creditos/historico")
def creditos_historico(req: Request):
    return {"ok": True, "historico": historico_creditos(usuario_id_de(req))}


@app.post("/pagamento/criar")
async def criar_pagamento(request: PagamentoRequest, req: Request):
    if not MP_ACCESS_TOKEN:
        raise HTTPException(500, "MP_ACCESS_TOKEN nao configurado.")
    uid = usuario_id_de(req)
    plano = PLANOS.get(request.pacote_id)
    if not plano or plano.get("preco_brl", 0) <= 0:
        validos = ", ".join(k2 for k2, v in PLANOS.items() if v.get("preco_brl", 0) > 0)
        raise HTTPException(400, "Plano invalido. Use um destes: " + validos)
    try:
        import mercadopago
        mp = mercadopago.SDK(MP_ACCESS_TOKEN)
    except ImportError:
        raise HTTPException(500, "Instale: python -m pip install mercadopago")

    titulo = f"Vortex {plano['nome']} {plano.get('periodo', '')}".strip()
    preference_data = {
        "items": [{"title": titulo, "quantity": 1, "unit_price": float(plano["preco_brl"]), "currency_id": "BRL"}],
        "back_urls": {
            "success": f"{VORTEX_URL}/creditos/sucesso",
            "failure": f"{VORTEX_URL}/creditos",
            "pending": f"{VORTEX_URL}/creditos",
        },
        "auto_return": "approved",
        "external_reference": f"{uid}|{request.pacote_id}",
    }
    if BACKEND_URL:
        preference_data["notification_url"] = f"{BACKEND_URL.rstrip('/')}/pagamento/webhook"

    result = mp.preference().create(preference_data)
    if result["status"] != 201:
        raise HTTPException(502, f"Mercado Pago erro: {result}")
    preference = result["response"]
    checkout_url = preference.get("sandbox_init_point") or preference.get("init_point")
    return {"checkout_url": checkout_url, "preference_id": preference["id"]}


@app.post("/pagamento/webhook")
async def webhook_pagamento(request: Request):
    try:
        body = await request.json()
    except Exception:
        body = {}
    q = request.query_params
    tipo = body.get("type") or body.get("topic") or q.get("type") or q.get("topic")
    pagamento_id = (body.get("data") or {}).get("id") or q.get("data.id") or q.get("id")
    print("WEBHOOK MP:", tipo, pagamento_id)
    if tipo != "payment" or not pagamento_id:
        return {"ok": True}
    if not MP_ACCESS_TOKEN:
        raise HTTPException(500, "MP_ACCESS_TOKEN nao configurado.")
    try:
        import mercadopago
        mp = mercadopago.SDK(MP_ACCESS_TOKEN)
        r = mp.payment().get(str(pagamento_id))
    except Exception as e:
        print(f"[WEBHOOK] erro ao consultar pagamento: {e}")
        raise HTTPException(500, "Erro ao consultar pagamento.")
    if r.get("status") != 200:
        raise HTTPException(502, "Pagamento nao encontrado no Mercado Pago.")
    pg = r["response"]
    if pg.get("status") != "approved":
        return {"ok": True, "ignorado": pg.get("status")}
    ref = pg.get("external_reference") or ""
    if "|" not in ref:
        return {"ok": True, "ignorado": "sem referencia"}
    uid, plano_id = ref.split("|", 1)
    plano = PLANOS.get(plano_id)
    if not plano:
        return {"ok": True, "ignorado": "plano desconhecido"}
    pago = float(pg.get("transaction_amount") or 0)
    if pago + 0.01 < float(plano["preco_brl"]):
        print(f"[WEBHOOK] valor pago {pago} menor que o plano {plano['preco_brl']} - ignorado")
        return {"ok": True, "ignorado": "valor menor que o plano"}
    processados = _cred._data.setdefault("pagamentos_processados", {})
    chave = str(pagamento_id)
    if chave in processados:
        return {"ok": True, "ja_processado": True}
    processados[chave] = {"usuario": uid, "plano": plano_id, "ts": datetime.now().isoformat()}
    _cred._save_data(_cred._data)
    try:
        qtd = plano["creditos"] + plano.get("bonus", 0)
        creditar(uid, qtd, motivo="compra", plano_id=plano_id)
    except Exception as e:
        processados.pop(chave, None)
        _cred._save_data(_cred._data)
        print(f"[WEBHOOK] erro ao creditar: {e}")
        raise HTTPException(500, "Erro ao creditar.")
    return {"ok": True, "creditado": qtd, "usuario": uid, "plano": plano_id}


# ══════════════════════════════════════════════════════════════
# MAIN
# ══════════════════════════════════════════════════════════════

if __name__ == "__main__":
    import uvicorn
    print("\n" + "═" * 60)
    print("  ⚡ VORTEX AI Backend v4.0 — http://127.0.0.1:8082")
    print("═" * 60)
    print(f"  Groq         {'✅ configurado' if GROQ_API_KEY    else '❌ falta GROQ_API_KEY'}")
    print(f"  Gemini       {'✅ configurado' if GEMINI_API_KEY  else '❌ falta GEMINI_API_KEY'}")
    print(f"  WaveSpeedAI  {'✅ configurado' if WAVESPEED_KEY   else '⚠  opcional (WAVESPEED_KEY)'}")
    print(f"  RapidAPI     {'✅ configurado' if RAPIDAPI_KEY    else '⚠  opcional (análise perfil)'}")
    print(f"  YouTube API  {'✅ configurado' if YOUTUBE_KEY     else '⚠  opcional (análise YouTube)'}")
    print(f"  Mercado Pago {'✅ configurado' if MP_ACCESS_TOKEN else '⚠  opcional (pagamentos)'}")
    print(f"  fal.ai       {'OK configurado (video)' if fal_configurado() else 'FALTA FAL_KEY (video)'}")
    print(f"  Ollama local URL={OLLAMA_URL} | Modelo={OLLAMA_MODEL}")
    print("═" * 60 + "\n")
    uvicorn.run(app, host="127.0.0.1", port=8082, reload=False)









