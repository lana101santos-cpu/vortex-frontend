"""
VORTEX AI — Vídeo via fal.ai (fila / queue API)

Fluxo (conforme a documentação do fal.ai):
  1. POST https://queue.fal.run/<modelo>      -> devolve request_id, status_url, response_url
  2. GET  status_url                          -> 202 enquanto roda, 200 + COMPLETED quando termina
  3. GET  response_url                        -> {"video": {"url": "..."}}

.env:
  FAL_KEY=sua_chave                     (obrigatório)
  FAL_VIDEO_MODEL=fal-ai/wan-25-preview/text-to-video   (opcional — troque aqui para mudar de modelo)
  FAL_I2V_MODEL=                        (opcional — modelo imagem->vídeo; vazio = desligado)
"""

import os
import asyncio
import time
import httpx

FAL_QUEUE_URL = "https://queue.fal.run"
FAL_MODELO_PADRAO = "fal-ai/wan-25-preview/text-to-video"


def fal_configurado() -> bool:
    return bool(os.getenv("FAL_KEY", ""))


def _modelo_atual(com_imagem: bool) -> str:
    if com_imagem:
        return os.getenv("FAL_I2V_MODEL", "").strip()
    return os.getenv("FAL_VIDEO_MODEL", "").strip() or FAL_MODELO_PADRAO


async def gerar_video_fal(
    prompt: str,
    duracao: int = 5,
    resolucao: str = "720p",
    ratio: str = "16:9",
    negative_prompt: str = "",
    image_url: str = "",
    timeout_s: int = 420,
) -> str:
    """Gera um vídeo no fal.ai e devolve a URL do arquivo. Levanta RuntimeError se falhar."""
    key = os.getenv("FAL_KEY", "")
    if not key:
        raise RuntimeError("FAL_KEY não configurada no .env")

    modelo = _modelo_atual(bool(image_url))
    if not modelo:
        raise RuntimeError("Imagem para vídeo não configurado (defina FAL_I2V_MODEL no .env).")

    headers = {"Authorization": f"Key {key}", "Content-Type": "application/json"}

    entrada = {
        "prompt": prompt,
        "resolution": resolucao if resolucao in ("480p", "720p", "1080p") else "720p",
        "duration": "10" if int(duracao or 5) > 5 else "5",
        "aspect_ratio": ratio or "16:9",
        "enable_safety_checker": True,
    }
    if negative_prompt:
        entrada["negative_prompt"] = negative_prompt
    if image_url:
        entrada["image_url"] = image_url

    limite = time.monotonic() + timeout_s

    async with httpx.AsyncClient(timeout=60) as client:
        # 1) enviar para a fila
        r = await client.post(f"{FAL_QUEUE_URL}/{modelo}", headers=headers, json=entrada)
        if r.status_code in (401, 403):
            raise RuntimeError("fal.ai recusou a chave (401/403). Confira FAL_KEY e as permissões da chave.")
        if r.status_code >= 400:
            raise RuntimeError(f"fal.ai erro {r.status_code}: {r.text[:200]}")
        envio = r.json()
        status_url = envio.get("status_url")
        response_url = envio.get("response_url")
        if not status_url or not response_url:
            raise RuntimeError("fal.ai não devolveu as URLs de status/resultado.")

        # 2) esperar terminar (usa as URLs devolvidas, nunca monte à mão)
        while True:
            if time.monotonic() > limite:
                raise RuntimeError("fal.ai demorou demais para gerar o vídeo.")
            s = await client.get(status_url, headers=headers)
            if s.status_code >= 400 and s.status_code != 202:
                raise RuntimeError(f"fal.ai status {s.status_code}: {s.text[:200]}")
            if s.status_code == 200 and s.json().get("status") == "COMPLETED":
                break
            await asyncio.sleep(3)

        # 3) buscar o resultado (um pedido que falhou também termina como COMPLETED)
        res = await client.get(response_url, headers=headers)
        if res.status_code != 200:
            raise RuntimeError(f"fal.ai não gerou o vídeo ({res.status_code}): {res.text[:200]}")
        dados = res.json()

    video = dados.get("video") or {}
    url = video.get("url") if isinstance(video, dict) else None
    if not url:
        raise RuntimeError(f"fal.ai respondeu sem vídeo: {str(dados)[:200]}")
    return url
