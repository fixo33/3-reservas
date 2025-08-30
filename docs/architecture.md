---
title: Sistema Automatizado de Reservas WhatsApp Fullstack Architecture Document
version: 0.1.0
date: 2025-08-30
status: draft
source: prd.md
---

# 1. Introduction
Este documento define la arquitectura full stack del Sistema Automatizado de Reservas WhatsApp, abarcando orquestación conversacional (n8n), backend de dominio y persistencia (API propia + Postgres + Redis), panel administrativo (Next.js), procesado OCR de comprobantes, almacenamiento de ficheros y capa de observabilidad. Sirve como fuente única de verdad para desarrollo incremental (MVP → fases posteriores) manteniendo simplicidad operativa inicial sobre un VPS y capacidad de crecer (>1k conversaciones/día) sin rediseños radicales.

Principios rectores:
- Simplicidad operable en una sola VM (Docker Compose) inicial.
- Desacoplamiento ligero: lógica de diálogo y coordinación en n8n; reglas de negocio (persistencia, validaciones) en API backend.
- Observabilidad y trazabilidad desde el inicio (métricas + audit log + logs estructurados).
- Evolución progresiva: extraer servicios (payments, intents ML, recomendador) solo cuando métricas lo justifiquen.
- Minimizar lock-in temprano (stack open source / estándar).

## 1.1 Starter Template or Existing Project
Estado: Greenfield (N/A starter template existente).

Decisiones iniciales proporcionadas:
- Hosting: VPS propio (Docker Compose) para n8n, API, Redis, Postgres, OCR sidecar, Prometheus, Grafana, Loki.
- Panel Next.js también desplegado via contenedor (opción futura: mover a Vercel si conviene performance build edge).
- Orquestación: n8n se mantiene core medio plazo; posible migración parcial a servicios dedicados si complejidad de flujos escala.
- OCR: Tesseract local (contenedor) + heurísticas importe.
- Almacenamiento comprobantes: Supabase Storage (externo) para reducir complejidad S3 + firma URLs temporales; alternativa futura S3/R2 si volumen o coste.
- Coste objetivo: rango "bajo" (<150€/mes) → optimiza infra minimal (1 VPS + supabase tier bajo + dominios + email). 
- Cumplimiento: No requisitos extra (más allá de GDPR básico: minimización PII en logs, retención controlada).
- Autenticación panel: credenciales internas (tabla users + hashing Argon2 + sesiones JWT corta vida + refresh opcional).
- Escalado esperado 6 meses: >1k conversaciones/día → prever: separación Redis y Postgres a instancias gestionadas o segunda VM + horizontalizar n8n workers.
- Offline operadores: No requerido (solo interfaz conectada).
- Idiomas: Español / Inglés (diseñar intents multilanguage desde modelo de datos: locale + plantillas).
- Monitoring stack: Open source (Prometheus + Grafana + Loki + Alertmanager) self-host mínima.
- IaC al inicio: ninguna; se definirá Terraform módulo básico cuando se necesite segunda VM / staging.
- Flujo Git: main + PRs (trunk light) + feature branches cortas.

Riesgos tempranos mitigados: sobrecarga n8n (solución: delimitar hasta dónde llega la lógica de estado, delegar validaciones al backend), OCR precisión (<80%) (canalizar a manual_review sin bloquear), saturación Postgres (índices correctos en mensajes y reservas, colas asíncronas para tareas pesadas).

## 1.2 Change Log
| Date       | Version | Description                                      | Author |
|------------|---------|--------------------------------------------------|--------|
| 2025-08-30 | 0.1.0   | Creación inicial sección Introduction & Starter | AI     |

## 1.3 Próximo Paso
Confirmar/ajustar esta sección. Tras confirmación se generará: High Level Architecture (resumen técnico, opciones plataforma vs elección VPS, diagrama mermaid, patrones) para tu revisión.

<!-- Placeholders para siguientes secciones (se completarán tras confirmación) -->
<!-- 2. High Level Architecture -->
## 2. High Level Architecture

### 2.1 Technical Summary
Arquitectura full stack centrada en: (1) orquestación conversacional y flujos operativos en n8n (workflows modulares), (2) servicio backend API (Node/TypeScript) que encapsula reglas de negocio, persistencia (Postgres) y expone endpoints REST, (3) panel administrativo Next.js consumiendo la API, (4) servicios auxiliares asíncronos (OCR Tesseract, colas Redis) y (5) capa de observabilidad (Prometheus, Grafana, Loki) y almacenamiento de comprobantes en Supabase Storage. Despliegue inicial en un único VPS (Docker Compose) para reducir coste y complejidad, con diseño preparado para escalar separando componentes (DB gestionada, réplicas n8n workers) cuando >1k conversaciones/día. Se persigue trazabilidad exhaustiva (audit_log + eventos) y resiliencia ligera (reintentos, idempotencia) alineada con objetivos de automatización y verificación rápida de pagos.

### 2.2 Platform & Infrastructure Choice
Se evaluaron alternativas:
- Opción A: VPS propio (Docker Compose) + Supabase Storage. Pros: coste bajo, control total, simplicidad networking. Contras: mayor responsabilidad ops (backups, actualizaciones).
- Opción B: Vercel (panel) + Supabase (DB+Auth+Storage) + n8n en Fly.io. Pros: despliegues rápidos, escalado granular. Contras: coste compuesto, mayor latencia inter-servicios, lock-in parcial.
- Opción C: AWS (ECS Fargate / RDS / S3 / Lambda). Pros: escalado elástico, servicios gestionados robustos. Contras: sobre-complejidad y coste para fase temprana.

Decisión: Opción A (VPS propio) por coste (rango "bajo"), control y velocidad inicial. Plan de evolución: mover Postgres y Redis a servicios gestionados o instancias separadas si métricas: p95 webhook >1.2s sostenido o CPU >70% durante picos; considerar desacoplar panel a Vercel para mejorar TTFB si tráfico UI crece.

Resumen servicios iniciales (contenedores): reverse-proxy (Caddy/NGINX) | n8n | api | postgres | redis | ocr-worker | prometheus | grafana | loki + promtail | smtp relay (opcional) | tempo (opcional tracing futuro).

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
- **Repository Pattern:** Capa de acceso datos abstracta sobre Postgres (via Prisma/SQL) – _Rationale:_ facilita testing y futura migración a servicios especializados.
- **Event-Driven Light (Domain Events internos):** Emisión de eventos (reservation.created, payment.validated) para disparar workflows n8n o métricas – _Rationale:_ reduce acoplamiento y soporta extensiones.
- **Retry with Exponential Backoff:** Mensajería saliente WhatsApp y email – _Rationale:_ resiliencia ante fallos transitorios.
- **Idempotent Endpoints y Correlation IDs:** Evita duplicados por reintentos webhook – _Rationale:_ consistencia en presencia de fallos.
- **Circuit Breaker (soft) para WhatsApp API:** Contador errores y pausa breve – _Rationale:_ prevenir cascada de fallos.
- **Configuration as Code (docker-compose + futuras IaC):** Versionar entorno – _Rationale:_ reproducibilidad y control cambios.
- **Centralized Observability Stack:** Prometheus + Loki + Grafana – _Rationale:_ diagnóstico rápido y soporte métricas PRD.
- **Shared Types Package:** Tipos únicos para panel y backend – _Rationale:_ evita divergencia contrato API.

### 2.6 Assumptions & Open Questions
Assumptions: single VPS con recursos suficientes (>=4 vCPU, 8GB RAM); ancho de banda estable; Supabase tier soporta volumen de objetos comprobantes. Open: mecanismo exacto de sincronización definiciones workflow (script export/import) y selección final reverse proxy (Caddy vs NGINX) – decidir antes de configurar TLS.

### 2.7 Next Step
Validar esta sección; tras aprobación se procederá a la sección 3 (Tech Stack Table) para fijar versiones exactas.

<!-- 3. Tech Stack -->
<!-- 4. Data Models -->
<!-- ... (resto de secciones según plantilla) -->
