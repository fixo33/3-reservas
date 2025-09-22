# Prompt para clasificación y extracción de comprobantes de pago

Este archivo contiene un prompt listo para pegar en un nodo OpenAI (o similar) que recibe el texto OCR de una imagen y devuelve:
- Una etiqueta simple en la primera línea: `LABEL: RECEIPT|NOT_RECEIPT|UNCERTAIN`
- Si es comprobante, un JSON EXACTO encerrado entre los marcadores `<JSON_START>` y `<JSON_END>` con los campos mínimos definidos.

Usar marcadores permite extraer el JSON con seguridad incluso si el modelo añade texto adicional.

---

## Instrucciones para el nodo OpenAI

Copiar todo el bloque siguiente en el campo de `system` + `user` del nodo (o solo `user` si tu nodo no separa roles). Sustituir `{OCR_TEXT}` por la variable que contiene el texto OCR.

### Prompt (pegar tal cual)

System:
"Eres un clasificador y extractor que, dado el texto OCR resultante de una imagen, determina si el documento es un comprobante de pago. Debes responder exactamente en el siguiente formato:

1) Una sola línea al principio con: `LABEL: RECEIPT` si es un comprobante, `LABEL: NOT_RECEIPT` si no lo es, o `LABEL: UNCERTAIN` si no puedes decidir.

2) Si la etiqueta es `RECEIPT` o `UNCERTAIN` (cuando haya datos extraíbles), DEBES incluir un JSON válido y bien formado entre los marcadores `<JSON_START>` y `<JSON_END>` con la estructura indicada más abajo. No incluyas texto adicional fuera de la línea LABEL y el bloque JSON entre marcadores.

Si no detectas que sea un comprobante, devuelve únicamente la línea `LABEL: NOT_RECEIPT` y nada más.

Usa fechas en formato ISO `YYYY-MM-DD` cuando sea posible y números decimales con punto (`1234.56`). No añadas explicaciones, no enumeres pasos, no pongas etiquetas adicionales."

User:
"Texto OCR:
---
{OCR_TEXT}
---

Ejemplos (few-shot):

Ejemplo 1 (recibo):
Texto: "Importe: 85,00 €  Fecha: 19/02/2021  Concepto: Pago servicio"

Salida esperada:
LABEL: RECEIPT
<JSON_START>{"is_receipt":true,"reason":"Contains 'Importe' and currency symbol","amount":85.00,"currency":"EUR","date":"2021-02-19","payer_name":null,"account_identifier":null,"raw_text_excerpt":"Importe: 85,00 €  Fecha: 19/02/2021","confidence":0.92,"marker_version":"v1"}<JSON_END>

Ejemplo 2 (no recibo):
Texto: "Propuesta comercial - servicios de marketing - validez 30 días"

Salida esperada:
LABEL: NOT_RECEIPT

Ejemplo 3 (SMS / Bizum screenshot - comprobante):
Texto: "Bizum recibido de Juan Perez 45,50 EUR Referencia 123456 Fecha 2025-09-21"

Salida esperada:
LABEL: RECEIPT
<JSON_START>{"is_receipt":true,"reason":"Contains 'Bizum' and amount and reference","amount":45.50,"currency":"EUR","date":"2025-09-21","payer_name":"Juan Perez","account_identifier":"Referencia 123456","raw_text_excerpt":"Bizum recibido de Juan Perez 45,50 EUR Referencia 123456","confidence":0.95,"marker_version":"v1"}<JSON_END>

Ahora analiza el texto provisto arriba y responde en el formato exigido."

---

## JSON - esquema esperado (contrato)

Campos mínimos y tipos:

- `is_receipt`: boolean
- `reason`: string (por qué se considera recibo)
- `amount`: number | null (decimal con punto)
- `currency`: string | null (ISO o 'EUR')
- `date`: string | null (ISO YYYY-MM-DD si posible)
- `payer_name`: string | null
- `account_identifier`: string | null (IBAN, referencia, teléfono Bizum)
- `raw_text_excerpt`: string (fragmento corto que muestra por qué)
- `confidence`: number (0..1) estimado por el modelo
- `marker_version`: string (versión del prompt/schema)

Ejemplo JSON:

```json
{"is_receipt":true,"reason":"Contains 'Importe' and currency symbol","amount":85.00,"currency":"EUR","date":"2021-02-19","payer_name":null,"account_identifier":null,"raw_text_excerpt":"Importe: 85,00 €  Fecha: 19/02/2021","confidence":0.92,"marker_version":"v1"}
```

---

## Notas de uso y recomendaciones

- Primera capa: aplica heurísticas locales (regex) para detectar montos y palabras clave (`comprobante`, `recibo`, `Bizum`, `Importe`, `Referencia`, `IBAN`, `Transferencia`) y calcular un `rule_score`. Si `rule_score >= 0.75`, acepta automáticamente y construye el JSON desde los datos extraídos por reglas.
- Segunda capa: para casos ambiguos (0.4 <= `rule_score` < 0.75) llama al nodo OpenAI con este prompt. Extrae el JSON entre `<JSON_START>` y `<JSON_END>` y parsea.
- Fallback: si el modelo no devuelve JSON parseable, reintenta una vez con un prompt más estricto que diga "Devuelve SOLO un bloque JSON entre <JSON_START> y <JSON_END> o la línea LABEL: NOT_RECEIPT". Si sigue fallando, marca `pending_manual_review` y guarda el fichero en storage temporal.
- Normalización: convierte cantidades con comas a punto (`1.234,56` -> `1234.56`) y normaliza moneda a `EUR` cuando detectes `€` o `EUR`.
- Almacena siempre el binario en un bucket temporal (TTL configurable). Solo marca `attached_to_reservation` cuando el registro llega a `is_receipt=true` y/o se confirma por admin.
- Umbrales recomendados:
  - `rule_score >= 0.75` → auto-accept
  - `0.4 <= rule_score < 0.75` → call LLM
  - `rule_score < 0.4` → auto-reject (store file)

---

## Snippet rápido (nodo Function) para extraer JSON entre marcadores

```js
const t = $json["openai_text"] || $json["ocr_text"] || "";
const start = t.indexOf('<JSON_START>');
const end = t.indexOf('<JSON_END>');
let parsed = null;
if (start !== -1 && end !== -1 && end > start) {
  const substring = t.substring(start + '<JSON_START>'.length, end).trim();
  try {
    parsed = JSON.parse(substring);
  } catch (e) {
    const repaired = substring.replace(/,\s*}/g, '}').replace(/,\s*]/g, ']');
    try { parsed = JSON.parse(repaired); } catch (e2) { parsed = null; }
  }
}
return [{ json: { raw: t, parsed } }];
```

---

Archivo: `docs/context-ia/payment-proof-prompt.md`
