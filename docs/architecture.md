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
<!-- 3. Tech Stack -->
<!-- 4. Data Models -->
<!-- ... (resto de secciones según plantilla) -->
