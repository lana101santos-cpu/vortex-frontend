"""
VORTEX AI — Sistema de Créditos v5.1
Planos: Free, Pro, Ultra (Mensal, Anual, Lifetime)
Proteção anti-prejuízo + Rate limits
"""

from datetime import datetime, timedelta
from typing import Optional

# ══════════════════════════════════════════════════════════════
# PLANOS E PREÇOS (USD → convertidos automaticamente)
# ══════════════════════════════════════════════════════════════

# Cotação BRL (atualizar mensalmente)
USD_TO_BRL = 5.20

PLANOS = {
    # ── FREE ──────────────────────────────────────────────────
    "free": {
        "nome": "Free",
        "creditos": 20,
        "preco_usd": 0,
        "preco_brl": 0,
        "limites_diarios": {
            "chat": 10,
            "roteiro": 3,
            "analise": 1,
            "imagem": 2,
            "video": 0,
            "voz": 2,
            "tendencias": 2,
        },
        "recursos": [
            "20 créditos grátis",
            "Chat básico",
            "Roteiros curtos",
            "2 imagens/dia",
            "Sem vídeos",
            "Suporte comunidade",
        ],
    },
    
    # ── PRO MENSAL ────────────────────────────────────────────
    "pro_mensal": {
        "nome": "Pro",
        "periodo": "Mensal",
        "creditos": 500,
        "bonus": 50,
        "preco_usd": 9.99,
        "preco_brl": 9.99 * USD_TO_BRL,
        "limites_diarios": {
            "chat": 50,
            "roteiro": 15,
            "analise": 5,
            "imagem": 10,
            "video": 2,
            "voz": 10,
            "tendencias": 10,
        },
        "recursos": [
            "500 + 50 créditos bônus",
            "Chat ilimitado",
            "CLOUDO MODELO",
            "10 imagens/dia",
            "2 vídeos/dia",
            "Análise de perfil",
            "Suporte prioritário",
        ],
    },
    
    # ── PRO ANUAL ─────────────────────────────────────────────
    "pro_anual": {
        "nome": "Pro",
        "periodo": "Anual",
        "creditos": 6500,  # 500×12 + 500 bônus
        "bonus": 500,
        "preco_usd": 99.99,  # 2 meses grátis
        "preco_brl": 99.99 * USD_TO_BRL,
        "economia_usd": 19.89,  # vs mensal
        "limites_diarios": {
            "chat": 50,
            "roteiro": 15,
            "analise": 5,
            "imagem": 10,
            "video": 2,
            "voz": 10,
            "tendencias": 10,
        },
        "recursos": [
            "6.500 créditos (+500 bônus)",
            "Economize $19.89/ano",
            "2 meses grátis",
            "Todos recursos Pro",
        ],
    },
    
    # ── ULTRA MENSAL ──────────────────────────────────────────
    "ultra_mensal": {
        "nome": "Ultra",
        "periodo": "Mensal",
        "creditos": 2000,
        "bonus": 300,
        "preco_usd": 29.99,
        "preco_brl": 29.99 * USD_TO_BRL,
        "limites_diarios": {
            "chat": -1,  # ilimitado
            "roteiro": -1,
            "analise": 20,
            "imagem": 30,
            "video": 10,
            "voz": 30,
            "tendencias": -1,
        },
        "recursos": [
            "2.000 + 300 créditos bônus",
            "Tudo ilimitado",
            "30 imagens/dia",
            "10 vídeos/dia",
            "API access",
            "Suporte VIP 24/7",
            "Prioridade na fila",
        ],
    },
    
    # ── ULTRA ANUAL ───────────────────────────────────────────
    "ultra_anual": {
        "nome": "Ultra",
        "periodo": "Anual",
        "creditos": 26000,  # 2000×12 + 2000 bônus
        "bonus": 2000,
        "preco_usd": 299.99,  # 3 meses grátis
        "preco_brl": 299.99 * USD_TO_BRL,
        "economia_usd": 59.89,
        "limites_diarios": {
            "chat": -1,
            "roteiro": -1,
            "analise": 20,
            "imagem": 30,
            "video": 10,
            "voz": 30,
            "tendencias": -1,
        },
        "recursos": [
            "26.000 créditos (+2.000 bônus)",
            "Economize $59.89/ano",
            "3 meses grátis",
            "Todos recursos Ultra",
        ],
    },
    
    # ── ELITE LIFETIME ────────────────────────────────────────
    "elite_lifetime": {
        "nome": "Elite",
        "periodo": "Lifetime",
        "creditos": 100000,  # recarga automática
        "bonus": 10000,
        "preco_usd": 999.99,
        "preco_brl": 999.99 * USD_TO_BRL,
        "recarga_mensal": 5000,  # recebe 5k créditos todo mês pra sempre
        "limites_diarios": {
            "chat": -1,
            "roteiro": -1,
            "analise": -1,
            "imagem": -1,
            "video": -1,
            "voz": -1,
            "tendencias": -1,
        },
        "recursos": [
            "100.000 créditos iniciais",
            "+5.000 créditos MENSAIS pra sempre",
            "SEM limites",
            "Acesso vitalício",
            "API ilimitada",
            "Suporte VIP dedicado",
            "Early access features",
            "Badge Elite no perfil",
        ],
    },
}


# ══════════════════════════════════════════════════════════════
# PREÇOS POR OPERAÇÃO (ajustados pra LUCRO)
# ══════════════════════════════════════════════════════════════

PRECOS = {
    "chat": 1,
    "roteiro_curto": 2,
    "roteiro_medio": 3,
    "roteiro_longo": 5,
    "analise_perfil": 4,  # ← Ajustado (era 2, dava prejuízo)
    "tendencias": 4,       # ← Ajustado
    "gerar_imagem": 8,     # ← Ajustado (era 5)
    "gerar_video": 15,     # ← Ajustado por segundo (era 10)
    "gerar_voz": 4,        # ← Por 1000 chars
}

# Custos reais em USD (para cálculo de margem)
CUSTOS_REAIS_USD = {
    "chat": 0,           # Groq grátis
    "roteiro": 0,        # Groq grátis
    "analise_perfil": 0.10,  # RapidAPI
    "tendencias": 0.15,      # RapidAPI
    "gerar_imagem": 0.07,    # Leonardo
    "gerar_video": 0.50,     # Runway por segundo
    "gerar_voz": 0.02,       # ElevenLabs por 1000 chars
}


# ══════════════════════════════════════════════════════════════
# ESTADO EM MEMÓRIA (produção: use PostgreSQL)
# ══════════════════════════════════════════════════════════════

_usuarios: dict = {}  # {usuario_id: {plano, saldo, limites_usados, etc}}
_historico: dict = {}  # {usuario_id: [transacoes]}
_rate_limits: dict = {}  # {usuario_id: {operacao: [timestamps]}}


def get_usuario(usuario_id: str) -> dict:
    """Retorna dados do usuário. Cria se não existir."""
    if usuario_id not in _usuarios:
        _usuarios[usuario_id] = {
            "plano": "free",
            "saldo": PLANOS["free"]["creditos"],
            "limites_usados": {},
            "data_criacao": datetime.now().isoformat(),
            "ultima_recarga_elite": None,
        }
        _historico[usuario_id] = [{
            "tipo": "bonus_boas_vindas",
            "quantidade": PLANOS["free"]["creditos"],
            "timestamp": datetime.now().isoformat(),
        }]
    return _usuarios[usuario_id]


def get_saldo(usuario_id: str) -> int:
    """Retorna saldo atual do usuário."""
    user = get_usuario(usuario_id)
    
    # Elite: recarga automática mensal
    if user["plano"] == "elite_lifetime":
        ultima = user.get("ultima_recarga_elite")
        if not ultima or (datetime.now() - datetime.fromisoformat(ultima)) > timedelta(days=30):
            recarga = PLANOS["elite_lifetime"]["recarga_mensal"]
            user["saldo"] += recarga
            user["ultima_recarga_elite"] = datetime.now().isoformat()
            _historico[usuario_id].append({
                "tipo": "recarga_elite_mensal",
                "quantidade": recarga,
                "timestamp": datetime.now().isoformat(),
            })
            print(f"[ELITE] {usuario_id} recebeu {recarga} créditos (recarga mensal)")
    
    return user["saldo"]


def verificar_saldo(usuario_id: str, quantidade: int) -> int:
    """Verifica se o usuário tem saldo suficiente."""
    return get_saldo(usuario_id)


def verificar_limite_diario(usuario_id: str, operacao: str) -> bool:
    """
    Verifica se o usuário ainda tem limite diário para a operação.
    Retorna True se pode fazer, False se atingiu limite.
    """
    user = get_usuario(usuario_id)
    plano_config = PLANOS.get(user["plano"], PLANOS["free"])
    limite = plano_config["limites_diarios"].get(operacao, 0)
    
    # -1 = ilimitado
    if limite == -1:
        return True
    
    # Reseta limites diários se mudou o dia
    hoje = datetime.now().date().isoformat()
    if user.get("ultimo_reset_limites") != hoje:
        user["limites_usados"] = {}
        user["ultimo_reset_limites"] = hoje
    
    usado = user["limites_usados"].get(operacao, 0)
    return usado < limite


def incrementar_limite_diario(usuario_id: str, operacao: str):
    """Incrementa contador de uso diário."""
    user = get_usuario(usuario_id)
    hoje = datetime.now().date().isoformat()
    
    if user.get("ultimo_reset_limites") != hoje:
        user["limites_usados"] = {}
        user["ultimo_reset_limites"] = hoje
    
    user["limites_usados"][operacao] = user["limites_usados"].get(operacao, 0) + 1


def checar_rate_limit(usuario_id: str, operacao: str, max_por_minuto: int = 10) -> bool:
    """
    Rate limit: máximo X operações por minuto.
    Retorna True se pode fazer, False se ultrapassou.
    """
    agora = datetime.now()
    
    if usuario_id not in _rate_limits:
        _rate_limits[usuario_id] = {}
    if operacao not in _rate_limits[usuario_id]:
        _rate_limits[usuario_id][operacao] = []
    
    # Remove timestamps antigos (>1 minuto)
    _rate_limits[usuario_id][operacao] = [
        t for t in _rate_limits[usuario_id][operacao]
        if agora - t < timedelta(minutes=1)
    ]
    
    # Verifica limite
    if len(_rate_limits[usuario_id][operacao]) >= max_por_minuto:
        return False
    
    # Adiciona timestamp
    _rate_limits[usuario_id][operacao].append(agora)
    return True


def debitar_creditos(usuario_id: str, quantidade: int, operacao: str) -> int:
    """
    Debita créditos do usuário.
    Retorna novo saldo.
    """
    user = get_usuario(usuario_id)
    saldo_anterior = user["saldo"]
    novo_saldo = saldo_anterior - quantidade

    if novo_saldo < 0:
        raise ValueError(f"Saldo insuficiente. Tem {saldo_anterior}, precisa de {quantidade}.")

    user["saldo"] = novo_saldo

    # Registra no histórico
    if usuario_id not in _historico:
        _historico[usuario_id] = []

    _historico[usuario_id].append({
        "tipo": "debito",
        "operacao": operacao,
        "quantidade": quantidade,
        "saldo_anterior": saldo_anterior,
        "saldo_novo": novo_saldo,
        "timestamp": datetime.now().isoformat(),
    })

    print(f"[CRÉDITOS] {usuario_id} — {operacao} (-{quantidade}) → saldo: {novo_saldo}")
    return novo_saldo


def creditar(usuario_id: str, quantidade: int, motivo: str = "compra", plano_id: str = None) -> int:
    """
    Adiciona créditos ao usuário (após compra).
    Atualiza plano se fornecido.
    """
    user = get_usuario(usuario_id)
    saldo_anterior = user["saldo"]
    novo_saldo = saldo_anterior + quantidade

    user["saldo"] = novo_saldo
    
    # Atualiza plano se fornecido
    if plano_id and plano_id in PLANOS:
        user["plano"] = plano_id

    if usuario_id not in _historico:
        _historico[usuario_id] = []

    _historico[usuario_id].append({
        "tipo": "credito",
        "operacao": motivo,
        "quantidade": quantidade,
        "saldo_anterior": saldo_anterior,
        "saldo_novo": novo_saldo,
        "plano": plano_id,
        "timestamp": datetime.now().isoformat(),
    })

    print(f"[CRÉDITOS] {usuario_id} — {motivo} (+{quantidade}) → saldo: {novo_saldo} | plano: {plano_id}")
    return novo_saldo


def historico_creditos(usuario_id: str, limite: int = 50) -> list:
    """Retorna histórico de transações do usuário."""
    if usuario_id not in _historico:
        return []
    return _historico[usuario_id][-limite:]


def calcular_custo(operacao: str, **kwargs) -> int:
    """
    Calcula custo em créditos de uma operação.
    """
    if operacao in PRECOS:
        base = PRECOS[operacao]
        
        if operacao == "gerar_video":
            duracao = kwargs.get("duracao", 5)
            return base * duracao
        
        if operacao == "gerar_voz":
            chars = kwargs.get("chars", 1000)
            return max(1, (chars // 1000) * base)
        
        return base
    
    return 1


def calcular_margem_lucro(operacao: str, creditos_cobrados: int, **kwargs) -> dict:
    """
    Calcula margem de lucro de uma operação.
    Retorna: {custo_usd, receita_usd, lucro_usd, margem_pct}
    """
    # Custo real
    if operacao == "gerar_video":
        duracao = kwargs.get("duracao", 5)
        custo_usd = CUSTOS_REAIS_USD.get("gerar_video", 0) * duracao
    elif operacao == "gerar_voz":
        chars = kwargs.get("chars", 1000)
        custo_usd = CUSTOS_REAIS_USD.get("gerar_voz", 0) * (chars / 1000)
    else:
        custo_usd = CUSTOS_REAIS_USD.get(operacao, 0)
    
    # Receita (assumindo Pro Mensal como base: $9.99 / 500 créditos)
    valor_credito_usd = 9.99 / 500  # $0.01998 por crédito
    receita_usd = creditos_cobrados * valor_credito_usd
    
    # Lucro
    lucro_usd = receita_usd - custo_usd
    margem_pct = (lucro_usd / receita_usd * 100) if receita_usd > 0 else 0
    
    return {
        "custo_usd": round(custo_usd, 4),
        "receita_usd": round(receita_usd, 4),
        "lucro_usd": round(lucro_usd, 4),
        "margem_pct": round(margem_pct, 1),
    }


def get_plano_info(plano_id: str) -> dict:
    """Retorna informações completas de um plano."""
    if plano_id not in PLANOS:
        return None
    
    plano = PLANOS[plano_id].copy()
    
    # Converte preços se ainda não foi
    if isinstance(plano.get("preco_brl"), (int, float)) and plano["preco_brl"] > 1000:
        plano["preco_brl"] = round(plano["preco_brl"], 2)
    
    return plano

# ── Perfil persistente (arquivo próprio, independente dos créditos) ──
import json as _json_perfil
import os as _os_perfil

_ARQ_PERFIL = _os_perfil.path.join(_os_perfil.path.dirname(_os_perfil.path.abspath(__file__)), "perfil.json")
_ARQ_DNA = _os_perfil.path.join(_os_perfil.path.dirname(_os_perfil.path.abspath(__file__)), "dna.json")


def _ler_json(caminho: str) -> dict:
    try:
        if _os_perfil.path.exists(caminho):
            with open(caminho, "r", encoding="utf-8") as f:
                return _json_perfil.load(f)
    except Exception as e:
        print(f"[perfil] erro ao ler {caminho}: {e}")
    return {}


def _gravar_json(caminho: str, dados: dict):
    try:
        with open(caminho, "w", encoding="utf-8") as f:
            _json_perfil.dump(dados, f, ensure_ascii=False, indent=2)
    except Exception as e:
        print(f"[perfil] erro ao gravar {caminho}: {e}")


def salvar_perfil(perfil: dict):
    _gravar_json(_ARQ_PERFIL, perfil)


def carregar_perfil() -> dict:
    return _ler_json(_ARQ_PERFIL)


def salvar_dna(dna: dict):
    _gravar_json(_ARQ_DNA, dna)


def carregar_dna() -> dict:
    return _ler_json(_ARQ_DNA)
