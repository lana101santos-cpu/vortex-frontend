from fastapi import APIRouter
# Importe suas funções criar_pagamento e webhook_pagamento aqui

router = APIRouter()

# Em vez de app.add_api_route, use router:
router.add_api_route("/pagamento/criar",   criar_pagamento,   methods=["POST"]) # pyright: ignore[reportUndefinedVariable]
router.add_api_route("/pagamento/webhook", webhook_pagamento, methods=["POST"]) # pyright: ignore[reportUndefinedVariable]