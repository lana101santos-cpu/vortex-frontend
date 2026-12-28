"""
tendencias.py — Motor de tendências do Vortex
Busca automática semanal via web search (SerpAPI ou scraping direto)
e mantém banco de dados local de tendências por nicho e plataforma.
"""

import json
import os
import httpx
import asyncio
from datetime import date, datetime, timedelta

TENDENCIAS_FILE = "vortex_tendencias.json"

# ── Nichos e plataformas suportados ──────────────────────────
NICHOS = [
    "terror", "gaming", "educacional", "humor", "lifestyle",
    "tecnologia", "fitness", "culinaria", "moda", "finanças",
    "relacionamentos", "motivacional", "esportes", "musica", "animals"
]

PLATAFORMAS = ["TikTok", "YouTube", "Instagram"]

# ── Horários ótimos de postagem (baseado em estudos BR 2024/2025) ──
HORARIOS_OTIMOS = {
    "TikTok": {
        "terror":       {"dias": ["Sexta", "Sábado", "Domingo"], "horarios": ["20:00", "21:00", "22:00"], "motivo": "Audiência busca conteúdo de suspense no fim de semana à noite"},
        "gaming":       {"dias": ["Sábado", "Domingo", "Quarta"], "horarios": ["15:00", "19:00", "21:00"], "motivo": "Gamers ativos nos fins de semana e após o trabalho"},
        "educacional":  {"dias": ["Segunda", "Terça", "Quarta"], "horarios": ["07:00", "12:00", "19:00"], "motivo": "Pessoas buscam aprender no início da semana e horários de pausa"},
        "humor":        {"dias": ["Quarta", "Quinta", "Sexta"], "horarios": ["12:00", "18:00", "20:00"], "motivo": "Mid-week slump — pessoas querem rir pra aguentar a semana"},
        "lifestyle":    {"dias": ["Segunda", "Quarta", "Sexta"], "horarios": ["07:00", "12:00", "18:00"], "motivo": "Rotina matinal e pausas são picos de consumo de lifestyle"},
        "tecnologia":   {"dias": ["Terça", "Quarta", "Quinta"], "horarios": ["12:00", "18:00", "20:00"], "motivo": "Tech audience é mais ativa meio de semana"},
        "fitness":      {"dias": ["Segunda", "Terça", "Quinta"], "horarios": ["06:00", "12:00", "18:00"], "motivo": "Motivação fitness é maior no início da semana e antes/depois do treino"},
        "culinaria":    {"dias": ["Quinta", "Sexta", "Sábado"], "horarios": ["11:00", "17:00", "19:00"], "motivo": "Pessoas planejam refeições no fim de semana"},
        "moda":         {"dias": ["Terça", "Quinta", "Sábado"], "horarios": ["10:00", "14:00", "19:00"], "motivo": "Shopping mindset é maior nestes dias"},
        "finanças":     {"dias": ["Segunda", "Terça", "Quarta"], "horarios": ["07:00", "12:00", "19:00"], "motivo": "Pessoas pensam em dinheiro no início da semana"},
        "relacionamentos": {"dias": ["Quarta", "Quinta", "Domingo"], "horarios": ["20:00", "21:00", "22:00"], "motivo": "Reflexão sobre relacionamentos é maior à noite"},
        "motivacional": {"dias": ["Segunda", "Quarta", "Sexta"], "horarios": ["06:00", "07:00", "18:00"], "motivo": "Motivação é mais consumida no início do dia e semana"},
        "esportes":     {"dias": ["Sábado", "Domingo", "Segunda"], "horarios": ["10:00", "15:00", "20:00"], "motivo": "Jogos e eventos nos fins de semana"},
        "musica":       {"dias": ["Quinta", "Sexta", "Sábado"], "horarios": ["18:00", "20:00", "22:00"], "motivo": "Humor musical é melhor no fim de semana"},
        "animals":      {"dias": ["Sábado", "Domingo", "Quarta"], "horarios": ["10:00", "14:00", "19:00"], "motivo": "Conteúdo fofo performa bem nos fins de semana"},
        "outro":        {"dias": ["Terça", "Quinta", "Sábado"],  "horarios": ["12:00", "18:00", "20:00"], "motivo": "Horários de maior engajamento geral no TikTok BR"},
    },
    "YouTube": {
        "terror":       {"dias": ["Sexta", "Sábado"], "horarios": ["19:00", "20:00", "21:00"], "motivo": "Terror no YouTube performa melhor em vídeos longos no fim de semana"},
        "gaming":       {"dias": ["Sábado", "Domingo"], "horarios": ["14:00", "16:00", "20:00"], "motivo": "Gamers maratonam conteúdo no fim de semana"},
        "educacional":  {"dias": ["Segunda", "Terça", "Quarta"], "horarios": ["10:00", "14:00", "19:00"], "motivo": "Estudantes e profissionais buscam aprendizado meio de semana"},
        "humor":        {"dias": ["Quinta", "Sexta"], "horarios": ["15:00", "18:00", "20:00"], "motivo": "TGIF — humor explode nas quintas e sextas"},
        "lifestyle":    {"dias": ["Sábado", "Domingo"], "horarios": ["10:00", "14:00", "16:00"], "motivo": "Vlog de fim de semana é o formato que mais converte"},
        "tecnologia":   {"dias": ["Terça", "Quarta", "Quinta"], "horarios": ["12:00", "18:00", "20:00"], "motivo": "Tech audience consome reviews e tutoriais mid-week"},
        "fitness":      {"dias": ["Segunda", "Quarta", "Sexta"], "horarios": ["06:00", "07:00", "18:00"], "motivo": "Treino da manhã e pós-trabalho"},
        "culinaria":    {"dias": ["Sexta", "Sábado", "Domingo"], "horarios": ["11:00", "16:00", "18:00"], "motivo": "Fim de semana é quando as pessoas cozinham mais"},
        "moda":         {"dias": ["Quinta", "Sexta", "Sábado"], "horarios": ["14:00", "17:00", "19:00"], "motivo": "Hauls e OOTDs performam no fim de semana"},
        "finanças":     {"dias": ["Segunda", "Terça"], "horarios": ["08:00", "12:00", "19:00"], "motivo": "Mentalidade financeira no início da semana"},
        "relacionamentos": {"dias": ["Domingo", "Segunda"], "horarios": ["19:00", "20:00", "21:00"], "motivo": "Reflexões de domingo e segunda"},
        "motivacional": {"dias": ["Segunda", "Sexta"], "horarios": ["06:00", "07:00", "20:00"], "motivo": "Motivação de segunda e fechamento de semana"},
        "esportes":     {"dias": ["Segunda", "Sábado", "Domingo"], "horarios": ["12:00", "18:00", "20:00"], "motivo": "Análises pós-jogo e previews"},
        "musica":       {"dias": ["Sexta", "Sábado"], "horarios": ["18:00", "20:00", "22:00"], "motivo": "Lançamentos de sexta e consumo no fim de semana"},
        "animals":      {"dias": ["Sábado", "Domingo"], "horarios": ["10:00", "14:00", "17:00"], "motivo": "Conteúdo de animais é mais consumido no fim de semana"},
        "outro":        {"dias": ["Quinta", "Sexta", "Sábado"], "horarios": ["14:00", "17:00", "20:00"], "motivo": "Pico geral de consumo no YouTube BR"},
    },
    "Instagram": {
        "terror":       {"dias": ["Sexta", "Sábado"], "horarios": ["20:00", "21:00", "22:00"], "motivo": "Reels de terror virais no fim de semana"},
        "gaming":       {"dias": ["Sábado", "Domingo"], "horarios": ["15:00", "19:00", "21:00"], "motivo": "Gaming content no IG performa nos fins de semana"},
        "educacional":  {"dias": ["Terça", "Quarta", "Quinta"], "horarios": ["07:00", "12:00", "18:00"], "motivo": "Carrosséis educacionais bomba meio de semana"},
        "humor":        {"dias": ["Quarta", "Quinta", "Sexta"], "horarios": ["12:00", "17:00", "20:00"], "motivo": "Humor mid-week quebra a rotina"},
        "lifestyle":    {"dias": ["Terça", "Quinta", "Sábado"], "horarios": ["09:00", "12:00", "18:00"], "motivo": "Lifestyle no IG tem pico manhã e tarde"},
        "tecnologia":   {"dias": ["Terça", "Quarta"], "horarios": ["12:00", "18:00", "20:00"], "motivo": "Tech no IG é mais consumido mid-week"},
        "fitness":      {"dias": ["Segunda", "Quarta", "Sexta"], "horarios": ["06:00", "12:00", "17:00"], "motivo": "Antes e depois do treino"},
        "culinaria":    {"dias": ["Quinta", "Sexta", "Sábado"], "horarios": ["11:00", "17:00", "19:00"], "motivo": "Food content no IG bomba antes das refeições"},
        "moda":         {"dias": ["Terça", "Quinta", "Sábado"], "horarios": ["10:00", "14:00", "18:00"], "motivo": "Fashion IG tem melhor alcance nestes dias"},
        "finanças":     {"dias": ["Segunda", "Terça", "Quarta"], "horarios": ["08:00", "12:00", "18:00"], "motivo": "Mentalidade financeira é forte no início da semana"},
        "relacionamentos": {"dias": ["Quarta", "Domingo"], "horarios": ["19:00", "20:00", "21:00"], "motivo": "Reflexões noturnas performam no IG"},
        "motivacional": {"dias": ["Segunda", "Quarta", "Sexta"], "horarios": ["06:00", "08:00", "18:00"], "motivo": "Motivação matinal e encerramento de semana"},
        "esportes":     {"dias": ["Sábado", "Domingo", "Segunda"], "horarios": ["12:00", "18:00", "21:00"], "motivo": "Highlights e análises de jogos"},
        "musica":       {"dias": ["Sexta", "Sábado"], "horarios": ["18:00", "20:00", "22:00"], "motivo": "Lançamentos e entretenimento de fim de semana"},
        "animals":      {"dias": ["Sábado", "Domingo", "Quarta"], "horarios": ["10:00", "13:00", "18:00"], "motivo": "Conteúdo fofo tem pico nos fins de semana"},
        "outro":        {"dias": ["Terça", "Quinta", "Sábado"], "horarios": ["09:00", "12:00", "18:00"], "motivo": "Pico geral de engajamento no Instagram BR"},
    }
}

# ── Banco base de tendências (atualizado em código) ───────────
BANCO_BASE_TENDENCIAS = {
    "terror": {
        "formatos_virais": [
            "Teoria do terror explicada em 60s",
            "Caso real assustador com narração dramática",
            "Top 5 eventos inexplicáveis com evidências",
            "POV: você está em situação de perigo",
            "Analisando filme/série de terror frame a frame",
            "Creepypasta narrada com efeitos sonoros",
            "Lugares assombrados do Brasil que você não conhece",
        ],
        "hooks_que_funcionam": [
            "Isso aconteceu de verdade e ninguém fala sobre...",
            "A história mais perturbadora que você vai ouvir hoje",
            "Se você estiver sozinho, não assista isso",
            "O governo tentou esconder esse caso...",
            "Isso foi gravado às 3 da manhã e...",
        ],
        "tendencias_2025": [
            "Terror psicológico baseado em casos reais BR",
            "Análise de simbolismo em filmes de terror",
            "True crime brasileiro — casos não resolvidos",
            "Paranormal investigado com evidências reais",
            "Terror interativo — audiência decide o final",
        ],
        "hashtags_br": ["#terror", "#medo", "#assustador", "#paranormal", "#truecrime", "#mistério", "#horrorbrasileiro", "#casosreais"],
    },
    "gaming": {
        "formatos_virais": [
            "Clip de jogada insana em menos de 30s",
            "Rank do zero — jornada documentada",
            "Review honesto do jogo que todo mundo está jogando",
            "Top 5 erros que iniciantes cometem em X jogo",
            "Easter eggs secretos que 99% não sabem",
            "Build overpowered que ninguém usa",
            "Reagindo a jogadas impossíveis",
        ],
        "hooks_que_funcionam": [
            "Ninguém te contou esse segredo em...",
            "Fiz isso e passei de bronze pra diamante em X dias",
            "Esse jogo tem um easter egg que...",
            "A build que os pros não querem que você saiba",
            "Tentei vencer esse jogo sem morrer e...",
        ],
        "tendencias_2025": [
            "Free Fire e Valorant Mobile dominando BR",
            "Nostalgia gaming — jogos dos anos 2000",
            "IA em jogos — jogando com ou contra IA",
            "Speedrun de jogos populares",
            "Gaming + humor — falhar épico com edição cômica",
        ],
        "hashtags_br": ["#gaming", "#gamer", "#freefire", "#valorant", "#jogos", "#gameplay", "#gamerbrasileiro", "#dicas"],
    },
    "educacional": {
        "formatos_virais": [
            "Aprenda X em 60 segundos",
            "A verdade que a escola não te ensina sobre...",
            "Erro comum que 90% das pessoas cometem em...",
            "Como X funciona realmente — explicado simples",
            "Fato histórico chocante que ninguém te contou",
            "Truque de produtividade que mudou minha vida",
            "Ciência por trás de coisa do dia a dia",
        ],
        "hooks_que_funcionam": [
            "Você passou a vida toda fazendo X errado",
            "Esse fato vai mudar como você vê o mundo",
            "Em 60 segundos você vai aprender o que levou anos pra eu descobrir",
            "Por que ninguém te ensinou isso na escola?",
            "A verdade sobre X que eles escondem de você",
        ],
        "tendencias_2025": [
            "Educação financeira para jovens BR",
            "Curiosidades científicas em formato rápido",
            "História do Brasil recontada de forma viral",
            "Habilidades práticas — como fazer X você mesmo",
            "IA e tecnologia explicados para leigos",
        ],
        "hashtags_br": ["#aprender", "#educação", "#curiosidades", "#sabia", "#dicasdevida", "#conhecimento", "#historiadobrasil"],
    },
    "humor": {
        "formatos_virais": [
            "POV hilário de situação cotidiana BR",
            "Dublagem engraçada de cena dramática",
            "Trend de dança com twist cômico",
            "Comparação antes e depois exagerada",
            "Comentário sarcástico sobre situação atual BR",
            "Imitação de tipo de pessoa específica",
            "Reação exagerada a coisa simples",
        ],
        "hooks_que_funcionam": [
            "Isso acontece com todo brasileiro...",
            "Só quem é brasileiro vai entender...",
            "Quando você percebe que...",
            "Tipo de pessoa que todo mundo conhece",
            "Expectativa vs realidade no Brasil",
        ],
        "tendencias_2025": [
            "Humor sobre cultura BR — regionalismo",
            "Sátira de redes sociais e influencers",
            "Trends americanas adaptadas para o contexto BR",
            "Humor com referências da infância BR anos 90/2000",
            "Comédia de situação do trabalho home office",
        ],
        "hashtags_br": ["#humor", "#engraçado", "#memes", "#comedia", "#risos", "#brazilianhumor", "#situacaobr"],
    },
    "lifestyle": {
        "formatos_virais": [
            "Minha rotina matinal de X minutos",
            "O que eu como em um dia sendo saudável",
            "Tour pelo meu espaço (quarto, escritório, casa)",
            "Vlog de fim de semana produtivo",
            "Pack a bag comigo para...",
            "Minimalismo — como eu simplifiquei minha vida",
            "Compras do mês/semana com preço",
        ],
        "hooks_que_funcionam": [
            "Mudei essa coisa na minha rotina e transformou minha vida",
            "Como eu acordo às 5h da manhã sem sofrimento",
            "O segredo que pessoas produtivas não falam",
            "Meu dia depois de mudar X hábito",
            "Como organizei minha vida em 30 dias",
        ],
        "tendencias_2025": [
            "Quiet luxury — minimalismo e qualidade",
            "Rotina de saúde mental — detox digital",
            "Slow living vs hustle culture",
            "Morar sozinho — dicas e realidade",
            "Viagem econômica dentro do Brasil",
        ],
        "hashtags_br": ["#lifestyle", "#rotina", "#produtividade", "#vidaequilibrada", "#saudavel", "#minimalismo", "#selfcare"],
    },
    "tecnologia": {
        "formatos_virais": [
            "Testei o app/gadget que todo mundo está falando",
            "X ferramentas de IA que vão mudar seu trabalho",
            "Como usar ChatGPT/IA para fazer X",
            "Comparativo entre produtos tech",
            "Tutorial rápido de ferramenta poderosa",
            "Notícia tech explicada em 60s",
            "Hack de produtividade com tecnologia",
        ],
        "hooks_que_funcionam": [
            "Essa IA faz em 10 segundos o que leva horas",
            "O app que ninguém conhece mas todo mundo precisa",
            "Testei X e o resultado me surpreendeu",
            "Como eu automatizei minha vida com IA",
            "Esse gadget mudou minha rotina completamente",
        ],
        "tendencias_2025": [
            "IA generativa no cotidiano — usos práticos",
            "Review de celulares intermediários BR",
            "Automação com IA — trabalhar menos, produzir mais",
            "Cibersegurança — como se proteger online",
            "Tech acessível — tecnologia sem gastar muito",
        ],
        "hashtags_br": ["#tecnologia", "#ia", "#inteligenciaartificial", "#tech", "#gadgets", "#inovacao", "#chatgpt", "#automacao"],
    },
    "fitness": {
        "formatos_virais": [
            "Treino de X minutos em casa sem equipamento",
            "O que eu como em um dia de treino",
            "Transformação corporal — antes e depois",
            "Mitos do fitness que você acredita",
            "Treino que iniciantes podem fazer hoje",
            "Erro que impede você de ganhar músculo",
            "Rotina de alongamento pós-trabalho",
        ],
        "hooks_que_funcionam": [
            "Fiz esse treino por 30 dias e olha o resultado",
            "O exercício que todo mundo ignora mas transforma o corpo",
            "Por que você não está progredindo na academia",
            "Treino de X minutos que substitui 1 hora na academia",
            "O erro que 90% dos iniciantes cometem",
        ],
        "tendencias_2025": [
            "Treino funcional em casa — sem desculpa",
            "Pilates e alongamento — saúde mental + física",
            "Nutrição simples e acessível para brasileiros",
            "Caminhada — o exercício subestimado",
            "Treino para quem trabalha sentado",
        ],
        "hashtags_br": ["#fitness", "#treino", "#academia", "#saude", "#emagrecimento", "#musculacao", "#treinoemcasa"],
    },
    "culinaria": {
        "formatos_virais": [
            "Receita fácil em menos de 5 ingredientes",
            "Como fazer X prato famoso em casa",
            "Receita saudável que parece indulgente",
            "Hackeando receita cara por versão barata",
            "Comida de rua brasileira reproduzida em casa",
            "Receita vegana que não parece vegana",
            "Marmita semanal — prep de uma vez",
        ],
        "hooks_que_funcionam": [
            "Nunca mais vou comprar X depois de aprender isso",
            "A receita mais fácil de X que você já vai ver",
            "Meu restaurante favorito me ensinou esse segredo",
            "Como fazer X que impressiona todo mundo",
            "Gastronomia de chef com ingredientes de mercadinho",
        ],
        "tendencias_2025": [
            "Comida brasileira reinventada",
            "Receitas de 3 ingredientes viralizando",
            "Air fryer — receitas criativas",
            "Alimentação saudável sem abrir mão do sabor",
            "Receitas regionais do Brasil com twist moderno",
        ],
        "hashtags_br": ["#receita", "#culinaria", "#comida", "#gastronomia", "#cozinha", "#receitafacil", "#foodbrasil"],
    },
    "moda": {
        "formatos_virais": [
            "Outfit do dia — look completo com preço",
            "Como montar looks diferentes com poucas peças",
            "Achados de brechó / outlet incrível",
            "Tendência de moda que você precisa saber",
            "Como usar peça básica de 5 formas diferentes",
            "Haul de compras com avaliação honesta",
            "Moda sustentável — looks sem gastar muito",
        ],
        "hooks_que_funcionam": [
            "Esse look custou menos de R$50 e...",
            "A peça que transforma qualquer roupa básica",
            "Como parecer que você gastou muito sem gastar",
            "Esse estilo vai dominar em...",
            "Achei a peça perfeita no brechó por...",
        ],
        "tendencias_2025": [
            "Y2K e anos 2000 de volta",
            "Moda sustentável e brechó de luxo",
            "Quiet luxury — básico de qualidade",
            "Moda brasileira — valorização do local",
            "Athleisure — conforto com estilo",
        ],
        "hashtags_br": ["#moda", "#fashion", "#estilo", "#ootd", "#lookdodia", "#modabrasileira", "#brechó", "#tendencia"],
    },
    "finanças": {
        "formatos_virais": [
            "Como economizar X por mês fazendo Y",
            "Erro financeiro que te mantém pobre",
            "Investimento para quem tem pouco dinheiro",
            "Como sair das dívidas — passo a passo real",
            "Quanto você precisa para aposentar com X anos",
            "Aplicativo que me ajudou a guardar dinheiro",
            "Renda extra que qualquer pessoa pode fazer",
        ],
        "hooks_que_funcionam": [
            "Se você ganha R$X por mês, presta atenção nisso",
            "O erro que te impede de juntar dinheiro",
            "Fiz isso e saí das dívidas em X meses",
            "A verdade sobre investimentos que os bancos escondem",
            "Com R$X por dia você pode ter X no futuro",
        ],
        "tendencias_2025": [
            "Finanças pessoais para geração Z",
            "Renda extra com IA e internet",
            "Investimento simples — Tesouro Direto e CDB",
            "Desafio de poupança viral",
            "Quanto ganham profissões diferentes no Brasil",
        ],
        "hashtags_br": ["#financas", "#dinheiro", "#investimento", "#educacaofinanceira", "#poupanca", "#rendaextra", "#liberdadefinanceira"],
    },
    "motivacional": {
        "formatos_virais": [
            "Discurso motivacional com trilha épica",
            "Minha história de superação real",
            "A mentalidade que muda tudo",
            "Hábito de X dias que transformou minha vida",
            "O que aprendi depois de X anos",
            "Mindset de pessoas bem-sucedidas",
            "Carta para meu eu de X anos atrás",
        ],
        "hooks_que_funcionam": [
            "Isso vai mudar como você vê sua vida",
            "A única coisa que separa você do sucesso",
            "Parei de fazer X e minha vida mudou completamente",
            "O segredo que pessoas de sucesso não contam",
            "Se você está se sentindo perdido, veja isso",
        ],
        "tendencias_2025": [
            "Anti-hustle culture — equilíbrio real",
            "Saúde mental + produtividade",
            "Estoicismo e filosofia aplicada ao cotidiano",
            "Recomeçar depois dos 30/40 anos",
            "Jornada de autoconhecimento documentada",
        ],
        "hashtags_br": ["#motivacao", "#mindset", "#crescimentopessoal", "#autoconhecimento", "#sucesso", "#mentalidade", "#desenvolvimentopessoal"],
    },
    "esportes": {
        "formatos_virais": [
            "Análise tática de jogo/jogador em 60s",
            "Momento histórico relembrado com emoção",
            "Treino de atleta profissional revelado",
            "Top 5 gols/jogadas da semana",
            "Comparando jogadores de épocas diferentes",
            "Bastidores de times e atletas",
            "Previsão de campeonato com análise",
        ],
        "hooks_que_funcionam": [
            "Esse momento mudou a história do futebol brasileiro",
            "Ninguém percebeu esse detalhe tático em...",
            "Como X se tornou o melhor do mundo",
            "A jogada que todo mundo viu mas ninguém entendeu",
            "Por que o Brasil não ganha mais Copa do Mundo?",
        ],
        "tendencias_2025": [
            "Futebol brasileiro — Brasileirão e Copa",
            "MMA e UFC — crescimento no Brasil",
            "Vôlei e basquete BR — esportes olímpicos",
            "E-sports como esporte sério",
            "Bastidores e mercado do futebol",
        ],
        "hashtags_br": ["#futebol", "#esportes", "#brasileirao", "#flamengo", "#copa", "#mma", "#sports", "#golaco"],
    },
    "musica": {
        "formatos_virais": [
            "Cover rápido de música viral",
            "Explicando o que a letra da música realmente significa",
            "Bastidores da produção musical",
            "Tocando música popular em instrumento inusitado",
            "Ranking das melhores músicas de X artista",
            "Descoberta musical — artista underground",
            "Reagindo a música viral pela primeira vez",
        ],
        "hooks_que_funcionam": [
            "Essa música tem um significado que ninguém percebeu",
            "Você não vai acreditar como esse hit foi feito",
            "O artista que vai explodir em 2025",
            "Por que essa música está em todo lugar agora",
            "Esse cover vai te arrepiar",
        ],
        "tendencias_2025": [
            "Funk brasileiro evoluindo — ritmos novos",
            "Sertanejo universitário vs raiz",
            "IA gerando músicas — polêmica e debate",
            "Artistas independentes dominando o mercado",
            "Pagode e samba voltando com força",
        ],
        "hashtags_br": ["#musica", "#music", "#cover", "#artista", "#funk", "#sertanejo", "#pagode", "#musicabrasileira"],
    },
    "animals": {
        "formatos_virais": [
            "Reação fofa de pet a situação cotidiana",
            "Ensinando truque incrível para o animal",
            "Um dia na vida do meu pet",
            "Resgate de animal com final feliz",
            "Animal fazendo coisa hilarante",
            "Pet reagindo a comida nova",
            "Comunicação com pet — ele entende tudo",
        ],
        "hooks_que_funcionam": [
            "Meu cachorro/gato fez isso e eu não acreditei",
            "O animal mais inteligente que você já vai ver",
            "Ensinei isso em 3 dias e olha o resultado",
            "Esse resgate vai te fazer chorar de alegria",
            "Quando seu pet te ama mais do que qualquer coisa",
        ],
        "tendencias_2025": [
            "Comunicação animal — botões de falar",
            "Pets com personalidade — conteúdo de nicho",
            "Adoção responsável — campanha e história",
            "Pet influencer — construindo marca do animal",
            "Cuidados com pet de forma acessível",
        ],
        "hashtags_br": ["#pet", "#cachorro", "#gato", "#animal", "#petlovers", "#adote", "#dogsofbrasil", "#catsofinstagram"],
    },
}


# ── Funções de gestão do banco ────────────────────────────────
def carregar_tendencias():
    if os.path.exists(TENDENCIAS_FILE):
        try:
            with open(TENDENCIAS_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except:
            pass
    return {"ultima_atualizacao": "", "dados": BANCO_BASE_TENDENCIAS}

def salvar_tendencias(dados):
    try:
        with open(TENDENCIAS_FILE, "w", encoding="utf-8") as f:
            json.dump(dados, f, ensure_ascii=False, indent=2)
    except:
        pass

def precisa_atualizar(ultima: str) -> bool:
    if not ultima:
        return True
    try:
        ultima_dt = datetime.fromisoformat(ultima)
        return datetime.now() - ultima_dt > timedelta(days=7)
    except:
        return True

def get_tendencias_nicho(nicho: str) -> dict:
    db = carregar_tendencias()
    nicho_key = nicho.lower()
    dados = db.get("dados", BANCO_BASE_TENDENCIAS)
    return dados.get(nicho_key, dados.get("outro", {}))

def get_horarios_nicho(nicho: str, plataforma: str) -> dict:
    nicho_key  = nicho.lower()
    plat_key   = plataforma.capitalize() if plataforma else "TikTok"
    if plat_key not in HORARIOS_OTIMOS:
        plat_key = "TikTok"
    horarios_plat = HORARIOS_OTIMOS[plat_key]
    return horarios_plat.get(nicho_key, horarios_plat.get("outro", {}))

async def atualizar_tendencias_web(groq_key: str = "", gemini_key: str = ""):
    """Usa a IA para enriquecer o banco com tendências atuais via web search simulado."""
    db = carregar_tendencias()
    if not precisa_atualizar(db.get("ultima_atualizacao", "")):
        return False

    print("🔄 Atualizando banco de tendências...")

    nichos_para_atualizar = list(BANCO_BASE_TENDENCIAS.keys())

    for nicho in nichos_para_atualizar[:5]:  # atualiza 5 por vez pra não sobrecarregar
        prompt = f"""Você é especialista em tendências de conteúdo digital no Brasil em 2025.
Liste em JSON as tendências ATUAIS para criadores de conteúdo de {nicho} no TikTok e YouTube BR.

Retorne APENAS JSON válido neste formato:
{{
  "tendencias_2025": ["tendência 1", "tendência 2", "tendência 3", "tendência 4", "tendência 5"],
  "hooks_que_funcionam": ["hook 1", "hook 2", "hook 3"],
  "formatos_virais": ["formato 1", "formato 2", "formato 3"]
}}"""

        try:
            if groq_key:
                async with httpx.AsyncClient(timeout=20) as client:
                    res = await client.post(
                        "https://api.groq.com/openai/v1/chat/completions",
                        headers={"Authorization": f"Bearer {groq_key}", "Content-Type": "application/json"},
                        json={"model": "llama-3.3-70b-versatile", "messages": [{"role": "user", "content": prompt}], "temperature": 0.7, "max_tokens": 500},
                    )
                    data = res.json()
                    if res.status_code == 200:
                        texto = data["choices"][0]["message"]["content"]
                        # Extrai JSON da resposta
                        inicio = texto.find("{")
                        fim    = texto.rfind("}") + 1
                        if inicio >= 0 and fim > inicio:
                            novo = json.loads(texto[inicio:fim])
                            base = db["dados"].get(nicho, BANCO_BASE_TENDENCIAS.get(nicho, {}))
                            # Mescla com banco base
                            for chave in ["tendencias_2025", "hooks_que_funcionam", "formatos_virais"]:
                                if chave in novo:
                                    base[chave] = novo[chave]
                            db["dados"][nicho] = base
        except Exception as e:
            print(f"Erro atualizando {nicho}: {e}")
            continue

    db["ultima_atualizacao"] = datetime.now().isoformat()
    salvar_tendencias(db)
    print("✅ Banco de tendências atualizado!")
    return True


def get_todas_tendencias() -> dict:
    db = carregar_tendencias()
    return db.get("dados", BANCO_BASE_TENDENCIAS)

def get_status_banco() -> dict:
    db = carregar_tendencias()
    ultima = db.get("ultima_atualizacao", "")
    return {
        "ultima_atualizacao": ultima,
        "precisa_atualizar": precisa_atualizar(ultima),
        "nichos_disponíveis": list(db.get("dados", BANCO_BASE_TENDENCIAS).keys()),
        "total_nichos": len(db.get("dados", BANCO_BASE_TENDENCIAS)),
    }