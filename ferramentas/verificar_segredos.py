"""Bloqueia credenciais e arquivos sensíveis antes do commit e do push. Só usa Git local.

  python ferramentas/verificar_segredos.py --preparado     o que está preparado para o commit
  python ferramentas/verificar_segredos.py --tudo          todos os arquivos versionados
  python ferramentas/verificar_segredos.py --push          commits ainda não enviados (gancho pre-push)
  python ferramentas/verificar_segredos.py --historico     tudo o que já foi gravado, em todos os ramos (só consulta)

NUNCA mostra o valor encontrado: só arquivo, linha e tipo.
Saída 0 = limpo, 1 = bloqueado, 2 = não foi possível verificar (também impede o commit).
Valor fictício em teste: termine a linha com  segredo-ficticio
"""
import math
import re
import subprocess
import sys
from collections import Counter

FORMATOS = {
    "OpenAI, OpenRouter ou Anthropic": r"\bsk-(?:or-v1-|proj-|ant-)?[A-Za-z0-9_\-]{24,}",
    "Groq": r"\bgsk_[A-Za-z0-9]{30,}",
    "Google (chave de API)": r"\bAIza[0-9A-Za-z_\-]{35}|\bAQ\.[A-Za-z0-9_\-]{30,}",
    "Google (segredo OAuth)": r"\bGOCSPX-[\w\-]{20,}",
    "Mercado Pago": r"\b(?:APP_USR|TEST)-[0-9]{8,}-[0-9A-Za-z\-]{20,}",
    "GitHub": r"\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_\w{40,}",
    "JWT ou chave antiga do Supabase": r"\beyJ[A-Za-z0-9_\-]{15,}\.eyJ[A-Za-z0-9_\-]{15,}\.[A-Za-z0-9_\-]{20,}",
    "Supabase": r"\bsb_secret_\w{20,}",
    "fal": r"\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{32}\b",
    "RapidAPI": r"\b[0-9a-f]{10}msh[0-9a-f]{15}p1[0-9a-f]{6}jsn[0-9a-f]{12}\b",
    "Tavily": r"\btvly-[\w\-]{20,}",
    "ElevenLabs": r"\bsk_[0-9a-f]{40,}",
    "AWS": r"\bAKIA[0-9A-Z]{16}\b",
    "Chave privada": r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
    "Endereço de banco com senha": r"\bpostgres(?:ql)?://[^\s:/@]+:[^\s@{}$<]{6,}@(?!127\.0\.0\.1|localhost)",
}
FORMATOS = {k: re.compile(v) for k, v in FORMATOS.items()}
# NOME_SENSIVEL = valor, em .bat, .env, .py, .js, JSON e YAML. O valor é avaliado por suspeito().
ATRIBUICAO = re.compile(
    r"""(?ix)(?:^|[\s"'{,;(])((?:[a-z0-9]+[_\-])*(?:api_?key|key|secret|token|password|passwd|senha|chave)(?:_[a-z0-9]+)*)
        ["']?\s*(?::=|=|:)\s*["']?([A-Za-z0-9_\-./+=~!@\#$%^*]{16,})""")
# Linha de configuração (set X=..., export X=..., X=...): aqui até senha fraca é barrada.
CONFIGURACAO = re.compile(r"^\s*(?:set\s+|export\s+)?\"?([A-Z][A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD|SENHA)(?:_[A-Z0-9]+)*)=[\"']?([^\s\"'()]{12,})[\"']?\s*$")
# O Vite copia variáveis VITE_ para o JavaScript público: nome de segredo ali nunca é aceitável.
PUBLICA = re.compile(r"\b(VITE_[A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD|SENHA)(?:_[A-Z0-9]+)*)\s*(?==)|import\.meta\.env\.(VITE_[A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD|SENHA)\w*)")
MODELO = re.compile(r"(?i)exemplo|example|placeholder|coloque|sua[_-]|your[_-]|xxxx|<|\$\{|fict|teste|changeme|\*\*\*|getenv|environ|process\.env|import\.meta")
ARQUIVOS = [
    (re.compile(r"(?i)(^|/)\.env($|\.(?!example$|exemplo$))"), "arquivo de variáveis de ambiente"),
    (re.compile(r"(?i)(^|/)(iniciar_vortex[^/]*\.bat|requirements)$"), "nome de arquivo que já vazou chaves"),
    (re.compile(r"(?i)\.(pem|key|p12|pfx|jks|keystore|ppk)$"), "chave ou certificado"),
    (re.compile(r"(?i)\.(db|sqlite3?|dump)(-\w+)?$"), "banco de dados"),
    (re.compile(r"(?i)\.(zip|7z|rar|tar|tgz|gz)$"), "arquivo compactado (o conteúdo não é verificado)"),
    (re.compile(r"(?i)(^|/)(vortex_(db|data|perfil|dna|canais|limites)\.json|service[_-]?account[^/]*\.json|credentials[^/]*\.json|client_secret[^/]*\.json)"), "dados pessoais ou credenciais"),
    (re.compile(r"(?i)(^|/)RELATORIOS_SYNAPSE/"), "relatório confidencial"),
]
LIMITE = 5_000_000


def git(*args, entrada=None):
    r = subprocess.run(["git", *args], input=entrada, capture_output=True)
    if r.returncode:
        raise RuntimeError("git " + args[0] + " falhou")
    return r.stdout


def suspeito(valor):
    """Parece aleatório: mistura letras e números e tem entropia alta."""
    v = valor.strip("\"'")
    if MODELO.search(v) or not re.search(r"[A-Za-z]", v):
        return False
    if not re.search(r"\d", v):  # só letras: exige maiúsculas e minúsculas embaralhadas
        return len(v) >= 24 and v.isalpha() and len(re.findall(r"[a-z][A-Z]", v)) >= 5
    if re.fullmatch(r"[a-z]+(?:[._\-/][a-z0-9.]+)+", v) and not re.search(r"[0-9]{5,}|[0-9a-f]{16,}", v):
        return False  # nomes como google/gemma-4-31b
    n = len(v)
    return -sum(c / n * math.log2(c / n) for c in Counter(v).values()) >= 3.2


def examinar_nome(nome):
    return [(nome, 0, motivo) for padrao, motivo in ARQUIVOS if padrao.search(nome)]


def examinar(nome, dados):
    achados = examinar_nome(nome)
    if len(dados) > LIMITE:
        return achados
    if dados[:2] in (b"\xff\xfe", b"\xfe\xff"):
        texto = dados.decode("utf-16", "replace")
    else:
        texto = dados.decode("utf-8", "replace")
        if "\0" in texto[:4000]:
            return achados  # binário
    for i, linha in enumerate(texto.splitlines(), 1):
        if linha.rstrip().endswith("segredo-ficticio"):
            continue
        tipos = [t for t, p in FORMATOS.items() if p.search(linha)]
        if not tipos:
            tipos = ["valor em " + m[1] for m in ATRIBUICAO.finditer(linha) if suspeito(m[2]) and linha[m.end():m.end() + 1] not in ("(", "[")][:1]
        if not tipos:
            m = CONFIGURACAO.match(linha)
            if m and not MODELO.search(m[2]):
                tipos = ["valor em " + m[1]]
        m = PUBLICA.search(linha)
        if m and not nome.endswith(".md"):
            tipos = tipos + ["segredo em variável pública " + (m[1] or m[2])]
        achados += [(nome, i, t) for t in tipos]
    return achados


def blobs(pares):
    """[(hash, nome)] -> achados, lendo tudo em uma chamada do Git."""
    pares = list(dict.fromkeys(pares))
    if not pares:
        return []
    saida = git("cat-file", "--batch", entrada="\n".join(h for h, _ in pares).encode() + b"\n")
    achados, p = [], 0
    for _, nome in pares:
        e = saida.index(b"\n", p)
        cab = saida[p:e].split()
        if len(cab) != 3:
            raise RuntimeError("objeto do Git ausente")
        fim = e + 1 + int(cab[2])
        if cab[1] == b"blob":
            achados += examinar(nome, saida[e + 1:fim])
        p = fim + 1
    return achados


def do_diff(saida):
    """Saída de diff --raw -z --no-renames: só o que foi incluído ou alterado."""
    partes = saida.decode("utf-8", "surrogateescape").split("\0")
    r = []
    for meta, nome in zip(partes[::2], partes[1::2]):
        campos = meta.lstrip(":").split()
        if campos[4][0] != "D" and campos[1] != "160000":
            r.append((campos[3], nome))
    return r


def preparado():
    return do_diff(git("diff", "--cached", "--raw", "-z", "--no-renames", "--no-abbrev"))


def tudo():
    return [(x.split("\t", 1)[0].split()[1], x.split("\t", 1)[1])
            for x in git("ls-files", "-s", "-z").decode("utf-8", "surrogateescape").split("\0") if x and not x.startswith("160000")]


def historico():
    r = []
    for l in git("rev-list", "--objects", "--all").decode("utf-8", "surrogateescape").splitlines():
        h, _, nome = l.partition(" ")
        if nome:
            r.append((h, nome))
    return r


def envio(linhas):
    """Entrada do pre-push: ref local, hash local, ref remoto, hash remoto."""
    r = []
    for l in linhas:
        campos = l.split()
        if len(campos) != 4 or not campos[1].strip("0"):
            continue  # exclusão de ramo
        for c in git("rev-list", campos[1], "--not", "--remotes").decode().split():
            # -m: em merges compara com cada pai; --root: inclui o primeiro commit.
            s = git("diff-tree", "-r", "-m", "--root", "--no-commit-id", "--raw", "-z", "--no-renames", "--no-abbrev", c)
            r += do_diff(s)
    return r


def principal(args):
    modos = {"--preparado": preparado, "--tudo": tudo, "--historico": historico, "--push": lambda: envio(sys.stdin.read().splitlines())}
    if len(args) != 1 or args[0] not in modos:
        print(__doc__)
        return 2
    try:
        achados = blobs(modos[args[0]]())
    except (RuntimeError, OSError, ValueError, IndexError) as e:
        print(f"Verificação de segredos não concluída ({type(e).__name__}). Operação bloqueada por segurança.")
        return 2
    if not achados:
        return 0
    print("BLOQUEADO: possível credencial ou arquivo sensível. Nenhum valor é mostrado aqui.")
    if args[0] == "--historico":
        achados = [(n, 0, t) for n, _, t in achados]
    for nome, linha, tipo in list(dict.fromkeys(achados))[:200 if args[0] == "--historico" else 50]:
        print(f"  {nome}{':' + str(linha) if linha else ''}  {tipo}")
    print("Retire do commit (git restore --staged <arquivo>) e use variável de ambiente.")
    print("Se a chave já foi para o GitHub, revogue-a: apagar o arquivo não resolve.")
    return 1


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.exit(principal(sys.argv[1:]))
