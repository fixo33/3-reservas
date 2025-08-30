# 2. High Level Architecture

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