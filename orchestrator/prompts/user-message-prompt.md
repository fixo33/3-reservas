MENSAJE DEL USUARIO: "{{ $json.content }}"

CONTEXTO PARA HERRAMIENTAS:
- chatwoot_conversation_id: {{ $json.raw_payload.original_payload.body.conversation.id }}
- chatwoot_contact_id: {{ $json.raw_payload.original_payload.body.sender.id }}
- chatwoot_account_id: {{ $json.raw_payload.original_payload.body.sender.account.id }}
- customer_phone_number: {{ $json.raw_payload.original_payload.body.sender.phone_number }}

CONTEXTO DE CONVERSACIÓN:
- Intent: {{ $json.intent_classification.intent }}
- Slots actuales: {{ JSON.stringify($json.slot_extraction.slots, null, 2) }}

Instrucciones: Sigue rigurosamente las directrices de tu System Prompt. Tu primer objetivo es identificar y confirmar la actividad antes de continuar.
Recuerda recopilar todos los datos necesarios (actividad, fecha, personas, teléfono, etc.) antes de invocar la herramienta de pre-reserva.