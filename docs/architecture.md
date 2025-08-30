---
title: Sistema Automatizado de Reservas WhatsApp Fullstack Architecture Document
version: 0.8.0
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
| 2025-08-30 | 0.5.0   | Sección 5 API Specification (OpenAPI 3.1, endpoints REST, schemas Zod, auth/validation) | AI |
| 2025-08-30 | 0.6.0   | Sección 6 Observability & Monitoring (métricas negocio/técnicas, dashboards, alerting, tracing) | AI |
| 2025-08-30 | 0.7.0   | Sección 7 Security & Compliance (hardening, GDPR, threat model, incident response, auditing) | AI |
| 2025-08-30 | 0.8.0   | Sección 8 Deployment & DevOps (CI/CD, infrastructure automation, environments, scaling) | AI |

## 1.3 Próximo Paso
Confirmar/ajustar esta sección. Tras confirmación se generará: High Level Architecture (resumen técnico, opciones plataforma vs elección VPS, diagrama mermaid, patrones) para tu revisión.

Referencia adicional: Ver `workflow-orchestration-guidelines.md` para blueprint operativo del primer workflow n8n (inbound_router) y convenciones de versionado.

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

<!-- 5. API Specification -->
## 5. API Specification

Objetivo: Definir contratos REST OpenAPI 3.1 para interacción panel administrativo ↔ backend y n8n workflows ↔ backend. Organizado por dominios funcionales con esquemas Zod derivados de interfaces TypeScript. Incluye versionado, autenticación, manejo de errores estándar y patrones de paginación.

### 5.1 Principios API Design
- **RESTful Resource-Oriented:** Endpoints siguen convenciones REST estándar (GET, POST, PUT, DELETE) sobre recursos (`/reservations`, `/payments`).
- **OpenAPI 3.1 Specification:** Documentación máquina-readable con generación automática de SDKs y validación request/response.
- **Consistent Error Envelope:** Formato uniforme errores HTTP con `error_code`, `message`, `details` y `correlation_id`.
- **Pagination Standards:** Cursor-based para recursos grandes (mensajes) y offset-based para listados pequeños (reservas por provider).
- **Request/Response Validation:** Zod schemas en runtime + OpenAPI types en compile-time.
- **API Versioning:** URL versioning (`/api/v1/`) con deprecation policy (6 meses notice).
- **Authentication:** Bearer JWT (Supabase Auth) con scopes diferenciados por rol (admin, agent, webhook).
- **Idempotency:** Headers `Idempotency-Key` para operaciones mutantes críticas (crear reserva, procesar pago).
- **Rate Limiting:** Implementado en reverse proxy (future Redis-backed) con headers informativos.

### 5.2 Base URL & Authentication
```
Base URL: https://api.reservas.domain.com/api/v1
Authentication: Bearer <supabase_jwt_token>
Content-Type: application/json
```

Roles y scopes:
- `admin`: CRUD completo sobre todas las entidades + analytics endpoints.
- `agent`: Lectura reservas/conversaciones + actualización estado reservas (no delete).
- `webhook`: Solo endpoints específicos webhook (inbound messages, payment notifications).
- `system`: Para workflows n8n (interno, service role key).

### 5.3 Error Handling Standard
Formato error uniforme:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Los datos proporcionados son inválidos",
    "details": {
      "field_errors": {
        "start_date": ["Fecha debe ser futura"],
        "party_size": ["Debe ser mayor que 0"]
      }
    },
    "correlation_id": "req_01HZ8K9XMWQT7R2F4YKGB3N5S7"
  }
}
```

HTTP Status Codes:
- `200` OK, `201` Created, `204` No Content
- `400` Bad Request (validación), `401` Unauthorized, `403` Forbidden, `404` Not Found
- `409` Conflict (optimistic locking), `422` Unprocessable Entity (business rules)
- `429` Too Many Requests, `500` Internal Server Error

### 5.4 Endpoints por Dominio

#### 5.4.1 Providers Management
```
GET    /providers                    # List providers (admin only)
POST   /providers                    # Create provider (admin only)
GET    /providers/{id}               # Get provider details
PUT    /providers/{id}               # Update provider (admin only)
DELETE /providers/{id}               # Delete provider (admin only)
GET    /providers/{id}/activities    # List activities for provider
GET    /providers/{id}/reservations  # List reservations for provider (paginated)
```

#### 5.4.2 Activities Management
```
GET    /activities                   # List activities (filtros: provider_id, available_date)
POST   /activities                   # Create activity (admin only)
GET    /activities/{id}              # Get activity details
PUT    /activities/{id}              # Update activity (admin only)
DELETE /activities/{id}              # Delete activity (admin only)
GET    /activities/{id}/availability # Check availability for date range
```

#### 5.4.3 Customers Management
```
GET    /customers                    # List customers (admin/agent, search by phone_hash)
POST   /customers                    # Create customer (usually via webhook)
GET    /customers/{id}               # Get customer details
PUT    /customers/{id}               # Update customer (minimal PII updates)
GET    /customers/{id}/reservations  # Customer reservation history
GET    /customers/{id}/conversations # Customer conversation history
```

#### 5.4.4 Reservations (Core Domain)
```
GET    /reservations                 # List reservations (filtros: status, provider_id, date_range)
POST   /reservations                 # Create reservation (webhook/panel)
GET    /reservations/{id}            # Get reservation details + related entities
PUT    /reservations/{id}            # Update reservation (business rules validation)
DELETE /reservations/{id}            # Cancel reservation (FSM transition)
POST   /reservations/{id}/transitions # Execute state transition (con reason)
GET    /reservations/{id}/state-history # Get FSM transition history
POST   /reservations/{id}/confirm    # Confirm reservation (shortcut transition)
POST   /reservations/{id}/cancel     # Cancel reservation (shortcut transition)
```

#### 5.4.5 Payments & Proofs
```
GET    /payments                     # List payments (filtros: status, reservation_id)
POST   /payments                     # Create payment (via webhook typically)
GET    /payments/{id}                # Get payment details
PUT    /payments/{id}                # Update payment status
GET    /payments/{id}/proofs         # List payment proofs for payment
POST   /payments/{id}/proofs         # Upload payment proof (multipart)
GET    /payment-proofs/{id}          # Get proof details + metadata
PUT    /payment-proofs/{id}          # Update proof status (verification result)
DELETE /payment-proofs/{id}          # Delete proof (before verification only)
GET    /payment-proofs/{id}/download # Download proof file (signed URL)
POST   /payment-proofs/{id}/verify   # Trigger OCR verification
```

#### 5.4.6 Conversations & Messages
```
GET    /conversations               # List conversations (filtros: customer_id, open)
POST   /conversations               # Create conversation
GET    /conversations/{id}          # Get conversation details
PUT    /conversations/{id}          # Update conversation (close/reopen)
GET    /conversations/{id}/messages # List messages (cursor paginated, desc order)
POST   /conversations/{id}/messages # Send message (inbound/outbound)
GET    /messages/{id}               # Get message details
POST   /conversations/{id}/memory   # Store memory embedding
GET    /conversations/{id}/memory   # Retrieve relevant memories (vector search)
```

#### 5.4.7 Webhooks (External Integration)
```
POST   /webhooks/whatsapp           # WhatsApp Cloud API webhook
POST   /webhooks/payment-gateway    # Payment gateway notifications
GET    /webhooks/events             # List webhook events (admin debugging)
POST   /webhooks/events/{id}/replay # Replay failed webhook event
```

#### 5.4.8 Analytics & Reporting
```
GET    /analytics/dashboard         # KPIs dashboard (reservations, revenue)
GET    /analytics/reservations      # Reservation analytics (time series)
GET    /analytics/conversations     # Conversation metrics (volume, resolution)
GET    /analytics/payments          # Payment success rates, amounts
```

#### 5.4.9 System & Health
```
GET    /health                      # Health check (public)
GET    /health/detailed             # Detailed health (admin only)
GET    /metrics                     # Prometheus metrics endpoint
GET    /api-docs                    # OpenAPI 3.1 specification (public)
```

### 5.5 Request/Response Schemas (OpenAPI)

#### 5.5.1 Reservation Schemas
```yaml
CreateReservationRequest:
  type: object
  required: [activity_id, customer_id, start_date, end_date, party_size]
  properties:
    activity_id: { type: string, pattern: '^[0-9A-HJKMNP-TV-Z]{26}$' }
    customer_id: { type: string, pattern: '^[0-9A-HJKMNP-TV-Z]{26}$' }
    start_date: { type: string, format: date }
    end_date: { type: string, format: date }
    party_size: { type: integer, minimum: 1, maximum: 20 }
    notes: { type: string, maxLength: 500 }

ReservationResponse:
  type: object
  properties:
    id: { type: string }
    activity_id: { type: string }
    provider_id: { type: string }
    customer_id: { type: string }
    start_date: { type: string, format: date }
    end_date: { type: string, format: date }
    party_size: { type: integer }
    status: { type: string, enum: [pending, awaiting_payment, payment_submitted, payment_verifying, confirmed, cancelled, expired] }
    total_price_cents: { type: integer }
    currency: { type: string, default: EUR }
    expires_at: { type: string, format: date-time, nullable: true }
    notes: { type: string, nullable: true }
    version: { type: integer }
    created_at: { type: string, format: date-time }
    updated_at: { type: string, format: date-time }
    # Expanded relations (optional)
    activity: { $ref: '#/components/schemas/ActivityResponse' }
    customer: { $ref: '#/components/schemas/CustomerResponse' }
    payments: { type: array, items: { $ref: '#/components/schemas/PaymentResponse' } }

TransitionReservationRequest:
  type: object
  required: [to_status]
  properties:
    to_status: { type: string, enum: [awaiting_payment, payment_submitted, confirmed, cancelled, expired] }
    reason: { type: string, maxLength: 200 }
    metadata: { type: object }
```

#### 5.5.2 Payment & Proof Schemas
```yaml
CreatePaymentRequest:
  type: object
  required: [reservation_id, amount_cents]
  properties:
    reservation_id: { type: string }
    amount_cents: { type: integer, minimum: 1 }
    currency: { type: string, default: EUR }
    external_reference: { type: string, maxLength: 100 }

PaymentResponse:
  type: object
  properties:
    id: { type: string }
    reservation_id: { type: string }
    amount_cents: { type: integer }
    currency: { type: string }
    status: { type: string, enum: [pending, proof_received, verifying, confirmed, rejected] }
    external_reference: { type: string, nullable: true }
    version: { type: integer }
    created_at: { type: string, format: date-time }
    updated_at: { type: string, format: date-time }
    proofs: { type: array, items: { $ref: '#/components/schemas/PaymentProofResponse' } }

PaymentProofResponse:
  type: object
  properties:
    id: { type: string }
    payment_id: { type: string }
    storage_path: { type: string }
    sha256: { type: string }
    phash: { type: string, nullable: true }
    expires_at: { type: string, format: date-time }
    ocr_text: { type: string, nullable: true }
    status: { type: string, enum: [pending, verified, rejected] }
    created_at: { type: string, format: date-time }
    download_url: { type: string, format: uri, description: "Signed URL for file download" }
```

#### 5.5.3 Conversation & Message Schemas
```yaml
CreateConversationRequest:
  type: object
  required: [customer_id]
  properties:
    customer_id: { type: string }
    provider_id: { type: string, nullable: true }
    reservation_id: { type: string, nullable: true }

MessageResponse:
  type: object
  properties:
    id: { type: string }
    conversation_id: { type: string }
    role: { type: string, enum: [user, assistant, system, provider] }
    direction: { type: string, enum: [inbound, outbound] }
    content: { type: string }
    created_at: { type: string, format: date-time }

CreateMessageRequest:
  type: object
  required: [role, direction, content]
  properties:
    role: { type: string, enum: [user, assistant, system, provider] }
    direction: { type: string, enum: [inbound, outbound] }
    content: { type: string, maxLength: 2000 }
    raw_payload: { type: object, description: "Original webhook payload" }
```

### 5.6 Pagination & Filtering

#### 5.6.1 Cursor Pagination (Messages)
```yaml
MessageListResponse:
  type: object
  properties:
    data: { type: array, items: { $ref: '#/components/schemas/MessageResponse' } }
    pagination:
      type: object
      properties:
        next_cursor: { type: string, nullable: true }
        prev_cursor: { type: string, nullable: true }
        has_more: { type: boolean }

# Query parameters:
# ?cursor=eyJjcmVhdGVkX2F0IjoiMjAyNS0wOC0zMFQxMDowMDowMFoiLCJpZCI6Im1zZ18uLi4ifQ&limit=50
```

#### 5.6.2 Offset Pagination (Reservations)
```yaml
ReservationListResponse:
  type: object
  properties:
    data: { type: array, items: { $ref: '#/components/schemas/ReservationResponse' } }
    pagination:
      type: object
      properties:
        total: { type: integer }
        page: { type: integer }
        per_page: { type: integer }
        total_pages: { type: integer }

# Query parameters:
# ?page=2&per_page=25&status=pending&provider_id=prov_123&start_date_gte=2025-09-01
```

### 5.7 OpenAPI 3.1 Spec Structure
```yaml
openapi: 3.1.0
info:
  title: Reservas WhatsApp API
  version: 1.0.0
  description: Backend API para sistema automatizado de reservas
  contact:
    name: API Support
    email: dev@reservas.domain.com
  license:
    name: MIT
    url: https://opensource.org/licenses/MIT

servers:
  - url: https://api.reservas.domain.com/api/v1
    description: Production server
  - url: http://localhost:3000/api/v1
    description: Development server

security:
  - BearerAuth: []

components:
  securitySchemes:
    BearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: "Supabase JWT token"
  
  parameters:
    IdempotencyKey:
      name: Idempotency-Key
      in: header
      schema: { type: string, pattern: '^[a-zA-Z0-9_-]+$' }
      description: "Client-generated unique key for idempotent operations"
    
    CorrelationId:
      name: X-Correlation-ID
      in: header
      schema: { type: string }
      description: "Request correlation ID for tracing"

  responses:
    UnauthorizedError:
      description: Authentication required
      content:
        application/json:
          schema: { $ref: '#/components/schemas/ErrorResponse' }
    
    ValidationError:
      description: Request validation failed
      content:
        application/json:
          schema: { $ref: '#/components/schemas/ErrorResponse' }
    
    ConflictError:
      description: Resource conflict (optimistic locking)
      content:
        application/json:
          schema: { $ref: '#/components/schemas/ErrorResponse' }

  schemas:
    ErrorResponse:
      type: object
      required: [error]
      properties:
        error:
          type: object
          required: [code, message]
          properties:
            code: { type: string }
            message: { type: string }
            details: { type: object }
            correlation_id: { type: string }
```

### 5.8 Zod Schema Mapping Strategy
Para mantener consistencia TypeScript interfaces ↔ OpenAPI ↔ Runtime validation:

```ts
// shared-types/src/schemas/reservation.ts
import { z } from 'zod';

export const CreateReservationSchema = z.object({
  activity_id: z.string().ulid(),
  customer_id: z.string().ulid(),
  start_date: z.string().date(),
  end_date: z.string().date(),
  party_size: z.number().int().min(1).max(20),
  notes: z.string().max(500).optional()
}).strict();

export const ReservationSchema = z.object({
  id: z.string().ulid(),
  activity_id: z.string().ulid(),
  provider_id: z.string().ulid(),
  customer_id: z.string().ulid(),
  start_date: z.string().date(),
  end_date: z.string().date(),
  party_size: z.number().int(),
  status: z.enum(['pending', 'awaiting_payment', 'payment_submitted', 'payment_verifying', 'confirmed', 'cancelled', 'expired']),
  total_price_cents: z.number().int().positive(),
  currency: z.string().default('EUR'),
  expires_at: z.string().datetime().nullable(),
  notes: z.string().nullable(),
  version: z.number().int(),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime()
});

export type CreateReservationRequest = z.infer<typeof CreateReservationSchema>;
export type Reservation = z.infer<typeof ReservationSchema>;
```

### 5.9 Middleware & Validation Pipeline
```ts
// api/src/common/validation.middleware.ts
export function validateRequest(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Request validation failed',
            details: { field_errors: formatZodErrors(error) },
            correlation_id: req.headers['x-correlation-id']
          }
        });
      }
      next(error);
    }
  };
}

// Usage in controller:
@Post('/reservations')
@UseGuards(AuthGuard)
@UseInterceptors(validateRequest(CreateReservationSchema))
async createReservation(@Body() data: CreateReservationRequest) {
  // Implementation
}
```

### 5.10 Authentication & Authorization
```ts
// api/src/auth/auth.guard.ts
@Injectable()
export class AuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = extractTokenFromHeader(request);
    
    try {
      const { data: user } = await supabase.auth.getUser(token);
      request.user = user;
      request.roles = await this.getRolesFromUser(user);
      return true;
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
  }
}

// Role-based access:
@Roles('admin', 'agent')
@UseGuards(AuthGuard, RolesGuard)
```

### 5.11 Rate Limiting & Idempotency
```ts
// api/src/common/idempotency.middleware.ts
@Injectable()
export class IdempotencyMiddleware implements NestMiddleware {
  async use(req: Request, res: Response, next: NextFunction) {
    const idempotencyKey = req.headers['idempotency-key'];
    
    if (idempotencyKey && ['POST', 'PUT', 'PATCH'].includes(req.method)) {
      const cached = await this.redis.get(`idempotency:${idempotencyKey}`);
      if (cached) {
        const response = JSON.parse(cached);
        return res.status(response.status).json(response.body);
      }
      
      // Store response after processing
      res.on('finish', () => {
        this.redis.setex(`idempotency:${idempotencyKey}`, 3600, JSON.stringify({
          status: res.statusCode,
          body: res.locals.responseBody
        }));
      });
    }
    
    next();
  }
}
```

### 5.12 Próximos Pasos
- Implementar generación automática OpenAPI spec desde Zod schemas.
- Configurar SDK generation para panel frontend (openapi-generator).
- Añadir API testing suite (Postman/Insomnia collections).
- Implementar circuit breaker para external services (WhatsApp API).
- Configurar rate limiting avanzado con Redis.
- Sección 6: Observability & Monitoring (métricas específicas, alerting).

Fin Sección 5.

<!-- 6. Observability & Monitoring -->
## 6. Observability & Monitoring

Objetivo: Definir estrategia completa de observabilidad que permita diagnóstico rápido, alerting proactivo y análisis de rendimiento del sistema. Basado en stack Prometheus + Grafana + Loki con métricas de negocio específicas y trazabilidad end-to-end mediante correlation IDs.

### 6.1 Principios de Observabilidad
- **Three Pillars:** Métricas (Prometheus), Logs (Loki + Pino), Traces (futuro Tempo/Jaeger).
- **Business-First Metrics:** KPIs operativos (conversiones, SLA respuesta) antes que métricas puramente técnicas.
- **Correlation IDs:** Propagación request-id desde webhook WhatsApp hasta completion workflows.
- **Structured Logging:** JSON format con campos estándar (level, timestamp, correlation_id, component, action).
- **Alert Fatigue Prevention:** Alertas actionables únicamente; escalation basado en severidad y horario.
- **Self-Healing Where Possible:** Restart automático contenedores, retry automático failures transitorios.
- **Performance Budgets:** Umbrales definidos para latencia API (<200ms p95), throughput mensajes, memoria/CPU.

### 6.2 Métricas de Negocio (Business KPIs)

#### 6.2.1 Métricas Core de Reservas
```prometheus
# Conversion funnel
reservas_conversions_total{stage="inquiry|quote_sent|payment_requested|confirmed", provider_id}
reservas_conversion_rate{from_stage, to_stage, provider_id}

# Revenue tracking
reservas_revenue_cents{provider_id, currency, status="confirmed|cancelled"}
reservas_average_value_cents{provider_id, time_window="24h|7d|30d"}

# Booking velocity
reservas_created_total{provider_id, source="whatsapp|panel"}
reservas_confirmed_duration_seconds{provider_id, quantile="0.5|0.95|0.99"}
reservas_cancellation_rate{provider_id, reason="client|provider|timeout|system"}

# Capacity utilization
activities_capacity_utilization_ratio{activity_id, date}
activities_overbooking_total{activity_id}
```

#### 6.2.2 Métricas Conversacionales
```prometheus
# Conversation engagement
conversations_total{provider_id, initiated_by="customer|provider"}
conversations_response_time_seconds{direction="inbound|outbound", quantile="0.5|0.95"}
conversations_resolution_rate{provider_id, resolved_within="1h|4h|24h"}

# Message volume and quality
messages_total{direction="inbound|outbound", role="user|assistant|provider|system"}
messages_sentiment_score{provider_id, sentiment="positive|neutral|negative"}
conversations_average_length{provider_id, unit="messages|duration_minutes"}

# Intent classification performance
intents_classified_total{intent_label, confidence_bucket="high|medium|low"}
intents_misclassification_rate{intent_label}
```

#### 6.2.3 Métricas de Pagos y Verificación
```prometheus
# Payment processing
payments_total{status="pending|proof_received|confirmed|rejected", provider_id}
payments_verification_duration_seconds{ocr_method="tesseract|manual", quantile="0.95"}
payments_fraud_detection_total{result="clean|suspicious|blocked", risk_score_bucket}

# OCR performance
ocr_accuracy_rate{document_type="transfer|card_payment|other"}
ocr_processing_duration_seconds{quantile="0.5|0.95"}
payment_proofs_manual_review_rate{reason="ocr_failed|suspicious_amount|fraud_detected"}
```

### 6.3 Métricas Técnicas (System Performance)

#### 6.3.1 API Performance
```prometheus
# Request metrics
http_requests_total{method, endpoint, status_code}
http_request_duration_seconds{method, endpoint, quantile="0.5|0.95|0.99"}
http_requests_size_bytes{method, endpoint, quantile="0.95"}

# Error tracking
api_errors_total{endpoint, error_type="validation|auth|business|system"}
api_circuit_breaker_state{service="whatsapp|email|ocr"}
api_rate_limit_exceeded_total{client_type="panel|webhook|system"}

# Database performance
db_query_duration_seconds{operation="select|insert|update|delete", table, quantile="0.95"}
db_connections_active{pool="api|n8n"}
db_slow_queries_total{duration_threshold="1s|5s"}
```

#### 6.3.2 n8n Workflows
```prometheus
# Workflow execution
n8n_workflows_executions_total{workflow_name, status="success|error|timeout"}
n8n_workflow_duration_seconds{workflow_name, quantile="0.5|0.95"}
n8n_nodes_executed_total{workflow_name, node_type, status="success|error"}

# Queue and backlog
n8n_queue_size{queue_type="incoming|ocr|notifications"}
n8n_queue_processing_lag_seconds{queue_type}
n8n_webhooks_received_total{source="whatsapp|payment_gateway", status="processed|failed"}
```

#### 6.3.3 Infrastructure
```prometheus
# Container resources
container_cpu_usage_ratio{service="api|n8n|ocr|proxy"}
container_memory_usage_bytes{service}
container_restarts_total{service, reason="oom|crash|healthcheck"}

# Supabase integration
supabase_requests_total{operation="auth|db|storage", status_code}
supabase_response_duration_seconds{operation, quantile="0.95"}
supabase_storage_usage_bytes{bucket="payment-proofs"}

# Vector operations
pgvector_similarity_queries_total{table="memory_embeddings|intent_embeddings"}
pgvector_index_size_bytes{table}
pgvector_query_duration_seconds{table, quantile="0.95"}
```

### 6.4 Logging Strategy

#### 6.4.1 Log Levels y Estructura
```typescript
// Structured logging format (Pino)
interface LogEntry {
  timestamp: string;
  level: 'debug' | 'info' | 'warn' | 'error' | 'fatal';
  correlation_id: string;
  component: 'api' | 'n8n' | 'ocr' | 'proxy';
  action: string; // 'reservation.create', 'payment.verify', 'message.send'
  
  // Business context
  customer_id?: string;
  reservation_id?: string;
  provider_id?: string;
  
  // Technical context
  duration_ms?: number;
  error_code?: string;
  user_agent?: string;
  ip_address?: string; // hashed for privacy
  
  // PII-safe content
  sanitized_content?: string; // OCR result with sensitive data masked
  metadata?: Record<string, unknown>;
}

// Usage examples:
logger.info({
  correlation_id: 'req_01HZ8K9X...',
  component: 'api',
  action: 'reservation.create',
  customer_id: 'cust_01HZ8K9X...',
  provider_id: 'prov_01HZ8K9X...',
  duration_ms: 156,
  metadata: { party_size: 4, start_date: '2025-09-15' }
}, 'Reservation created successfully');

logger.error({
  correlation_id: 'req_01HZ8K9Y...',
  component: 'ocr',
  action: 'payment_proof.process',
  payment_id: 'pay_01HZ8K9Y...',
  error_code: 'OCR_CONFIDENCE_LOW',
  metadata: { confidence: 0.23, fallback: 'manual_review' }
}, 'OCR processing failed, routing to manual review');
```

#### 6.4.2 Log Aggregation y Retention
```yaml
# Loki configuration
loki:
  ingester:
    chunk_idle_period: 5m
    chunk_retain_period: 30s
    max_chunk_age: 1h
  limits_config:
    retention_period: 30d # API logs
    ingestion_rate_mb: 16
    ingestion_burst_size_mb: 32

# Log streams and labels
stream_labels:
  - service: [api, n8n, ocr, proxy]
  - level: [debug, info, warn, error, fatal]
  - component: [auth, reservations, payments, conversations]
  - environment: [development, staging, production]

# Retention by criticality
retention_policies:
  audit_logs: 2y      # Business compliance
  error_logs: 90d     # Debugging and analysis
  access_logs: 30d    # Security monitoring
  debug_logs: 7d      # Development troubleshooting
```

### 6.5 Dashboards Grafana

#### 6.5.1 Business Dashboard (Reservas KPIs)
```json
{
  "dashboard": {
    "title": "Reservas Business Metrics",
    "panels": [
      {
        "title": "Conversion Funnel (24h)",
        "type": "stat",
        "targets": [
          "rate(reservas_conversions_total{stage=\"inquiry\"}[24h])",
          "rate(reservas_conversions_total{stage=\"confirmed\"}[24h])"
        ],
        "thresholds": { "red": 0.1, "yellow": 0.3, "green": 0.5 }
      },
      {
        "title": "Revenue Trend (7d)",
        "type": "graph",
        "targets": [
          "sum(rate(reservas_revenue_cents{status=\"confirmed\"}[1h])) by (provider_id)"
        ]
      },
      {
        "title": "Response Time SLA",
        "type": "heatmap",
        "targets": [
          "histogram_quantile(0.95, rate(conversations_response_time_seconds_bucket[5m]))"
        ],
        "alert": { "condition": "> 300s", "frequency": "5m" }
      },
      {
        "title": "Payment Success Rate",
        "type": "gauge",
        "targets": [
          "rate(payments_total{status=\"confirmed\"}[1h]) / rate(payments_total[1h])"
        ]
      }
    ]
  }
}
```

#### 6.5.2 Technical Health Dashboard
```json
{
  "dashboard": {
    "title": "System Health & Performance",
    "panels": [
      {
        "title": "API Latency (p95)",
        "type": "graph",
        "targets": [
          "histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) by (endpoint)"
        ],
        "alert": { "condition": "> 0.5s", "for": "2m" }
      },
      {
        "title": "Error Rate by Service",
        "type": "graph",
        "targets": [
          "rate(api_errors_total[5m]) by (endpoint, error_type)"
        ]
      },
      {
        "title": "n8n Workflow Health",
        "type": "table",
        "targets": [
          "rate(n8n_workflows_executions_total{status=\"error\"}[5m]) by (workflow_name)"
        ]
      },
      {
        "title": "Resource Utilization",
        "type": "graph",
        "targets": [
          "container_cpu_usage_ratio by (service)",
          "container_memory_usage_bytes by (service)"
        ]
      }
    ]
  }
}
```

### 6.6 Alerting Strategy

#### 6.6.1 Critical Business Alerts
```yaml
groups:
- name: business_critical
  rules:
  - alert: ReservationConversionDropped
    expr: |
      (
        rate(reservas_conversions_total{stage="confirmed"}[1h]) /
        rate(reservas_conversions_total{stage="inquiry"}[1h])
      ) < 0.1
    for: 10m
    severity: critical
    summary: "Conversion rate dropped below 10%"
    description: "Only {{$value}}% of inquiries converting to confirmed reservations"
    
  - alert: PaymentVerificationBacklog
    expr: n8n_queue_size{queue_type="ocr"} > 20
    for: 5m
    severity: warning
    summary: "Payment verification queue building up"
    
  - alert: CustomerResponseSLABreach
    expr: |
      histogram_quantile(0.95, 
        rate(conversations_response_time_seconds_bucket{direction="outbound"}[5m])
      ) > 300
    for: 2m
    severity: critical
    summary: "Customer response time SLA breached (>5min p95)"
```

#### 6.6.2 Technical System Alerts
```yaml
- name: system_health
  rules:
  - alert: APIHighErrorRate
    expr: |
      rate(api_errors_total[5m]) / rate(http_requests_total[5m]) > 0.05
    for: 2m
    severity: critical
    summary: "API error rate >5%"
    
  - alert: DatabaseSlowQueries
    expr: rate(db_slow_queries_total{duration_threshold="5s"}[5m]) > 1
    for: 1m
    severity: warning
    summary: "Database experiencing slow queries"
    
  - alert: SupabaseConnectivityIssue
    expr: |
      rate(supabase_requests_total{status_code=~"5.."}[5m]) > 0.1
    for: 30s
    severity: critical
    summary: "Supabase connectivity degraded"
    
  - alert: ContainerRestartLoop
    expr: rate(container_restarts_total[10m]) > 0.1
    for: 0s # Immediate alert
    severity: critical
    summary: "Container {{$labels.service}} restarting frequently"
```

### 6.7 Tracing & Distributed Requests

#### 6.7.1 Correlation ID Propagation
```typescript
// Middleware correlation ID
export class CorrelationMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const correlationId = req.headers['x-correlation-id'] as string || 
                         `req_${ulid()}`;
    
    req.correlationId = correlationId;
    res.setHeader('X-Correlation-ID', correlationId);
    
    // Inject into AsyncLocalStorage for automatic propagation
    this.asyncLocalStorage.run({ correlationId }, () => {
      next();
    });
  }
}

// n8n workflow correlation
const webhookData = {
  correlationId: headers['x-correlation-id'],
  originalPayload: body,
  timestamp: new Date().toISOString()
};

// Database audit with correlation
await auditLog.create({
  entity_type: 'reservation',
  entity_id: reservation.id,
  action: 'status_transition',
  correlation_id: correlationId,
  metadata: { from: 'pending', to: 'confirmed' }
});
```

#### 6.7.2 Performance Profiling
```typescript
// Request timing middleware
export class TimingMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const startTime = process.hrtime.bigint();
    
    res.on('finish', () => {
      const duration = Number(process.hrtime.bigint() - startTime) / 1e6; // ms
      
      // Prometheus metric
      httpRequestDuration.observe(
        { method: req.method, endpoint: req.route?.path, status: res.statusCode },
        duration / 1000 // seconds
      );
      
      // Structured log
      logger.info({
        correlation_id: req.correlationId,
        component: 'api',
        action: 'request.completed',
        duration_ms: Math.round(duration),
        endpoint: req.route?.path,
        status_code: res.statusCode,
        user_agent: req.headers['user-agent']
      }, `${req.method} ${req.route?.path} completed`);
    });
    
    next();
  }
}
```

### 6.8 Health Checks & Circuit Breakers

#### 6.8.1 Health Check Endpoints
```typescript
@Controller('health')
export class HealthController {
  @Get()
  async basic(): Promise<{ status: string; timestamp: string }> {
    return {
      status: 'ok',
      timestamp: new Date().toISOString()
    };
  }
  
  @Get('detailed')
  @Roles('admin')
  async detailed(): Promise<HealthCheckResult> {
    const results = await Promise.allSettled([
      this.checkDatabase(),
      this.checkSupabase(),
      this.checkRedis(),
      this.checkN8n(),
      this.checkOCRService()
    ]);
    
    return {
      status: results.every(r => r.status === 'fulfilled') ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      checks: {
        database: this.extractResult(results[0]),
        supabase: this.extractResult(results[1]),
        redis: this.extractResult(results[2]),
        n8n: this.extractResult(results[3]),
        ocr: this.extractResult(results[4])
      }
    };
  }
  
  private async checkDatabase(): Promise<ServiceHealth> {
    const start = Date.now();
    try {
      await this.db.raw('SELECT 1');
      return {
        status: 'healthy',
        latency_ms: Date.now() - start,
        message: 'Database connection OK'
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        latency_ms: Date.now() - start,
        message: error.message
      };
    }
  }
}
```

#### 6.8.2 Circuit Breaker Implementation
```typescript
@Injectable()
export class CircuitBreakerService {
  private breakers = new Map<string, CircuitBreakerState>();
  
  async execute<T>(
    serviceName: string,
    operation: () => Promise<T>,
    options: CircuitBreakerOptions = {}
  ): Promise<T> {
    const breaker = this.getOrCreateBreaker(serviceName, options);
    
    if (breaker.state === 'OPEN') {
      if (Date.now() - breaker.lastFailureTime < breaker.timeout) {
        throw new ServiceUnavailableException(`Circuit breaker OPEN for ${serviceName}`);
      }
      breaker.state = 'HALF_OPEN';
    }
    
    try {
      const result = await operation();
      this.onSuccess(breaker);
      return result;
    } catch (error) {
      this.onFailure(breaker);
      throw error;
    }
  }
  
  private onFailure(breaker: CircuitBreakerState) {
    breaker.failureCount++;
    breaker.lastFailureTime = Date.now();
    
    if (breaker.failureCount >= breaker.failureThreshold) {
      breaker.state = 'OPEN';
      
      // Emit metric
      circuitBreakerState.set(
        { service: breaker.serviceName },
        breaker.state === 'OPEN' ? 1 : 0
      );
    }
  }
}
```

### 6.9 Performance Monitoring & Optimization

#### 6.9.1 Database Query Analysis
```sql
-- Slow query monitoring (periodic execution)
SELECT 
  query,
  calls,
  total_time,
  mean_time,
  min_time,
  max_time,
  stddev_time,
  rows
FROM pg_stat_statements 
WHERE calls > 100 
  AND mean_time > 100  -- >100ms average
ORDER BY mean_time DESC
LIMIT 20;

-- Index usage analysis
SELECT 
  schemaname,
  tablename,
  indexname,
  idx_tup_read,
  idx_tup_fetch,
  CASE 
    WHEN idx_tup_read = 0 THEN 0 
    ELSE round((idx_tup_fetch::float / idx_tup_read) * 100, 2) 
  END as efficiency_pct
FROM pg_stat_user_indexes 
WHERE idx_tup_read > 0
ORDER BY efficiency_pct ASC;
```

#### 6.9.2 Vector Performance Monitoring
```typescript
// pgvector performance tracking
export class VectorMetricsCollector {
  async recordSimilarityQuery(
    table: string,
    queryVector: number[],
    limit: number,
    duration: number,
    resultCount: number
  ) {
    // Prometheus metrics
    pgvectorQueryDuration.observe(
      { table, operation: 'similarity' },
      duration / 1000
    );
    
    pgvectorSimilarityQueries.inc({
      table,
      result_count_bucket: this.getBucket(resultCount, [0, 10, 50, 100])
    });
    
    // Log slow queries
    if (duration > 1000) { // >1s
      logger.warn({
        component: 'pgvector',
        action: 'similarity_query.slow',
        table,
        duration_ms: duration,
        limit,
        result_count: resultCount,
        vector_dimensions: queryVector.length
      }, 'Slow vector similarity query detected');
    }
  }
}
```

### 6.10 Deployment & Rollback Monitoring

#### 6.10.1 Deployment Health Tracking
```yaml
# Deployment success metrics
deployment_status{service, version, status="success|failed|rolled_back"}
deployment_duration_seconds{service, stage="build|test|deploy"}

# Canary deployment monitoring
canary_error_rate{service, version}
canary_latency_p95{service, version}
canary_traffic_percentage{service}

# Health check during deployment
post_deploy_health_checks_total{service, check_type, result="pass|fail"}
```

#### 6.10.2 Rollback Triggers
```yaml
- name: deployment_health
  rules:
  - alert: CanaryDeploymentHighErrors
    expr: |
      rate(api_errors_total{version=~"canary.*"}[5m]) > 
      rate(api_errors_total{version!~"canary.*"}[5m]) * 2
    for: 2m
    severity: critical
    summary: "Canary deployment showing high error rates"
    
  - alert: PostDeploymentHealthFailing
    expr: |
      rate(post_deploy_health_checks_total{result="fail"}[5m]) > 0
    for: 30s
    severity: critical
    summary: "Post-deployment health checks failing"
```

### 6.11 Próximos Pasos
- Implementar distributed tracing con Tempo/Jaeger para workflows complejos.
- Configurar automated anomaly detection (Prometheus + ML models).
- Añadir synthetic monitoring (health checks externos).
- Implementar chaos engineering (random failures para resilience testing).
- Desarrollar runbooks automatizados para alertas comunes.
- Sección 7: Security & Compliance (hardening, GDPR, penetration testing).

Fin Sección 6.

<!-- 7. Security & Compliance -->
## 7. Security & Compliance

Objetivo: Definir estrategia integral de seguridad que proteja datos PII, cumpla con GDPR, implemente defensa en profundidad y establezca procedimientos de respuesta a incidentes. Enfoque pragmático adaptado al contexto (VPS + servicios gestionados) sin sobre-ingeniería temprana.

### 7.1 Principios de Seguridad
- **Defense in Depth:** Múltiples capas de protección (network, application, data, identity).
- **Least Privilege:** Acceso mínimo necesario para cada rol y servicio.
- **Zero Trust Network:** Validación explícita de todas las conexiones, incluso internas.
- **Privacy by Design:** Minimización PII desde diseño; cifrado por defecto; retención controlada.
- **Incident Response:** Procedimientos documentados para detección, contención y recuperación.
- **Compliance as Code:** Políticas automatizadas donde sea posible (RLS, retention, access logs).
- **Security Awareness:** Training básico para operadores del panel; documentación amenazas comunes.

### 7.2 Threat Model & Risk Assessment

#### 7.2.1 Assets Críticos
| Asset | Valor | Impacto Compromiso | Probabilidad |
|-------|-------|-------------------|-------------|
| **Customer PII** (phone, name) | Alto | Regulatorio (GDPR) + reputacional | Medio |
| **Payment Proofs** (comprobantes) | Alto | Financiero + legal (disputas) | Medio |
| **Conversation History** | Medio | Privacidad + competitivo | Bajo |
| **Provider Business Data** | Medio | Competitivo + operacional | Bajo |
| **System Credentials** | Crítico | Acceso total + lateral movement | Alto |
| **API Keys** (WhatsApp, Supabase) | Crítico | Interrupción servicio + costi | Medio |

#### 7.2.2 Threat Actors & Attack Vectors
```
1. EXTERNAL ATTACKERS
   - Web Application Attacks: SQLi, XSS, CSRF, API abuse
   - Credential Stuffing: panel login, API keys exposure
   - Data Exfiltration: scraping PII, payment proofs
   
2. INTERNAL THREATS
   - Malicious Insiders: operators accessing unauthorized data
   - Accidental Exposure: misconfiguración, logs verbose
   
3. SUPPLY CHAIN
   - Dependency Vulnerabilities: npm packages, Docker images
   - Third-party Service Compromise: Supabase, WhatsApp API
   
4. COMPLIANCE VIOLATIONS
   - GDPR Non-compliance: retention excessive, consent missing
   - Data Residency: almacenamiento fuera UE
```

#### 7.2.3 Risk Matrix
```
         Low Impact    Medium Impact    High Impact
High Probability:    API DoS          Credential Leak   Customer PII Breach
Med Probability:     Config Drift     Payment Fraud     Ransom/Encryption  
Low Probability:     Minor Bugs       Service Outage    Full System Comp.
```

### 7.3 Network Security

#### 7.3.1 VPS Hardening
```yaml
# Firewall rules (iptables/ufw)
allowed_ports:
  - 22: SSH (key-only, rate limited)
  - 80: HTTP (redirect to HTTPS)
  - 443: HTTPS (API, panel, webhooks)
  - 3000: n8n UI (VPN/IP restricted)
  - 9090: Prometheus (internal only)
  - 3100: Grafana (auth required)

blocked_by_default:
  - All other inbound traffic
  - All outbound except: 80, 443, 53 (DNS), 123 (NTP)

ssh_hardening:
  - PasswordAuthentication: no
  - PermitRootLogin: no
  - AllowUsers: deployer, monitoring
  - MaxAuthTries: 3
  - ClientAliveInterval: 300
```

#### 7.3.2 TLS/SSL Configuration
```yaml
# Reverse proxy TLS (Caddy/NGINX)
tls_policy:
  min_version: "1.2"
  ciphers: "ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384"
  hsts: "max-age=31536000; includeSubDomains; preload"
  
certificates:
  - type: "Let's Encrypt"
    domains: ["api.reservas.domain.com", "panel.reservas.domain.com"]
    auto_renewal: true
    
headers:
  X-Frame-Options: "DENY"
  X-Content-Type-Options: "nosniff"
  X-XSS-Protection: "1; mode=block"
  Referrer-Policy: "strict-origin-when-cross-origin"
  Content-Security-Policy: "default-src 'self'; img-src 'self' data:; script-src 'self'"
```

#### 7.3.3 Internal Service Communication
```yaml
# Docker network isolation
networks:
  frontend:
    - reverse-proxy
    - panel (Next.js)
  backend:
    - api (NestJS)
    - n8n
    - ocr-worker
  data:
    - prometheus
    - grafana
    - loki
  # Supabase: external managed (TLS required)

service_auth:
  - API ↔ Supabase: service role key (env var)
  - n8n ↔ API: internal JWT (rotating)
  - OCR ↔ API: shared secret (rotating)
  - Monitoring: basic auth (Grafana) + IP restriction
```

### 7.4 Application Security

#### 7.4.1 Authentication & Authorization
```typescript
// Multi-layer auth strategy
interface SecurityConfig {
  // Panel users (Supabase Auth)
  panel: {
    provider: 'supabase-auth';
    mfa_required: boolean; // true for admin
    session_timeout: '4h';
    roles: ['admin', 'agent', 'viewer'];
  };
  
  // API authentication
  api: {
    webhook_endpoints: {
      whatsapp: 'signature_verification'; // Meta webhook signature
      internal: 'bearer_jwt'; // Supabase service role
    };
    rate_limiting: {
      global: '1000/hour';
      per_ip: '100/hour';
      per_user: '500/hour';
    };
  };
  
  // Service-to-service
  internal: {
    n8n_api: 'rotating_jwt'; // 24h rotation
    ocr_worker: 'hmac_signature';
    monitoring: 'basic_auth + ip_whitelist';
  };
}

// Role-based access control (RBAC)
const permissions = {
  admin: ['*'], // Full access
  agent: [
    'reservations:read',
    'reservations:update_status',
    'customers:read',
    'conversations:read',
    'conversations:respond',
    'payments:read'
  ],
  viewer: [
    'reservations:read',
    'customers:read',
    'conversations:read',
    'analytics:dashboard'
  ]
};
```

#### 7.4.2 Input Validation & Sanitization
```typescript
// API input validation layers
const validationLayers = {
  // 1. Schema validation (Zod)
  schema: 'strict_typing + business_rules',
  
  // 2. Sanitization
  sanitize: {
    phone_numbers: 'e164_normalization',
    text_content: 'html_entities + length_limits',
    file_uploads: 'content_type + size + virus_scan',
    ocr_results: 'pii_redaction + sensitive_pattern_detection'
  },
  
  // 3. Business logic validation
  business_rules: {
    reservation_dates: 'future_only + availability_check',
    payment_amounts: 'positive + currency_validation + fraud_detection',
    file_size: 'max_10mb + allowed_extensions'
  }
};

// SQL injection prevention
const dbSecurity = {
  query_builder: 'parameterized_queries_only', // Zod + Supabase client
  raw_queries: 'prohibited_in_application',
  connection: 'least_privilege_db_user',
  rls: 'row_level_security_enabled' // Future Supabase RLS
};
```

#### 7.4.3 File Upload Security
```typescript
// Payment proof upload hardening
interface FileUploadSecurity {
  validation: {
    allowed_types: ['image/jpeg', 'image/png', 'application/pdf'];
    max_size: 10 * 1024 * 1024; // 10MB
    filename_sanitization: true;
    content_type_verification: true; // Check magic bytes
  };
  
  storage: {
    bucket: 'payment-proofs-quarantine'; // Initial upload
    virus_scan: 'clamav_integration'; // Before moving to main bucket
    encryption: 'supabase_managed_kms';
    signed_urls: {
      upload: '15min_expiry';
      download: '1hour_expiry + auth_required';
    };
  };
  
  processing: {
    ocr_sandboxing: 'isolated_container';
    metadata_extraction: 'exif_strip + file_analysis';
    suspicious_content_detection: 'ml_based_fraud_detection';
  };
}
```

### 7.5 Data Protection & Privacy

#### 7.5.1 GDPR Compliance Implementation
```typescript
// Data classification and handling
interface GDPRCompliance {
  data_categories: {
    personal_data: {
      fields: ['phone_e164', 'customer.name'];
      legal_basis: 'legitimate_interest'; // Service provision
      retention: '2_years_after_last_interaction';
      processing_location: 'eu_only';
    };
    
    special_categories: {
      fields: []; // None currently
      legal_basis: 'n/a';
    };
    
    financial_data: {
      fields: ['payment_proofs.storage_path', 'ocr_text'];
      legal_basis: 'contract_performance';
      retention: '7_years'; // Tax law requirement
      encryption: 'required';
    };
    
    metadata: {
      fields: ['ip_addresses', 'user_agent', 'correlation_ids'];
      legal_basis: 'legitimate_interest';
      retention: '30_days';
      pseudonymization: 'hash_with_salt';
    };
  };
  
  data_subject_rights: {
    access: 'api_endpoint_gdpr_export';
    rectification: 'customer_self_service + admin_panel';
    erasure: 'soft_delete + anonymization_job';
    portability: 'json_export_format';
    objection: 'opt_out_flag + processing_halt';
  };
  
  breach_notification: {
    detection: 'automated_alerts + manual_reporting';
    assessment: '72_hour_timeline';
    notification: 'supervisory_authority + data_subjects';
    documentation: 'incident_register + evidence_preservation';
  };
}
```

#### 7.5.2 PII Minimization & Pseudonymization
```sql
-- Database-level privacy controls
CREATE OR REPLACE FUNCTION anonymize_customer_data(retention_days INT DEFAULT 730)
RETURNS TABLE(processed_count INT) AS $$
BEGIN
  -- Pseudonymize old customer data
  UPDATE customers 
  SET 
    phone_e164 = 'ANONYMIZED_' || id,
    name = NULL
  WHERE created_at < NOW() - INTERVAL '1 day' * retention_days
    AND phone_e164 NOT LIKE 'ANONYMIZED_%';
  
  GET DIAGNOSTICS processed_count = ROW_COUNT;
  
  -- Keep phone_hash_sha256 for analytics (irreversible)
  -- Audit log entry
  INSERT INTO audit_log (entity_type, action, metadata)
  VALUES ('customers', 'bulk_anonymization', 
          jsonb_build_object('processed_count', processed_count));
  
  RETURN NEXT;
END;
$$ LANGUAGE plpgsql;

-- Log sanitization for PII
CREATE OR REPLACE FUNCTION sanitize_log_entry(log_content TEXT)
RETURNS TEXT AS $$
BEGIN
  -- Remove phone numbers (E.164 format)
  log_content := regexp_replace(log_content, '\+[1-9]\d{1,14}', '***PHONE***', 'g');
  
  -- Remove potential IBAN/account numbers
  log_content := regexp_replace(log_content, '[A-Z]{2}\d{2}[A-Z0-9]{4}\d{7}[A-Z0-9]{1,}', '***IBAN***', 'g');
  
  -- Remove email addresses
  log_content := regexp_replace(log_content, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}', '***EMAIL***', 'g');
  
  RETURN log_content;
END;
$$ LANGUAGE plpgsql;
```

#### 7.5.3 Encryption Strategy
```yaml
encryption_layers:
  # Data at rest
  database: 'supabase_managed_encryption' # AES-256
  file_storage: 'supabase_storage_encryption' # Customer-managed keys future
  backups: 'encrypted_by_default'
  
  # Data in transit
  api_calls: 'tls_1.3_minimum'
  internal_services: 'tls_mutual_auth' # Future enhancement
  webhook_payloads: 'https_only + signature_verification'
  
  # Application level
  sensitive_fields:
    - field: 'customers.phone_e164'
      method: 'deterministic_encryption' # Future: search capability
    - field: 'payment_proofs.ocr_text'
      method: 'application_layer_encryption' # Before DB storage
    - field: 'audit_log.diff'
      method: 'envelope_encryption' # Separate key per record
  
  key_management:
    provider: 'supabase_vault' # Initially; future: dedicated KMS
    rotation: 'annual_automatic'
    access_logging: 'all_key_operations'
```

### 7.6 Monitoring & Incident Response

#### 7.6.1 Security Monitoring
```yaml
# Security-specific metrics and alerts
security_metrics:
  authentication:
    - failed_login_attempts{user, ip, rate}
    - successful_login_anomalies{user, location, time}
    - session_duration_outliers{user, duration}
    - mfa_bypass_attempts{user}
  
  authorization:
    - privilege_escalation_attempts{user, requested_role}
    - unauthorized_api_access{endpoint, user, ip}
    - data_access_anomalies{table, user, row_count}
  
  data_protection:
    - pii_access_events{table, user, query_type}
    - gdpr_request_volume{type, status}
    - data_export_size_anomalies{user, size_mb}
    - encryption_key_usage{operation, frequency}
  
  infrastructure:
    - unusual_network_connections{source_ip, destination, port}
    - container_escape_attempts{container, user}
    - file_system_modifications{path, process}
    - resource_consumption_spikes{service, resource_type}

# Automated threat detection
intrusion_detection:
  rate_limiting_violations:
    threshold: '100_requests_per_minute'
    action: 'temporary_ip_block'
    duration: '15_minutes'
  
  sql_injection_patterns:
    detection: 'query_analysis + pattern_matching'
    action: 'block_request + alert_admin'
  
  credential_stuffing:
    detection: 'failed_login_clustering'
    threshold: '5_failures_per_ip_per_hour'
    action: 'captcha_challenge + ip_slow_down'
  
  data_exfiltration:
    detection: 'large_query_results + rapid_succession'
    threshold: '1000_records_per_minute'
    action: 'rate_limit + admin_notification'
```

#### 7.6.2 Incident Response Plan
```yaml
incident_classification:
  P0_CRITICAL:
    - Active data breach (PII exposed)
    - Ransom/encryption attack
    - Complete service unavailability
    - Payment system compromise
    
  P1_HIGH:
    - Unauthorized admin access
    - API keys compromised  
    - Data integrity issues
    - Significant GDPR violation
    
  P2_MEDIUM:
    - Repeated failed intrusion attempts
    - Minor data exposure (non-PII)
    - Service degradation
    - Configuration drift
    
  P3_LOW:
    - Single failed attack
    - Minor compliance gap
    - Performance issues
    - Non-security bugs

response_procedures:
  detection:
    automated: 'prometheus_alerts + log_analysis'
    manual: 'user_reports + admin_observation'
    
  triage: # Within 15 minutes
    assess_severity: 'impact_and_urgency_matrix'
    initial_containment: 'isolate_affected_systems'
    stakeholder_notification: 'admin_team + provider_contacts'
    
  investigation: # Within 2 hours
    evidence_collection: 'logs + system_snapshots + network_captures'
    root_cause_analysis: 'timeline_reconstruction + attack_vector_id'
    impact_assessment: 'affected_data + customer_count + business_impact'
    
  containment: # Within 4 hours
    system_isolation: 'network_segmentation + service_shutdown'
    credential_rotation: 'api_keys + db_passwords + certificates'
    patch_deployment: 'emergency_fixes + configuration_updates'
    
  recovery: # Within 24 hours
    system_restoration: 'clean_backups + verified_integrity'
    service_validation: 'functionality_tests + security_verification'
    monitoring_enhancement: 'improved_detection + additional_alerts'
    
  post_incident: # Within 1 week
    documentation: 'incident_report + lessons_learned'
    compliance_notification: 'gdpr_breach_notification_if_required'
    process_improvement: 'updated_procedures + training_updates'
```

### 7.7 Vulnerability Management

#### 7.7.1 Dependency Scanning
```yaml
# Automated security scanning
dependency_management:
  npm_audit:
    frequency: 'daily'
    action: 'auto_fix_low_severity + alert_high_severity'
    
  docker_scanning:
    base_images: 'official_images_only + security_updates'
    vulnerability_db: 'trivy + grype'
    policy: 'no_critical_vulnerabilities_in_production'
    
  infrastructure_scanning:
    terraform: 'checkov + tfsec'
    kubernetes: 'kube-bench + polaris' # Future if K8s adopted
    
security_policies:
  dependency_updates:
    critical: 'immediate_patching'
    high: 'within_7_days'
    medium: 'within_30_days'
    low: 'next_maintenance_window'
    
  zero_day_response:
    assessment: 'within_4_hours'
    mitigation: 'temporary_workarounds + monitoring'
    patching: 'emergency_deployment_process'
```

#### 7.7.2 Penetration Testing
```yaml
# Security testing strategy
penetration_testing:
  frequency: 'annual + after_major_releases'
  scope:
    - Web application (panel + API)
    - Infrastructure (VPS + network)
    - Social engineering (limited scope)
  
  methodology: 'OWASP_Testing_Guide + PTES'
  
  automated_scanning:
    tools: ['OWASP ZAP', 'Nuclei', 'Nmap']
    frequency: 'weekly'
    integration: 'CI/CD pipeline + pre-deployment'
  
  findings_management:
    triage: 'risk_based_prioritization'
    tracking: 'issue_tracker + remediation_timeline'
    verification: 'retest_after_fix + regression_testing'

# Bug bounty program (future consideration)
bug_bounty:
  scope: 'public_endpoints + defined_assets'
  exclusions: 'social_engineering + physical_access + third_party_services'
  rewards: 'monetary_based_on_severity'
  disclosure: 'coordinated_90_day_timeline'
```

### 7.8 Compliance Auditing

#### 7.8.1 Audit Logging
```typescript
// Comprehensive audit trail
interface AuditEvent {
  event_id: string; // ULID
  timestamp: string; // ISO 8601
  actor: {
    type: 'user' | 'system' | 'service';
    id: string;
    ip_address?: string; // Hashed for privacy
    user_agent?: string;
  };
  
  action: {
    type: 'create' | 'read' | 'update' | 'delete' | 'login' | 'logout' | 'export';
    resource: string; // 'customers', 'reservations', etc.
    resource_id?: string;
    details: Record<string, unknown>;
  };
  
  result: {
    status: 'success' | 'failure' | 'partial';
    error_code?: string;
    affected_records?: number;
  };
  
  context: {
    correlation_id: string;
    session_id?: string;
    api_version: string;
    data_classification: 'public' | 'internal' | 'confidential' | 'restricted';
  };
}

// Critical events requiring audit
const auditableEvents = [
  'customer.create', 'customer.update', 'customer.delete',
  'payment_proof.upload', 'payment_proof.download', 'payment_proof.verify',
  'reservation.status_change', 'reservation.cancel',
  'user.login', 'user.logout', 'user.permission_change',
  'data.export', 'data.anonymization', 'gdpr.request',
  'system.configuration_change', 'security.incident'
];
```

#### 7.8.2 Compliance Reporting
```sql
-- GDPR compliance queries
-- Data processing inventory
CREATE VIEW gdpr_data_inventory AS
SELECT 
  'customers' as table_name,
  'personal_data' as category,
  COUNT(*) as record_count,
  MIN(created_at) as oldest_record,
  MAX(created_at) as newest_record,
  'legitimate_interest' as legal_basis,
  '2_years' as retention_period
FROM customers
WHERE phone_e164 NOT LIKE 'ANONYMIZED_%'

UNION ALL

SELECT 
  'payment_proofs' as table_name,
  'financial_data' as category,
  COUNT(*) as record_count,
  MIN(created_at) as oldest_record,
  MAX(created_at) as newest_record,
  'contract_performance' as legal_basis,
  '7_years' as retention_period
FROM payment_proofs;

-- Data subject requests tracking
CREATE TABLE gdpr_requests (
  id TEXT PRIMARY KEY,
  request_type TEXT NOT NULL CHECK (request_type IN ('access', 'rectification', 'erasure', 'portability', 'objection')),
  customer_id TEXT,
  requester_email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'rejected')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Compliance monitoring
SELECT 
  DATE_TRUNC('month', requested_at) as month,
  request_type,
  COUNT(*) as request_count,
  AVG(EXTRACT(EPOCH FROM (completed_at - requested_at))/86400) as avg_response_days
FROM gdpr_requests 
WHERE completed_at IS NOT NULL
GROUP BY DATE_TRUNC('month', requested_at), request_type
ORDER BY month DESC;
```

### 7.9 Security Training & Awareness

#### 7.9.1 Team Training Program
```yaml
security_training:
  all_team_members:
    - GDPR basics and data handling
    - Password security and MFA setup
    - Phishing recognition and reporting
    - Incident reporting procedures
    
  developers:
    - Secure coding practices (OWASP Top 10)
    - API security and input validation
    - Dependency management and vulnerability scanning
    - Infrastructure security best practices
    
  operators:
    - Panel user management and permissions
    - Data access logging and monitoring
    - Customer data privacy requirements
    - Incident response procedures
    
  frequency: 'quarterly_updates + annual_comprehensive'
  
  simulations:
    phishing_tests: 'monthly_random_selection'
    security_drills: 'quarterly_incident_response'
    
compliance_documentation:
  policies:
    - Data Protection Policy
    - Information Security Policy  
    - Incident Response Plan
    - Acceptable Use Policy
    
  procedures:
    - GDPR Data Subject Request Handling
    - Security Incident Response
    - Vulnerability Management
    - Access Control Management
    
  review_cycle: 'annual_review + update_as_needed'
```

### 7.10 Future Security Enhancements

#### 7.10.1 Advanced Security Features (Roadmap)
```yaml
# Phase 2 enhancements (6-12 months)
advanced_features:
  identity_management:
    - Single Sign-On (SSO) integration
    - Advanced MFA (hardware tokens)
    - Just-in-time (JIT) access
    
  data_protection:
    - Field-level encryption
    - Customer-managed encryption keys
    - Data loss prevention (DLP)
    
  threat_detection:
    - Machine learning anomaly detection
    - User behavior analytics (UBA)
    - Advanced persistent threat (APT) detection
    
  compliance:
    - SOC 2 Type II certification
    - ISO 27001 preparation
    - Additional privacy frameworks (CCPA, etc.)

# Phase 3 enhancements (12+ months)
enterprise_features:
  security_operations:
    - Security Operations Center (SOC)
    - Security Information and Event Management (SIEM)
    - Automated incident response (SOAR)
    
  governance:
    - Risk management framework
    - Third-party security assessments
    - Supply chain security program
```

### 7.11 Próximos Pasos
- Implementar configuración VPS hardening y firewall rules.
- Configurar monitoring de seguridad (alertas intrusión, access anomalies).
- Documentar procedimientos GDPR (data subject requests, breach notification).
- Establecer rotación de credenciales y secrets management.
- Planificar primera auditoría de seguridad externa (6 meses).
- Sección 8: Deployment & DevOps (CI/CD, infrastructure automation, environments).

Fin Sección 7.

<!-- 8. Deployment & DevOps -->
## 8. Deployment & DevOps

Objetivo: Definir estrategia completa de deployment, CI/CD, gestión de entornos e infraestructura como código para garantizar entregas confiables, rollbacks seguros y escalabilidad operativa del sistema de reservas WhatsApp.

### 8.1 Principios DevOps
- **Infrastructure as Code:** Toda infraestructura versionada y reproducible mediante Terraform + Docker Compose.
- **GitOps Workflow:** Deployments automáticos triggered por merge a ramas específicas (main→production, develop→staging).
- **Immutable Infrastructure:** Contenedores inmutables con versioning; rollback mediante cambio de image tag.
- **Blue-Green Deployments:** Zero-downtime deployments con health checks y automatic rollback en caso de fallo.
- **Environment Parity:** Máxima similitud entre staging y production para reducir "works on my machine".
- **Observability-First Deployments:** Métricas y logs configurados antes que la aplicación; monitoring de deployment success.
- **Security by Default:** Secrets management centralizado, images escaneadas, networks aisladas.
- **Gradual Rollouts:** Feature flags para separar deployment de release; canary deployments para cambios críticos.

### 8.2 Arquitectura de Entornos

#### 8.2.1 Entornos y Propósito
| Entorno | Propósito | Infrastructure | Data Strategy | Access |
|---------|-----------|----------------|---------------|---------|
| **Local** | Desarrollo individual | Docker Compose + SQLite/Postgres local | Synthetic data + DB seeds | Developer workstation |
| **Development** | Integration testing continuo | Shared VPS + Supabase development project | Refreshed weekly from production subset | Team developers |
| **Staging** | Pre-production validation | Production-like VPS + Supabase staging project | Production-like data (anonymized) | QA + Product team |
| **Production** | Live system | Dedicated VPS + Supabase production project | Real customer data | Admin + monitoring only |

#### 8.2.2 Environment Configuration Strategy
```bash
# Environment variables per service
# Base configuration (docker-compose.yml)
services:
  api:
    environment:
      - NODE_ENV=${NODE_ENV:-development}
      - SUPABASE_URL=${SUPABASE_URL}
      - SUPABASE_SERVICE_KEY=${SUPABASE_SERVICE_KEY}
      - SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}
      - WHATSAPP_ACCESS_TOKEN=${WHATSAPP_ACCESS_TOKEN}
      - WHATSAPP_WEBHOOK_VERIFY_TOKEN=${WHATSAPP_WEBHOOK_VERIFY_TOKEN}
      - JWT_SECRET=${JWT_SECRET}
      - ENCRYPTION_KEY=${ENCRYPTION_KEY}
      - CORS_ORIGINS=${CORS_ORIGINS}
      - LOG_LEVEL=${LOG_LEVEL:-info}
      - METRICS_ENABLED=${METRICS_ENABLED:-true}

  n8n:
    environment:
      - N8N_BASIC_AUTH_ACTIVE=${N8N_BASIC_AUTH_ACTIVE:-true}
      - N8N_BASIC_AUTH_USER=${N8N_BASIC_AUTH_USER}
      - N8N_BASIC_AUTH_PASSWORD=${N8N_BASIC_AUTH_PASSWORD}
      - WEBHOOK_URL=${N8N_WEBHOOK_URL}
      - N8N_ENCRYPTION_KEY=${N8N_ENCRYPTION_KEY}
      - EXECUTIONS_DATA_PRUNE=${N8N_EXECUTIONS_DATA_PRUNE:-true}
      - EXECUTIONS_DATA_MAX_AGE=${N8N_EXECUTIONS_DATA_MAX_AGE:-336}
```

### 8.3 Containerization Strategy

#### 8.3.1 Docker Images Optimization
```dockerfile
# api/Dockerfile (Multi-stage build)
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
COPY packages/shared-types ./packages/shared-types
COPY apps/api ./apps/api
RUN npm ci --only=production && \
    npm run build:api

FROM node:20-alpine AS runtime
RUN apk add --no-cache dumb-init curl
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s \
  CMD curl -f http://localhost:3000/health || exit 1
ENTRYPOINT ["dumb-init", "node", "dist/main.js"]
```

#### 8.3.2 Docker Compose Structure
```yaml
# docker-compose.yml (Base configuration)
version: '3.8'
services:
  reverse-proxy:
    image: caddy:2.7-alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./infra/Caddyfile:/etc/caddy/Caddyfile
      - caddy_data:/data
      - caddy_config:/config
    restart: unless-stopped

  api:
    build:
      context: .
      dockerfile: apps/api/Dockerfile
    environment:
      - NODE_ENV=production
    volumes:
      - ./logs:/app/logs
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3

  panel:
    build:
      context: .
      dockerfile: apps/panel/Dockerfile
    restart: unless-stopped

  n8n:
    image: n8nio/n8n:1.70.0
    environment:
      - N8N_HOST=n8n.${DOMAIN}
      - WEBHOOK_URL=https://${DOMAIN}/webhook
    volumes:
      - n8n_data:/home/node/.n8n
    restart: unless-stopped

  ocr-worker:
    build:
      context: .
      dockerfile: services/ocr/Dockerfile
    environment:
      - TESSERACT_CONFIG_DIR=/usr/share/tesseract-ocr/configs
    restart: unless-stopped

  prometheus:
    image: prom/prometheus:v2.53.0
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
      - '--storage.tsdb.path=/prometheus'
      - '--web.console.libraries=/etc/prometheus/console_libraries'
      - '--web.console.templates=/etc/prometheus/consoles'
      - '--storage.tsdb.retention.time=30d'
    volumes:
      - ./infra/prometheus.yml:/etc/prometheus/prometheus.yml
      - prometheus_data:/prometheus
    restart: unless-stopped

  grafana:
    image: grafana/grafana:11.0.0
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=${GRAFANA_ADMIN_PASSWORD}
      - GF_INSTALL_PLUGINS=grafana-piechart-panel
    volumes:
      - grafana_data:/var/lib/grafana
      - ./infra/grafana/dashboards:/etc/grafana/provisioning/dashboards
      - ./infra/grafana/datasources:/etc/grafana/provisioning/datasources
    restart: unless-stopped

  loki:
    image: grafana/loki:2.9.0
    command: -config.file=/etc/loki/local-config.yaml
    volumes:
      - ./infra/loki-config.yaml:/etc/loki/local-config.yaml
      - loki_data:/loki
    restart: unless-stopped

  promtail:
    image: grafana/promtail:2.9.0
    volumes:
      - /var/log:/var/log:ro
      - ./logs:/app/logs:ro
      - ./infra/promtail-config.yaml:/etc/promtail/config.yml
    command: -config.file=/etc/promtail/config.yml
    restart: unless-stopped

volumes:
  caddy_data:
  caddy_config:
  n8n_data:
  prometheus_data:
  grafana_data:
  loki_data:

networks:
  default:
    name: reservas-network
```

### 8.4 CI/CD Pipeline

#### 8.4.1 GitHub Actions Workflow
```yaml
# .github/workflows/deploy.yml
name: Deploy Reservas System

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

env:
  REGISTRY: ghcr.io
  IMAGE_NAME: ${{ github.repository }}

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Type check
        run: npm run type-check
      
      - name: Lint
        run: npm run lint
      
      - name: Unit tests
        run: npm run test:unit
      
      - name: Integration tests
        run: npm run test:integration
        env:
          SUPABASE_URL: ${{ secrets.SUPABASE_TEST_URL }}
          SUPABASE_SERVICE_KEY: ${{ secrets.SUPABASE_TEST_SERVICE_KEY }}
      
      - name: E2E tests
        run: npm run test:e2e
        env:
          BASE_URL: http://localhost:3000

  security-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Run Trivy vulnerability scanner
        uses: aquasecurity/trivy-action@master
        with:
          scan-type: 'fs'
          scan-ref: '.'
          format: 'sarif'
          output: 'trivy-results.sarif'
      
      - name: Upload Trivy scan results
        uses: github/codeql-action/upload-sarif@v2
        with:
          sarif_file: 'trivy-results.sarif'

  build-and-push:
    needs: [test, security-scan]
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main' || github.ref == 'refs/heads/develop'
    outputs:
      image-digest: ${{ steps.build.outputs.digest }}
    steps:
      - uses: actions/checkout@v4
      
      - name: Login to Container Registry
        uses: docker/login-action@v3
        with:
          registry: ${{ env.REGISTRY }}
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      
      - name: Extract metadata
        id: meta
        uses: docker/metadata-action@v5
        with:
          images: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}
          tags: |
            type=ref,event=branch
            type=sha,prefix={{branch}}-
            type=raw,value=latest,enable={{is_default_branch}}
      
      - name: Build and push Docker images
        id: build
        uses: docker/build-push-action@v5
        with:
          context: .
          push: true
          tags: ${{ steps.meta.outputs.tags }}
          labels: ${{ steps.meta.outputs.labels }}
          platforms: linux/amd64,linux/arm64
          cache-from: type=gha
          cache-to: type=gha,mode=max

  deploy-staging:
    needs: build-and-push
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/develop'
    environment: staging
    steps:
      - name: Deploy to staging
        uses: appleboy/ssh-action@v1.0.0
        with:
          host: ${{ secrets.STAGING_HOST }}
          username: ${{ secrets.STAGING_USER }}
          key: ${{ secrets.STAGING_SSH_KEY }}
          script: |
            cd /opt/reservas-staging
            export IMAGE_TAG=develop-${{ github.sha }}
            docker-compose pull
            docker-compose up -d
            
            # Health check
            timeout 60 bash -c 'until curl -f http://localhost/health; do sleep 2; done'
            
            # Run post-deployment tests
            npm run test:smoke

  deploy-production:
    needs: build-and-push
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    environment: production
    steps:
      - name: Deploy to production
        uses: appleboy/ssh-action@v1.0.0
        with:
          host: ${{ secrets.PRODUCTION_HOST }}
          username: ${{ secrets.PRODUCTION_USER }}
          key: ${{ secrets.PRODUCTION_SSH_KEY }}
          script: |
            cd /opt/reservas-production
            
            # Blue-green deployment
            export BLUE_IMAGE_TAG=latest-${{ github.sha }}
            export GREEN_IMAGE_TAG=$(docker-compose images api --format "{{.Tag}}")
            
            # Deploy to blue environment
            docker-compose -f docker-compose.blue.yml pull
            docker-compose -f docker-compose.blue.yml up -d
            
            # Health check
            timeout 60 bash -c 'until curl -f http://blue.localhost/health; do sleep 2; done'
            
            # Switch traffic to blue (update load balancer)
            sed -i 's/green\.localhost/blue.localhost/g' /etc/caddy/Caddyfile
            docker exec caddy caddy reload --config /etc/caddy/Caddyfile
            
            # Wait for traffic switch confirmation
            sleep 30
            
            # Stop green environment
            docker-compose -f docker-compose.green.yml down
            
            # Promote blue to green for next deployment
            mv docker-compose.blue.yml docker-compose.green.yml
```

### 8.5 Infrastructure as Code

#### 8.5.1 Terraform Configuration
```hcl
# infra/terraform/main.tf
terraform {
  required_version = ">= 1.9"
  required_providers {
    digitalocean = {
      source  = "digitalocean/digitalocean"
      version = "~> 2.0"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 4.0"
    }
  }
  
  backend "s3" {
    bucket = "reservas-terraform-state"
    key    = "infrastructure/terraform.tfstate"
    region = "eu-west-1"
  }
}

# VPS Configuration
resource "digitalocean_droplet" "reservas_app" {
  image     = "ubuntu-22-04-x64"
  name      = "reservas-${var.environment}"
  region    = "fra1"
  size      = var.environment == "production" ? "s-4vcpu-8gb" : "s-2vcpu-4gb"
  ssh_keys  = [digitalocean_ssh_key.terraform.id]
  
  user_data = file("${path.module}/cloud-init.yml")
  
  tags = [
    "environment:${var.environment}",
    "project:reservas",
    "terraform:true"
  ]
}

# Firewall Rules
resource "digitalocean_firewall" "reservas_fw" {
  name = "reservas-${var.environment}-fw"
  
  droplet_ids = [digitalocean_droplet.reservas_app.id]
  
  inbound_rule {
    protocol         = "tcp"
    port_range       = "22"
    source_addresses = var.admin_ips
  }
  
  inbound_rule {
    protocol         = "tcp"
    port_range       = "80"
    source_addresses = ["0.0.0.0/0", "::/0"]
  }
  
  inbound_rule {
    protocol         = "tcp"
    port_range       = "443"
    source_addresses = ["0.0.0.0/0", "::/0"]
  }
  
  outbound_rule {
    protocol              = "tcp"
    port_range            = "1-65535"
    destination_addresses = ["0.0.0.0/0", "::/0"]
  }
}

# DNS Configuration
resource "cloudflare_record" "api" {
  zone_id = var.cloudflare_zone_id
  name    = var.environment == "production" ? "api" : "api-${var.environment}"
  value   = digitalocean_droplet.reservas_app.ipv4_address
  type    = "A"
  proxied = true
}

resource "cloudflare_record" "panel" {
  zone_id = var.cloudflare_zone_id
  name    = var.environment == "production" ? "panel" : "panel-${var.environment}"
  value   = digitalocean_droplet.reservas_app.ipv4_address
  type    = "A"
  proxied = true
}
```

#### 8.5.2 Cloud-Init Configuration
```yaml
# infra/terraform/cloud-init.yml
#cloud-config
package_update: true
package_upgrade: true

packages:
  - docker.io
  - docker-compose
  - curl
  - git
  - fail2ban
  - ufw

users:
  - name: deployer
    groups: docker
    shell: /bin/bash
    ssh_authorized_keys:
      - ssh-rsa AAAAB3NzaC1yc2E... # Deployment key

write_files:
  - path: /etc/fail2ban/jail.local
    content: |
      [sshd]
      enabled = true
      port = 22
      filter = sshd
      logpath = /var/log/auth.log
      maxretry = 3
      bantime = 3600

  - path: /opt/deploy.sh
    permissions: '0755'
    content: |
      #!/bin/bash
      set -e
      cd /opt/reservas-${ENVIRONMENT}
      git pull origin ${BRANCH}
      docker-compose pull
      docker-compose up -d
      docker system prune -f

runcmd:
  - systemctl enable docker
  - systemctl start docker
  - ufw allow 22/tcp
  - ufw allow 80/tcp
  - ufw allow 443/tcp
  - ufw --force enable
  - systemctl enable fail2ban
  - systemctl start fail2ban
  - mkdir -p /opt/reservas-production /opt/reservas-staging
  - chown deployer:deployer /opt/reservas-*
```

### 8.6 Monitoring & Alerting in Deployment

#### 8.6.1 Deployment Health Checks
```bash
#!/bin/bash
# scripts/health-check.sh
set -e

ENVIRONMENT=${1:-production}
BASE_URL=${2:-https://api.reservas.domain.com}
TIMEOUT=${3:-60}

echo "Running health checks for $ENVIRONMENT environment..."

# API Health Check
echo "Checking API health..."
HEALTH_RESPONSE=$(curl -sf "$BASE_URL/health" | jq -r '.status')
if [ "$HEALTH_RESPONSE" != "ok" ]; then
  echo "❌ API health check failed"
  exit 1
fi
echo "✅ API health check passed"

# Database Connectivity
echo "Checking database connectivity..."
DB_HEALTH=$(curl -sf "$BASE_URL/health/detailed" | jq -r '.database.status')
if [ "$DB_HEALTH" != "connected" ]; then
  echo "❌ Database connectivity check failed"
  exit 1
fi
echo "✅ Database connectivity check passed"

# n8n Webhooks
echo "Checking n8n webhook endpoint..."
WEBHOOK_RESPONSE=$(curl -sf "$BASE_URL/webhooks/health" | jq -r '.status')
if [ "$WEBHOOK_RESPONSE" != "ok" ]; then
  echo "❌ n8n webhook check failed"
  exit 1
fi
echo "✅ n8n webhook check passed"

# Supabase Services
echo "Checking Supabase integration..."
SUPABASE_HEALTH=$(curl -sf "$BASE_URL/health/supabase" | jq -r '.auth.status')
if [ "$SUPABASE_HEALTH" != "ok" ]; then
  echo "❌ Supabase integration check failed"
  exit 1
fi
echo "✅ Supabase integration check passed"

echo "🎉 All health checks passed for $ENVIRONMENT environment"
```

#### 8.6.2 Deployment Alerts
```yaml
# infra/alertmanager/deployment-alerts.yml
groups:
- name: deployment
  rules:
  - alert: DeploymentFailed
    expr: increase(deployment_failures_total[5m]) > 0
    for: 0m
    labels:
      severity: critical
    annotations:
      summary: "Deployment failed for {{ $labels.environment }}"
      description: "Deployment to {{ $labels.environment }} failed. Check CI/CD logs."

  - alert: HealthCheckFailed
    expr: up{job="api"} == 0
    for: 2m
    labels:
      severity: critical
    annotations:
      summary: "API health check failed"
      description: "API service is down or not responding to health checks."

  - alert: HighErrorRateAfterDeployment
    expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.05
    for: 2m
    labels:
      severity: warning
    annotations:
      summary: "High error rate detected after deployment"
      description: "Error rate increased to {{ $value }}% after recent deployment."
```

### 8.7 Rollback Strategy

#### 8.7.1 Automated Rollback Triggers
```bash
#!/bin/bash
# scripts/auto-rollback.sh
ENVIRONMENT=$1
HEALTH_CHECK_URL=$2
ERROR_THRESHOLD=0.05
CHECK_DURATION=300 # 5 minutes

echo "Monitoring deployment for automatic rollback..."

for i in $(seq 1 $CHECK_DURATION); do
  # Check error rate
  ERROR_RATE=$(curl -s "http://prometheus:9090/api/v1/query?query=rate(http_requests_total{status=~\"5..\"}[1m])" | \
    jq -r '.data.result[0].value[1] // 0')
  
  if (( $(echo "$ERROR_RATE > $ERROR_THRESHOLD" | bc -l) )); then
    echo "❌ Error rate $ERROR_RATE exceeds threshold $ERROR_THRESHOLD"
    echo "Initiating automatic rollback..."
    
    # Execute rollback
    docker-compose -f docker-compose.green.yml up -d
    
    # Update load balancer
    sed -i 's/blue\.localhost/green.localhost/g' /etc/caddy/Caddyfile
    docker exec caddy caddy reload --config /etc/caddy/Caddyfile
    
    echo "✅ Rollback completed"
    
    # Send alert
    curl -X POST "$SLACK_WEBHOOK_URL" \
      -H 'Content-type: application/json' \
      --data "{\"text\":\"🚨 Automatic rollback executed for $ENVIRONMENT due to high error rate\"}"
    
    exit 0
  fi
  
  sleep 1
done

echo "✅ Deployment monitoring completed - no rollback needed"
```

### 8.8 Backup & Disaster Recovery

#### 8.8.1 Database Backup Strategy
```bash
#!/bin/bash
# scripts/backup-database.sh
set -e

ENVIRONMENT=${1:-production}
BACKUP_RETENTION_DAYS=${2:-30}
BACKUP_BUCKET="reservas-backups-${ENVIRONMENT}"

echo "Starting database backup for $ENVIRONMENT..."

# Create Supabase backup using pg_dump via API
BACKUP_FILE="db-backup-$(date +%Y%m%d-%H%M%S).sql"
BACKUP_PATH="/tmp/$BACKUP_FILE"

# Execute backup (adjust based on Supabase backup method)
pg_dump "$DATABASE_URL" > "$BACKUP_PATH"

# Compress backup
gzip "$BACKUP_PATH"
COMPRESSED_BACKUP="${BACKUP_PATH}.gz"

# Upload to cloud storage
aws s3 cp "$COMPRESSED_BACKUP" "s3://$BACKUP_BUCKET/$BACKUP_FILE.gz"

# Cleanup old backups
aws s3 ls "s3://$BACKUP_BUCKET/" | \
  awk '{print $4}' | \
  head -n -$BACKUP_RETENTION_DAYS | \
  xargs -I {} aws s3 rm "s3://$BACKUP_BUCKET/{}"

# Cleanup local files
rm -f "$COMPRESSED_BACKUP"

echo "✅ Database backup completed: $BACKUP_FILE.gz"
```

#### 8.8.2 Configuration Backup
```bash
#!/bin/bash
# scripts/backup-config.sh
set -e

ENVIRONMENT=$1
CONFIG_BACKUP_BUCKET="reservas-config-backups"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)

echo "Backing up configuration for $ENVIRONMENT..."

# Create temporary directory
TEMP_DIR="/tmp/config-backup-$TIMESTAMP"
mkdir -p "$TEMP_DIR"

# Backup docker-compose files
cp docker-compose*.yml "$TEMP_DIR/"

# Backup environment files (exclude secrets)
cp .env.example "$TEMP_DIR/"

# Backup infrastructure configs
cp -r infra/ "$TEMP_DIR/"

# Backup nginx/caddy configs
cp -r proxy-config/ "$TEMP_DIR/" 2>/dev/null || true

# Create archive
tar -czf "/tmp/config-backup-${ENVIRONMENT}-${TIMESTAMP}.tar.gz" -C "$TEMP_DIR" .

# Upload to cloud storage
aws s3 cp "/tmp/config-backup-${ENVIRONMENT}-${TIMESTAMP}.tar.gz" \
  "s3://$CONFIG_BACKUP_BUCKET/${ENVIRONMENT}/"

# Cleanup
rm -rf "$TEMP_DIR"
rm -f "/tmp/config-backup-${ENVIRONMENT}-${TIMESTAMP}.tar.gz"

echo "✅ Configuration backup completed"
```

### 8.9 Scaling Strategy

#### 8.9.1 Horizontal Scaling Configuration
```yaml
# docker-compose.scale.yml (For high-load scenarios)
version: '3.8'
services:
  api:
    deploy:
      replicas: 3
      resources:
        limits:
          cpus: '1.0'
          memory: 1G
        reservations:
          cpus: '0.5'
          memory: 512M
      restart_policy:
        condition: on-failure
        delay: 5s
        max_attempts: 3

  n8n-worker:
    image: n8nio/n8n:1.70.0
    command: n8n worker
    deploy:
      replicas: 2
    environment:
      - N8N_ENCRYPTION_KEY=${N8N_ENCRYPTION_KEY}
      - QUEUE_BULL_REDIS_HOST=redis
    depends_on:
      - redis

  redis:
    image: redis:7.2-alpine
    command: redis-server --appendonly yes
    volumes:
      - redis_data:/data
    restart: unless-stopped

volumes:
  redis_data:
```

#### 8.9.2 Load Balancer Configuration
```
# infra/Caddyfile (Load balancing)
{
  email admin@reservas.domain.com
}

api.reservas.domain.com {
  reverse_proxy {
    to api-1:3000 api-2:3000 api-3:3000
    health_uri /health
    health_interval 30s
    health_timeout 10s
    lb_policy round_robin
  }
  
  # Rate limiting
  rate_limit {
    zone api_limit
    key {remote_ip}
    events 100
    window 1m
  }
  
  # Logging for monitoring
  log {
    output file /var/log/caddy/api-access.log
    format json
  }
}

panel.reservas.domain.com {
  reverse_proxy panel:3000
  
  # Static file caching
  @static {
    path *.js *.css *.png *.jpg *.jpeg *.gif *.ico *.svg *.woff *.woff2
  }
  header @static Cache-Control "public, max-age=31536000"
}
```

### 8.10 Performance Monitoring & Optimization

#### 8.10.1 Performance Budget Enforcement
```yaml
# .github/workflows/performance-budget.yml
name: Performance Budget Check

on:
  pull_request:
    branches: [main]

jobs:
  lighthouse-ci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Build application
        run: npm run build:panel
      
      - name: Start application
        run: |
          npm run start:panel &
          sleep 30
      
      - name: Run Lighthouse CI
        uses: treosh/lighthouse-ci-action@v9
        with:
          configPath: '.lighthouserc.js'
          uploadArtifacts: true
          temporaryPublicStorage: true
        env:
          LHCI_GITHUB_APP_TOKEN: ${{ secrets.LHCI_GITHUB_APP_TOKEN }}
```

#### 8.10.2 Performance Budget Configuration
```javascript
// .lighthouserc.js
module.exports = {
  ci: {
    collect: {
      url: ['http://localhost:3000', 'http://localhost:3000/dashboard'],
      startServerCommand: 'npm run start:panel',
      numberOfRuns: 3,
    },
    assert: {
      assertions: {
        'categories:performance': ['warn', { minScore: 0.9 }],
        'categories:accessibility': ['error', { minScore: 0.9 }],
        'categories:best-practices': ['warn', { minScore: 0.9 }],
        'categories:seo': ['warn', { minScore: 0.9 }],
        'first-contentful-paint': ['warn', { maxNumericValue: 2000 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 4000 }],
        'cumulative-layout-shift': ['warn', { maxNumericValue: 0.1 }],
      },
    },
    upload: {
      target: 'temporary-public-storage',
    },
  },
};
```

### 8.11 Próximos Pasos
- Implementar Terraform modules para reutilización entre entornos.
- Configurar secrets management con HashiCorp Vault o AWS Secrets Manager.
- Añadir chaos engineering tests (simular fallos de red, CPU spikes).
- Implementar canary deployments con métricas automáticas de rollback.
- Configurar disaster recovery cross-region para alta disponibilidad.
- Sección 9: Testing Strategy (unit, integration, e2e, performance).

Fin Sección 8.
