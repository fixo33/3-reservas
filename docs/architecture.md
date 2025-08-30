---
title: Sistema Automatizado de Reservas WhatsApp Fullstack Architecture Document
version: 0.4.1
date: 2025-08-30
status: draft
source: prd.md
---

# 1. Introduction
Este documento define la arquitectura full stack del Sistema Automatizado de Reservas WhatsApp, abarcando orquestación conversacional (n8n), backend de dominio (API Nest.js/TypeScript) y persistencia gestionada (Supabase Postgres con Auth, Storage y pgvector para RAG/memoria), panel administrativo (Next.js), procesado OCR de comprobantes, almacenamiento de ficheros (Supabase Storage) y capa de observabilidad. Sirve como fuente única de verdad para desarrollo incremental (MVP → fases posteriores) manteniendo simplicidad operativa inicial sobre un VPS (compute) + servicios gestionados y capacidad de crecer (>1k conversaciones/día) sin rediseños radicales.

Principios rectores:
- Simplicidad operable en una sola VM (Docker Compose) inicial.
- Desacoplamiento ligero: lógica de diálogo y coordinación en n8n; reglas de negocio (persistencia, validaciones) en API backend.
- Observabilidad y trazabilidad desde el inicio (métricas + audit log + logs estructurados).
- Evolución progresiva: extraer servicios (payments, intents ML, recomendador) solo cuando métricas lo justifiquen.
- Minimizar lock-in temprano (stack open source / estándar).

## 1.1 Starter Template or Existing Project
Estado: Greenfield (N/A starter template existente).

Decisiones base (v0.1.0) y actualización (v0.2.0):
- Hosting compute: VPS propio (Docker Compose) para n8n, API Nest.js, OCR sidecar, observabilidad (Prometheus, Grafana, Loki), reverse proxy.
- ACTUALIZACIÓN v0.2.0: Un único Supabase para DB (Postgres gestionado), Auth (GoTrue), Storage (comprobantes), pgvector (RAG), y tablas de memoria conversacional; se elimina Postgres autogestionado. Redis queda opcional (cola/cache futura) y no imprescindible para MVP.
- Panel Next.js desplegado inicialmente en el mismo VPS (contenedor); opción de migrar a Vercel más adelante.
- Orquestación: n8n core medio plazo; workflow definitions versionadas en paquete `orchestrator`.
- OCR: Tesseract local (contenedor) + heurísticas importe; posible external API si accuracy insuficiente.
- Coste objetivo: rango "bajo" (<150€/mes) → combinación VPS + Supabase tier free/low.
- Cumplimiento: GDPR básico (minimización PII en logs, retención controlada).
- Autenticación panel: Supabase Auth (roles mapeados a roles internos); abstracción `AuthService` para futura migración si se desea auth propio.
- Escalado 6 meses: >1k conversaciones/día → plan separar compute (escala horizontal n8n workers) y evaluar Redis para rate limiting / locking.
- Idiomas: Español / Inglés (intents multi-locale + embeddings almacenados con campo locale).
- Monitoring stack: Open source self-host + métricas negocio expuestas desde API y n8n.
- IaC: aún no (posterior Terraform cuando se agregue staging / separar recursos críticos).
- Flujo Git: main + PRs cortas (trunk light).

Riesgos tempranos mitigados: sobrecarga n8n (solución: delimitar hasta dónde llega la lógica de estado, delegar validaciones al backend), OCR precisión (<80%) (canalizar a manual_review sin bloquear), saturación Postgres (índices correctos en mensajes y reservas, colas asíncronas para tareas pesadas).

## 1.2 Change Log
| Date       | Version | Description                                      | Author |
|------------|---------|--------------------------------------------------|--------|
| 2025-08-30 | 0.1.0   | Creación inicial sección Introduction & Starter | AI     |
| 2025-08-30 | 0.2.0   | Actualización: unificación en Supabase (DB/Auth/Storage/RAG/Memoria) | AI |
| 2025-08-30 | 0.3.0   | Sección 3 Tech Stack añadida (versionado tecnologías) | AI |
| 2025-08-30 | 0.3.1   | Actualización: UI Component Library -> shadcn/ui (Radix+Tailwind) | AI |
| 2025-08-30 | 0.3.2   | Tech Stack: añadido Node.js runtime; validación Next.js 14 vs 15 canary; decisión mantener Zod 3.x (plan migración a 4) | AI |
| 2025-08-30 | 0.3.3   | Actualización: adopción Next.js 15.x estable (features PPR/streaming) | AI |
| 2025-08-30 | 0.4.0   | Sección 4 Data Models (entidades, DDL, interfaces, índices, FSM) | AI |
| 2025-08-30 | 0.4.1   | Política retención comprobantes (opción 1) + hashes y expiración en payment_proofs | AI |

## 1.3 Próximo Paso
Confirmar/ajustar esta sección. Tras confirmación se generará: High Level Architecture (resumen técnico, opciones plataforma vs elección VPS, diagrama mermaid, patrones) para tu revisión.

<!-- Placeholders para siguientes secciones (se completarán tras confirmación) -->
<!-- 2. High Level Architecture -->
## 2. High Level Architecture

### 2.1 Technical Summary
Arquitectura full stack centrada en: (1) orquestación conversacional y flujos operativos en n8n (workflows modulares), (2) servicio backend API Nest.js/TypeScript que encapsula reglas de negocio y expone REST, apoyándose en (3) Supabase como plano de datos unificado (Postgres + Auth + Storage + pgvector para RAG y memoria conversacional), (4) panel administrativo Next.js, (5) servicios asíncronos (OCR Tesseract; Redis opcional futuro) y (6) observabilidad (Prometheus, Grafana, Loki). Un único Supabase reduce operación (sin DB propia, sin servicio auth custom) y permite acelerar MVP; el VPS aloja compute y observabilidad. Diseño listo para escalar separando workers n8n y externalizando Redis si aumenta throughput >1k conversaciones/día. Se mantiene trazabilidad exhaustiva y resiliencia ligera (idempotencia, reintentos, correlation IDs).

### 2.2 Platform & Infrastructure Choice
Alternativas consideradas (ajustado v0.2.0):
- A: VPS propio con Postgres self-host + servicios (DESCARTADA tras adopción Supabase unificado).
- B: Supabase (DB/Auth/Storage/pgvector) + VPS (n8n, API Nest.js, OCR, observability) [ELEGIDA]. Pros: rapidez, menos mantenimiento DB/Auth, embeddings nativos; Contras: lock-in moderado y métricas DB internas menos detalladas.
- C: Vercel (panel) + Supabase + Fly.io (n8n) (Opcional futuro por escalado UI / latencia edge).
- D: AWS stack (sobre-complejo para fase actual).

Decisión: Modelo híbrido B (Supabase + VPS compute). Evolución: escalar n8n y API en segundo VPS o contenedores separados; evaluar mover panel a Vercel si latencia TTFB o build times penalizan.

Servicios actuales (contenedores): reverse-proxy (Caddy/NGINX) | n8n | api (Nest.js) | ocr-worker | prometheus | grafana | loki + promtail | (redis opcional futuro) | smtp relay (opcional) | tempo (tracing futuro). Plano de datos externo: Supabase.

### 2.3 Repository Structure
Monorepo (npm workspaces / Turborepo opcional) para compartir tipos y lógica común (validaciones, enums estados). Beneficios: consistencia tipos, builds cacheadas, DX superior. Límites: si workflows n8n crecen podrá extraerse un paquete `workflows/` versionable. Estrategia de paquetes:
```
root/
	apps/
		panel/            # Next.js (SSR)
		api/              # Servicio REST dominio
		orchestrator/     # Definición exportable de workflows (JSON) + scripts sync a n8n
	packages/
		shared-types/     # Tipos TS (entidades, enums FSM, errores)
		shared-utils/     # Utilidades (sanitización PII, fechas, retry)
		config/           # ESLint, tsconfig bases
	infra/              # docker-compose.yml, futuros módulos Terraform
	docs/               # prd.md, architecture.md
	scripts/            # Seeds, migraciones wrapper
```
Política: panel y api nunca definen tipos dominio localmente; importan desde `shared-types`.

### 2.4 High Level Architecture Diagram
```mermaid
graph TB
	User[Cliente WhatsApp] --> WAAPI[WhatsApp Cloud API]
	WAAPI -->|Webhook| Ingress[Reverse Proxy]
	Ingress --> n8n[n8n Workflows]
	n8n --> API[Backend API]
	API --> PG[(Postgres)]
	API --> REDIS[(Redis)]
	n8n --> REDIS
	subgraph Async
		OCR[OCR Worker]
	end
	n8n -->|Job OCR| OCR
	OCR --> API
	API --> Storage[(Supabase Storage)]
	Panel[Panel Admin Next.js] --> API
	API --> Email[SMTP/SendGrid]
	API --> Provider[Notificación Proveedor]
	subgraph Observability
		Prom[Prometheus]
		Graf[Grafana]
		Loki[Loki]
	end
	API --> Prom
	n8n --> Prom
	API --> Loki
	n8n --> Loki
	OCR --> Loki
```

### 2.5 Architectural Patterns
- **Orchestrated Layered Architecture:** n8n coordina pasos conversacionales y delega lógica de negocio al backend – _Rationale:_ separa diálogo de reglas persistentes y facilita pruebas unitarias de dominio.
- **State Machine Pattern (FSM) para Reservas:** Transiciones controladas (pending→awaiting_payment→...) – _Rationale:_ garantiza trazabilidad y evita estados inválidos.
- **Repository Pattern:** Capa de acceso datos abstracta sobre Supabase Postgres (Prisma opcional o supabase-js + Zod) – _Rationale:_ desacopla dominio de API cliente y permite migrar si se reemplaza Supabase.
- **Event-Driven Light (Domain Events internos):** Emisión de eventos (reservation.created, payment.validated) para disparar workflows n8n o métricas – _Rationale:_ reduce acoplamiento y soporta extensiones.
- **Retry with Exponential Backoff:** Mensajería saliente WhatsApp y email – _Rationale:_ resiliencia ante fallos transitorios.
- **Idempotent Endpoints y Correlation IDs:** Evita duplicados por reintentos webhook – _Rationale:_ consistencia en presencia de fallos.
- **Circuit Breaker (soft) para WhatsApp API:** Contador errores y pausa breve – _Rationale:_ prevenir cascada de fallos.
- **Configuration as Code (docker-compose + futuras IaC):** Versionar entorno – _Rationale:_ reproducibilidad y control cambios.
- **Centralized Observability Stack:** Prometheus + Loki + Grafana – _Rationale:_ diagnóstico rápido y soporte métricas PRD.
- **Unified Data Plane (Supabase):** DB/Auth/Storage/Vector en un servicio – _Rationale:_ reduce tiempo de entrega y complejidad operativa inicial.
- **Shared Types Package:** Tipos únicos para panel y backend – _Rationale:_ evita divergencia contrato API.

### 2.6 Assumptions & Open Questions
Assumptions: single VPS (>=4 vCPU, 8GB RAM) + Supabase tier inicial soporta volumen (mensajes + embeddings + comprobantes). Supabase permite extensión pgvector habilitada. Open: (1) mecanismo exacto para sincronizar definiciones n8n (CLI/script export/import) (2) elección reverse proxy (Caddy vs NGINX) antes de TLS (3) decidir si usar Prisma apuntando a Supabase o cliente supabase-js + capa repos propios (evaluar tras definir modelo final) (4) necesidad real de Redis para locks/ratelimiting en escala >1k.

### 2.7 Next Step
Validar esta sección; tras aprobación se procederá a la sección 3 (Tech Stack Table) para fijar versiones exactas.

<!-- 3. Tech Stack -->
## 3. Tech Stack

Tabla definitiva de tecnologías (única fuente de verdad). Las versiones marcadas "planned" indican adopción futura condicionada a escala.

| Category | Technology | Version | Purpose | Rationale |
|----------|------------|---------|---------|-----------|
| Frontend Language | TypeScript | 5.5.x | Tipado estático compartido FE/BE | Consistencia, reducción bugs, DX superior |
| Frontend Framework | Next.js | 15.x | SSR/ISR App Router panel admin | Adoptado estable: Partial Prerendering, mejoras streaming y caching; experiencia previa del equipo |
| Runtime | Node.js | 20.x LTS | Runtime build FE y ejecución API / workers | LTS estable, incluye fetch nativo (basado en undici); upgrade 22.x tras validación dependencias |
| UI Component Library | shadcn/ui (Radix + Tailwind) | Snapshot commit | Librería de componentes accesibles reutilizables | Generador sobre Radix + Tailwind: acelera UI consistente, permite control total del código copiando componentes |
| State Management | Zustand + TanStack Query | Zustand 4.x / Query 5.x | Estado local ligero + server state caching | Minimiza boilerplate comparado con Redux; Query optimiza fetching |
| Backend Language | TypeScript | 5.5.x | Código dominio y API | Unificación lenguaje fullstack |
| Backend Framework | NestJS | 11.x | Organización modular API / DI | Convenciones, integración testing y guards auth |
| API Style | REST (OpenAPI 3.1) | Spec 3.1 | Endpoints CRUD y acciones dominio | Simplicidad integración n8n / panel; amplia tooling |
| Database | Supabase Postgres | PG 15.x + pgvector 0.5.x | Persistencia dominio + embeddings RAG/memoria | Servicio gestionado, soporte vector nativo, menos Ops |
| Cache | Redis (optional) | 7.2.x (planned) | Locks, rate limiting, colas ligeras futuro | Solo cuando >1k conv/día para no sobre‑optimizar |
| File Storage | Supabase Storage | Managed | Comprobantes de pago (URLs firmadas) | Integrado mismo proveedor, latencia baja, ACL simple |
| Authentication | Supabase Auth (GoTrue) | 2.x | Gestión usuarios panel / JWT | Acelera MVP, OAuth futuro fácil, elimina auth custom inicial |
| Frontend Testing | Vitest + Testing Library | Vitest 1.x | Unit + component tests | Rapidez, ESM friendly, converge con tooling moderno |
| Backend Testing | Jest | 29.x | Unit + integration API | Integración madura con Nest (schematics, mocks) |
| E2E Testing | Playwright | 1.46.x | Flujos end‑to‑end panel/API | Confiable, tracing y fixtures potentes |
| Build Tool | Turborepo + npm workspaces | 1.x | Caches y orquestación monorepo | Acelera builds/pruebas incrementales |
| Bundler/Transpile | Next.js SWC + tsc (types) | SWC builtin | Empaquetado panel / chequeo tipos | Aprovecha pipeline optimizada Next; evita duplicar bundlers |
| IaC Tool | Terraform (futuro) | 1.9.x (planned) | Gestionar infra multi‑env | Adoptar cuando se cree staging / separar recursos |
| CI/CD | GitHub Actions | n/a | Pipelines build/test/deploy | Integración nativa repos, marketplace actions |
| Monitoring | Prometheus + Grafana | Prom 2.53.x / Graf 11.x | Métricas negocio & sistema | Stack OSS estándar, fácil extensión |
| Logging | Loki + Pino | Loki 2.9.x / Pino 8.x | Logs estructurados centralizados | Bajo overhead y correlación request-id |
| CSS Framework | Tailwind CSS | 3.4.x | Estilos utilitarios panel | Velocidad iteración y consistencia diseño |
| OCR | Tesseract | 5.3.x | Extracción texto comprobantes | OSS, suficiente para PoC; reemplazable por servicio ML |
| Orchestration | n8n | 1.70.x | Workflows inbound, pagos, OCR pipeline | Visual, rápido iterar, delega branching conversational |
| Vector / RAG | pgvector (Supabase) | 0.5.x | Similaridad embeddings intents/RAG | Nativo en Postgres, simplifica queries híbridas |
| Validation | Zod | 3.x | Esquemas DTO API / parsing | Madurez y ecosistema; Zod 4.0.1 recién lanzado → migración tras estabilizar breaking changes |
| HTTP Client (BE) | undici | 6.x | Llamadas externas (WhatsApp, email) | Alto rendimiento + control fino; recordar consumir/dumpear body para liberar recursos |
| Messaging (futuro) | BullMQ (optional) | 4.x (planned) | Jobs diferidos / retries complejos | Solo si Redis se introduce y colas crecen |

Notas:
- Prisma se mantiene evaluado; inicialmente se usará `supabase-js` + capa repos + Zod. Si complejidad queries crece o se desea migración DB alternativa, reconsiderar Prisma.
- Redis y BullMQ se activarán únicamente tras métricas reales que justifiquen colas dedicadas.
- Versiones "x" permiten parches sin actualizar documento (seguir semver minor/patch). Cambios major requieren actualizar esta sección y changelog.
 - Validación versiones: Adoptado Next.js 15.x estable (PPR + mejoras server actions); Zod 4 recién liberado → diferir adopción; Node 20.x LTS garantiza compatibilidad (plan evaluar 22.x). Consumo correcto de responses en undici para evitar leaks.

Próximo paso tras confirmación: Sección 4 (Data Models) con interfaces compartidas y relaciones clave.

<!-- 4. Data Models -->
## 4. Data Models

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

<!-- 5. API Specification (next) -->
