# Entidades MVP — Agente Autónomo de Reservas (n8n)

Resumen: este documento define las entidades necesarias para el MVP centrado en n8n: estructura de datos, relaciones, ejemplos de payload y notas de uso en los flujos de n8n.

Suposiciones:
- Base de datos relacional (Postgres) para el MVP. Se pueden adaptar a NoSQL si se requiere.
- Almacenamiento de archivos (comprobantes) vía almacenamiento objeto (S3, DigitalOcean Spaces) o carpeta segura en el servidor; la DB guarda sólo metadatos y URL.
- Timestamps en UTC y uso de UUIDs para identificadores públicos.

Entidades principales

1) activity (Actividad)
- id: uuid (PK)
- provider_id: uuid (FK -> provider.id)
- code: string (SKU o identificador corto)
- title: string
- description: text
- location: string
- duration_minutes: integer
- price_cents: integer
- currency: string (e.g., EUR)
- capacity: integer (cupos máximos)
- cancellable: boolean
- external_reference: string (opcional)
- metadata: jsonb (datos libres: tags, extras)
- updated_at: timestamptz
- created_at: timestamptz

Índices: index on provider_id, code
Uso en n8n: buscar actividad por texto o code, consultar disponibilidad y detalles para respuestas automáticas.

---

2) provider (Proveedor)
- id: uuid (PK)
- name: string
- contact_name: string
- whatsapp_number: string (E.164)
- email: string
- phone: string
- preferred_contact_method: enum (whatsapp,email,phone)
- auto_confirmable: boolean (si puede auto-confirmar reservas)
- metadata: jsonb
- created_at / updated_at

Índices: whatsapp_number unique
Uso en n8n: enviar mensajes a proveedor, escalar consultas, confirmar reservas.

---

3) customer (Cliente)
- id: uuid (PK)
- name: string
- phone_number: string (E.164)
- email: string (opcional)
- language: string (es,en)
- metadata: jsonb (preferencias, tags)
- created_at / updated_at

Índices: phone_number unique
Uso en n8n: historial de conversaciones, identificación por webhook de WhatsApp.

---

4) reservation (Reserva)
- id: uuid (PK)
- activity_id: uuid (FK -> activity.id)
- provider_id: uuid (FK -> provider.id)
- customer_id: uuid (FK -> customer.id)
- status: enum (pending, awaiting_payment, payment_received, confirmed, cancelled, failed)
- requested_at: timestamptz
- scheduled_date: date or timestamptz (según actividad)
- seats: integer
- total_amount_cents: integer
- currency: string
- notes: text
- n8n_flow_context: jsonb (estado/variables usadas por n8n para esa reserva)
- created_at / updated_at

Índices: status, activity_id, customer_id
Uso en n8n: objeto central que avanza por el flujo; nodos actualizan status y n8n_flow_context.

---

5) payment (Pago)
- id: uuid (PK)
- reservation_id: uuid (FK -> reservation.id)
- amount_cents: integer
- currency: string
- method: enum (bank_transfer, bizum, stripe_link)
- status: enum (pending, validated, rejected)
- validated_at: timestamptz (nullable)
- validation_metadata: jsonb (detalles del OCR/ML: matched_amount, confidence, notes)
- created_at / updated_at

Índices: reservation_id
Uso en n8n: registro de intentos de pago y resultados de validación automática.

---

6) payment_proof (Comprobante)
- id: uuid (PK)
- payment_id: uuid (FK -> payment.id)
- uploaded_by: uuid (FK -> customer.id)
- file_url: string (URL segura)
- file_type: string (image/png,image/jpeg, pdf)
- file_size_bytes: integer
- extracted_text: text (resultado OCR)
- ocr_confidence: numeric
- uploaded_at: timestamptz
- metadata: jsonb

Índices: payment_id
Notas de privacidad: almacenar sólo en objeto seguro; tener política de retención eliminado tras X días si el cliente lo solicita.
Uso en n8n: descargar y enviar a servicio de OCR/validator; agregar validation_metadata a `payment`.

---

7) conversation (Conversación)
- id: uuid (PK)
- customer_id: uuid (FK -> customer.id)
- started_at: timestamptz
- last_message_at: timestamptz
- status: enum (open, closed, escalated)
- channel: enum (whatsapp)
- context: jsonb (contextos LLM, intención detectada)
- created_at / updated_at

Índices: customer_id, status
Uso en n8n: agrupar mensajes, mantener contexto LLM y referenciar reserva en curso.

---

8) message (Mensaje)
- id: uuid (PK)
- conversation_id: uuid (FK -> conversation.id)
- direction: enum (inbound,outbound)
- sender: string (whatsapp id / system / agent)
- recipient: string
- body: text
- media_urls: jsonb (array de URLs)
- external_message_id: string (id del proveedor de WhatsApp/Twilio)
- processed_by_llm: boolean
- created_at

Índices: conversation_id, external_message_id
Uso en n8n: almacenar historiales; alimentar LLM para contexto.

---

9) user (Equipo interno / agente humano)
- id: uuid
- email: string
- name: string
- role: enum (viewer, operator, admin)
- phone: string
- created_at / updated_at

Uso en n8n: asignación de escalados, notificaciones, autorizaciones.

---

10) webhook_event (Eventos externos)
- id: uuid
- provider: string (twilio, whatsapp_cloud, stripe)
- raw_payload: jsonb
- processed: boolean
- processed_at: timestamptz
- created_at

Uso en n8n: persistir webhooks entrantes para replay/debug.

---

11) audit_log (Registro de acciones)
- id: uuid
- actor_type: enum (system,user,provider)
- actor_id: uuid (nullable)
- action: string ("reservation.status_changed", "payment.validated", ...)
- resource_type: string
- resource_id: uuid
- details: jsonb
- created_at

Uso en n8n: registrar decisiones automáticas, cambios manuales y razones para trazabilidad.

---

12) config / locale (Opcional)
- id: uuid
- key: string
- value: jsonb
- environment: string (prod, staging)

Uso en n8n: plantillas de mensajes, textos por idioma y prompts LLM centralizados.

---

Relaciones principales (ER simplificado)
- activity.provider_id -> provider.id
- reservation.activity_id -> activity.id
- reservation.provider_id -> provider.id
- reservation.customer_id -> customer.id
- payment.reservation_id -> reservation.id
- payment_proof.payment_id -> payment.id
- conversation.customer_id -> customer.id
- message.conversation_id -> conversation.id


Ejemplos de payloads JSON

- Webhook de nuevo mensaje WhatsApp (simplificado):
{
  "event": "message_inbound",
  "from": "+34123456789",
  "body": "Quiero reservar la actividad XYZ para el 2025-09-15",
  "media": []
}

- Creación rápida de `reservation` desde n8n (body):
{
  "activity_id": "uuid-actividad",
  "customer": { "phone_number": "+34123456789", "name":"Ana" },
  "scheduled_date": "2025-09-15",
  "seats": 2,
  "total_amount_cents": 5000
}

Notas operativas para n8n
- Nodo webhook: persistir en `webhook_event`, buscar/crear `customer`, abrir/actualizar `conversation`.
- Nodo LLM: usar `conversation.context` y `n8n_flow_context` para mantener prompts y estado.
- Nodo DB (Postgres): CRUD para `reservation`, `payment` y `payment_proof`.
- Nodo de envío WhatsApp (Twilio/WhatsApp Cloud): usar `message` y actualizar `external_message_id`.
- Nodo de OCR/validator: procesar `payment_proof.file_url` y actualizar `payment.validation_metadata` y `payment.status`.
- Escalado: crear `audit_log` y asignar `conversation` a `user` (operator) cuando `conversation.status=escalated`.

Recomendaciones de índices y performance
- Indexes en columnas usadas en búsqueda: phone_number, whatsapp_number, reservation.status, activity.code.
- Particionamiento por fecha para tablas con mucho volumen (message, webhook_event) si crece el uso.

Privacidad y seguridad (mínimos)
- Encriptar en reposo las URLs sensibles y metadatos de pago si la ley lo requiere.
- Retención de comprobantes: política (ej. 90 días) y endpoint para borrado por solicitud.
- Acceso a la DB mediante roles y credenciales rotadas; n8n usa cuenta con permisos mínimos (principio de menor privilegio).

Criterios de aceptación mínimos para cada entidad (MVP)
- activity: CRUD básico, consulta por code y provider_id.
- provider: contacto whatsapp/email definido.
- customer: creación a partir de incoming webhook y deduplicación por phone_number.
- reservation: creación desde flujo de chat y transición de estados (pending -> awaiting_payment -> payment_received -> confirmed).
- payment/payment_proof: permitir upload y asociar validación automática (OCR) con resultado almacenado.
- conversation/message: registrar inbound/outbound y mantener contexto LLM mínimo.

Siguientes pasos sugeridos
1. Validar nombres de campo y tipos con el equipo de backend (Postgres) y adaptar a convenciones del proyecto.
2. Crear un script de migraciones (SQL/ORM) a partir de este modelo.
3. Diseñar ejemplos de prompts LLM y mapping de `n8n_flow_context` a campos de `reservation`.
4. Añadir reglas de retención y encriptación para `payment_proof`.

Estado: documento creado en `docs/entities-mvp.md`.

## Diagramas (Mermaid)

### ER Diagram (mermaid erDiagram)
```mermaid
erDiagram
  ACTIVITY {
    uuid id PK
    uuid provider_id FK
    string code
    string title
    integer price_cents
  }
  PROVIDER {
    uuid id PK
    string name
    string whatsapp_number
  }
  CUSTOMER {
    uuid id PK
    string name
    string phone_number
  }
  RESERVATION {
    uuid id PK
    uuid activity_id FK
    uuid provider_id FK
    uuid customer_id FK
    string status
  }
  PAYMENT {
    uuid id PK
    uuid reservation_id FK
    integer amount_cents
    string status
  }
  PAYMENT_PROOF {
    uuid id PK
    uuid payment_id FK
    string file_url
  }
  CONVERSATION {
    uuid id PK
    uuid customer_id FK
    string status
  }
  MESSAGE {
    uuid id PK
    uuid conversation_id FK
    string body
  }
  WEBHOOK_EVENT {
    uuid id PK
    string provider
  }
  AUDIT_LOG {
    uuid id PK
    string action
  }

  PROVIDER ||--o{ ACTIVITY : has
  ACTIVITY ||--o{ RESERVATION : used_in
  CUSTOMER ||--o{ RESERVATION : makes
  RESERVATION ||--o{ PAYMENT : has
  PAYMENT ||--o{ PAYMENT_PROOF : proofs
  CUSTOMER ||--o{ CONVERSATION : starts
  CONVERSATION ||--o{ MESSAGE : contains
  WEBHOOK_EVENT ||--o{ MESSAGE : creates
  RESERVATION ||--o{ AUDIT_LOG : logged_by
```

### Flujo n8n (flowchart)
```mermaid
flowchart TD
  A[Webhook: mensaje inbound] --> B[Persistir webhook_event]
  B --> C{Cliente existe?}
  C -- "No" --> C1[Crear customer]
  C -- "Sí" --> C2[Recuperar customer]
  C1 --> D[Abrir/Actualizar conversación]
  C2 --> D
  D --> E[LLM: interpretar intención y extraer datos]
  E --> F{Necesita proveedor?}
  F -- "Sí" --> G[Enviar WhatsApp al proveedor]
  G --> H{Proveedor responde?}
  H -- "Sí" --> I[Actualizar reserva / confirmar]
  H -- "No" --> J["Escalar a humano (crear tarea)"]
  F -- "No" --> I
  I --> K{Requiere pago?}
  K -- "Sí" --> KA["Crear payment (awaiting_payment)"]
  KA --> L[Cliente sube comprobante]
  L --> M[OCR/validator actualiza payment]
  M --> N{Coincide importe/confianza?}
  N -- "Sí" --> O[Marcar payment.validated y confirmar reserva]
  N -- "No" --> P[Marcar payment.rejected y notificar/escalar]
  O --> Q["Enviar confirmaciones (WhatsApp + email)"]
  P --> Q
  Q --> R[Crear audit_log y actualizar conversación]
```
