# 4. Data Models

Objetivo: Definir modelo de datos canónico (Postgres Supabase) + contratos tipados compartidos. Se optimiza para: (1) consistencia y trazabilidad de reservas/pagos, (2) rápida consulta de estado conversacional, (3) extracción futura para analítica y RAG, (4) minimización de acoplamiento a tablas gestionadas por Supabase Auth.

### 4.1 Principios de Modelado
- Identificadores: `ulid` (texto `char(26)`) para orden temporal y generación en FE/BE; fallback `gen_random_uuid()` si ULID no disponible. Prefijo lógico en código (no en DB) para logging (e.g. `res_`, `pay_`).
- Convenciones tablas: plural snake_case (`reservations`, `payments`). Campos snake_case. Columnas audit comunes: `created_at timestamptz default now() not null`, `updated_at timestamptz default now() not null` (trigger). Optimistic locking opcional: `version int default 1 not null` (increment trigger).
- Esquemas lógicos (Supabase = `public`):
	- Dominio: `reservations`, `payments`, `payment_proofs`, `providers`, `activities`.
	- Conversación: `conversations`, `messages`, `webhook_events`.
	- Observabilidad ligera: `audit_log` (JSON diffs), `reservation_state_transitions`.
	- Vector/RAG: `memory_embeddings` (pgvector), `intent_embeddings`.
	- Auth gestionado: tablas de Supabase (`auth.users`, etc.) no modificar; se referencia con `auth_user_id uuid`.
- RLS (futuro): panel interno → roles ADMIN/AGENT; WhatsApp inbound sólo vía backend service role (no RLS).
- PII: teléfono cliente normalizado (E.164) + hash determinista (`phone_hash_sha256`) para búsquedas seguras.
- Borrado: hard delete excepto `messages` (retención >180d se podrá archivar a cold storage) y `audit_log` (solo purge manual cumplimiento).

### 4.2 Entidades & Descripción
| Entidad | Propósito | Claves / Notas |
|---------|-----------|----------------|
| providers | Operadores / alojamientos que reciben reservas | Campos contacto, configuración política cancelación |
| activities | Actividades ofertadas (rutas, experiencias) | Precios base, cupos, provider_id |
| customers | Datos del cliente (nombre, phone) | `phone_hash_sha256` índice, minimal PII |
| reservations | Core de reserva (activity_id, customer_id, fechas, estado FSM) | Estados controlados, invariantes precio total |
| reservation_state_transitions | Historial auditable FSM | Origen/destino, metadata, actor |
| payments | Registro intento/cobro asociado reserva | Monto, moneda, status, referencia externa |
| payment_proofs | Comprobante subida (archivo storage) | FK payment, status verificación |
| conversations | Sesión lógica diálogo (por cliente + provider o reserva) | Último estado, pointer a reservation opcional |
| messages | Mensajes granular (dirección inbound/outbound) | Indexado por conversation_id + created_at DESC |
| webhook_events | Persistir raw events (WhatsApp / otros) idempotencia | `external_event_id` unique |
| audit_log | Diffs de cambios significativos (JSONB) | entity_type/entity_id, actor, before/after |
| memory_embeddings | Fragmentos memoria conversacional vectorizados | vector (pgvector) + metadata JSONB |
| intent_embeddings | Embeddings intents/clasificación | Mismo tamaño vector, caching inferencias |

### 4.3 Enumeraciones (Domino Lógico)
Se implementan como `CHECK` + tabla lookup para flexibilidad.
- reservation_status: `pending`, `awaiting_payment`, `payment_submitted`, `payment_verifying`, `confirmed`, `cancelled`, `expired`.
- payment_status: `pending`, `proof_received`, `verifying`, `confirmed`, `rejected`.
- message_role: `user`, `assistant`, `system`, `provider`.
- direction: `inbound`, `outbound`.

### 4.4 Diagrama Relacional (Simplificado)
```mermaid
erDiagram
	providers ||--o{ activities : offers
	providers ||--o{ reservations : receives
	activities ||--o{ reservations : booked_for
	customers ||--o{ reservations : makes
	reservations ||--o{ payments : has
	payments ||--o{ payment_proofs : attaches
	reservations ||--o{ reservation_state_transitions : history
	conversations ||--o{ messages : contains
	customers ||--o{ conversations : initiates
	reservations ||--o{ conversations : contextual
	conversations ||--o{ memory_embeddings : memory
```

### 4.5 DDL (Fragmentos Clave)
```sql
-- ULID helper (opcional) si se desea generar en DB: usar extensión o función custom; aquí asumimos app genera.
create table providers (
	id text primary key,
	name text not null,
	contact_email text,
	created_at timestamptz default now() not null,
	updated_at timestamptz default now() not null
);

create table activities (
	id text primary key,
	provider_id text references providers(id) on delete cascade,
	title text not null,
	description text,
	base_price_cents integer not null,
	currency text not null default 'EUR',
	capacity int,
	created_at timestamptz default now() not null,
	updated_at timestamptz default now() not null
);

create table customers (
	id text primary key,
	phone_e164 text not null,
	phone_hash_sha256 text not null unique,
	name text,
	created_at timestamptz default now() not null,
	updated_at timestamptz default now() not null
);

create table reservations (
	id text primary key,
	activity_id text references activities(id) on delete restrict,
	provider_id text references providers(id) on delete restrict,
	customer_id text references customers(id) on delete restrict,
	start_date date not null,
	end_date date not null,
	party_size int not null default 1,
	status text not null check (status in (
		'pending','awaiting_payment','payment_submitted','payment_verifying','confirmed','cancelled','expired'
	)),
	total_price_cents int not null,
	currency text not null default 'EUR',
	expires_at timestamptz,
	notes text,
	version int not null default 1,
	created_at timestamptz default now() not null,
	updated_at timestamptz default now() not null
);
create index idx_reservations_provider_status on reservations(provider_id,status);
create index idx_reservations_customer on reservations(customer_id);

create table reservation_state_transitions (
	id bigserial primary key,
	reservation_id text references reservations(id) on delete cascade,
	from_status text,
	to_status text not null,
	actor_type text, -- system|user|provider
	actor_id text,
	reason text,
	metadata jsonb,
	created_at timestamptz default now() not null
);

create table payments (
	id text primary key,
	reservation_id text references reservations(id) on delete cascade,
	amount_cents int not null,
	currency text not null default 'EUR',
	status text not null check (status in ('pending','proof_received','verifying','confirmed','rejected')),
	external_reference text,
	version int not null default 1,
	created_at timestamptz default now() not null,
	updated_at timestamptz default now() not null
);
create index idx_payments_reservation on payments(reservation_id);

create table payment_proofs (
	id text primary key,
	payment_id text references payments(id) on delete cascade,
	storage_path text not null, -- ruta objeto original en bucket temporal
	sha256 text not null, -- hash criptográfico del binario (evidencia)
	phash text, -- perceptual hash para detectar duplicados / fraude
	expires_at timestamptz not null, -- fecha programada de purga del archivo original
	ocr_text text, -- texto OCR persistente (retención larga)
	status text not null default 'pending', -- pending|verified|rejected
	created_at timestamptz default now() not null
);
create index idx_payment_proofs_expires_at on payment_proofs(expires_at);

create table conversations (
	id text primary key,
	customer_id text references customers(id) on delete cascade,
	reservation_id text references reservations(id) on delete set null,
	provider_id text references providers(id) on delete set null,
	last_message_at timestamptz,
	open boolean default true,
	created_at timestamptz default now() not null
);
create index idx_conversations_customer_open on conversations(customer_id, open);

create table messages (
	id text primary key,
	conversation_id text references conversations(id) on delete cascade,
	role text not null check (role in ('user','assistant','system','provider')),
	direction text not null check (direction in ('inbound','outbound')),
	content text not null,
	raw_payload jsonb,
	created_at timestamptz default now() not null
);
create index idx_messages_conversation_created on messages(conversation_id, created_at desc);

create table webhook_events (
	id bigserial primary key,
	external_event_id text not null unique,
	source text not null, -- whatsapp, etc.
	payload jsonb not null,
	processed boolean default false,
	created_at timestamptz default now() not null
);

-- Vector store (1536 dims ejemplo OpenAI). Adjust dims provider embeddings.
create extension if not exists vector;
create table memory_embeddings (
	id text primary key,
	conversation_id text references conversations(id) on delete cascade,
	kind text not null default 'memory', -- memory|summary
	embedding vector(1536) not null,
	token_count int,
	metadata jsonb,
	created_at timestamptz default now() not null
);
create index idx_memory_embeddings_conv on memory_embeddings(conversation_id);
create index idx_memory_embeddings_vector on memory_embeddings using ivfflat(embedding vector_l2_ops) with (lists=100);

create table intent_embeddings (
	id text primary key,
	label text not null,
	embedding vector(1536) not null,
	created_at timestamptz default now() not null
);

create table audit_log (
	id bigserial primary key,
	entity_type text not null,
	entity_id text not null,
	action text not null,
	actor_type text,
	actor_id text,
	diff jsonb, -- {before:{},after:{}}
	created_at timestamptz default now() not null
);
create index idx_audit_entity on audit_log(entity_type, entity_id);
```

### 4.6 Índices y Performance
- Reservas: composite `(provider_id,status)` para listados operativos; `(customer_id)` para historial cliente.
- Mensajes: `(conversation_id, created_at desc)` soporta timeline inversa; considerar `BRIN` por alta volumetría futura (append-only) > 5M filas.
- Embeddings: `ivfflat` + `lists=100` (ajustar tras analítica recall/latencia). Requiere `ANALYZE` tras carga inicial; mantenimiento `REINDEX` si crecimiento >4x.
- Búsqueda por teléfono: índice unique sobre `phone_hash_sha256` evita exponer raw phone.

### 4.7 FSM Reserva
Estados principales y transiciones permitidas:
```mermaid
stateDiagram-v2
	[*] --> pending
	pending --> awaiting_payment: slot_confirmed
	awaiting_payment --> payment_submitted: proof_uploaded
	payment_submitted --> payment_verifying: ocr_processed
	payment_verifying --> confirmed: payment_valid
	payment_verifying --> awaiting_payment: payment_invalid_retry
	awaiting_payment --> expired: timeout
	pending --> cancelled: client_cancel
	awaiting_payment --> cancelled: client_cancel
	confirmed --> cancelled: admin_cancel (policy)
```
Reglas:
- Sólo `awaiting_payment` puede expirar.
- `confirmed` no retrocede (cancel produce reembolso manual si procede).
- Validar invariantes: `total_price_cents > 0`; `start_date <= end_date`.

### 4.8 Estrategia Concurrencia e Idempotencia
- Correlation IDs propagados (header + campo `raw_payload.correlation_id`).
- Optimistic locking con `version`: UPDATE ... WHERE id=? AND version=?; increment.
- Idempotencia webhooks: constraint unique `external_event_id` en `webhook_events` + registro procesado.

### 4.9 Auditoría
- Se registra sólo campos cambiados (diff json compacto) para reducir tamaño.
- Triggers (future) poblarán `audit_log` excluyendo columnas volátiles (`updated_at`).

### 4.10 Privacidad / Cumplimiento
- Política comprobantes (Opción 1 elegida): almacenar archivo original cifrado (KMS / bucket privado Supabase) máx. 90 días. Se guarda inmediatamente `sha256` y `phash` (perceptual). A los 90 días un job elimina el objeto y se conserva: hashes, metadatos OCR estructurado y trazas de verificación. Justificación: balance evidencia (disputas, fraude) vs minimización datos sensibles (puede contener IBAN parcial). Extensión posible a 180 días sólo bajo justificación legal.
- Minimización PII adicional: logs nunca incluyen texto completo OCR; sólo campos parseados (importe, fecha, referencia) y últimos 4 caracteres si aparece cuenta.
- Eventual pseudonimización: script que reemplaza `phone_e164` por token manteniendo hash para analítica.

### 4.11 Interfaces TypeScript Compartidas (Paquete `shared-types`)
```ts
// IDs como string (ULID)
export type ID = string;

export interface Provider { id: ID; name: string; contactEmail?: string; createdAt: string; updatedAt: string; }
export interface Activity { id: ID; providerId: ID; title: string; description?: string; basePriceCents: number; currency: string; capacity?: number; createdAt: string; updatedAt: string; }
export interface Customer { id: ID; phoneE164: string; phoneHashSha256: string; name?: string; createdAt: string; updatedAt: string; }
export type ReservationStatus = 'pending'|'awaiting_payment'|'payment_submitted'|'payment_verifying'|'confirmed'|'cancelled'|'expired';
export interface Reservation { id: ID; activityId: ID; providerId: ID; customerId: ID; startDate: string; endDate: string; partySize: number; status: ReservationStatus; totalPriceCents: number; currency: string; expiresAt?: string; notes?: string; version: number; createdAt: string; updatedAt: string; }
export type PaymentStatus = 'pending'|'proof_received'|'verifying'|'confirmed'|'rejected';
export interface Payment { id: ID; reservationId: ID; amountCents: number; currency: string; status: PaymentStatus; externalReference?: string; version: number; createdAt: string; updatedAt: string; }
export interface PaymentProof { id: ID; paymentId: ID; storagePath: string; sha256: string; phash?: string; expiresAt: string; ocrText?: string; status: 'pending'|'verified'|'rejected'; createdAt: string; }
export interface Conversation { id: ID; customerId: ID; reservationId?: ID; providerId?: ID; lastMessageAt?: string; open: boolean; createdAt: string; }
export type MessageRole = 'user'|'assistant'|'system'|'provider';
export interface Message { id: ID; conversationId: ID; role: MessageRole; direction: 'inbound'|'outbound'; content: string; rawPayload?: any; createdAt: string; }
export interface WebhookEvent { id: number; externalEventId: string; source: string; payload: any; processed: boolean; createdAt: string; }
export interface MemoryEmbedding { id: ID; conversationId: ID; kind: 'memory'|'summary'; embedding: number[]; tokenCount?: number; metadata?: any; createdAt: string; }
export interface IntentEmbedding { id: ID; label: string; embedding: number[]; createdAt: string; }
export interface AuditLog { id: number; entityType: string; entityId: string; action: string; actorType?: string; actorId?: string; diff?: any; createdAt: string; }
```

### 4.12 Migraciones y Evolución
- Añadir columna → default + backfill; actualizar interfaces y Zod schema simultáneo.
- Cambios destructivos (drop/rename) sólo tras feature flag + migración de datos + verificación.
- Vector dims cambio: crear nueva tabla paralelo y migrar en background; luego swap.

### 4.13 Próximos Pasos
- Definir Zod schemas derivados (ensure parity interfaces/DB).
- Implementar triggers `updated_at` y (opcional) `audit_log`.
- Añadir políticas RLS mínimas para panel (cuando se definan roles internos).
- Sección 5: API Specification (OpenAPI) basada en estas entidades.

Fin Sección 4.

<!-- 5. API Specification -->