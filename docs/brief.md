# Brief — Agente Autónomo de Reservas (Opción C Seleccionada)

Este documento consolida el análisis y la decisión final de producto: **se ha seleccionado la Propuesta C** como base para el desarrollo del sistema automatizado de reservas. A continuación, se resumen los puntos clave y se alinean con el PRD definitivo.


## 1. Resumen Ejecutivo y Declaración del Problema

- **Objetivo:** Desarrollar un sistema automatizado de gestión de reservas por WhatsApp, con panel administrativo, integración a base de datos, procesamiento de comprobantes, comunicación multicanal y observabilidad avanzada.
- **Problema:** La gestión manual actual es ineficiente, poco trazable y no escalable, limitando el crecimiento y la calidad del servicio.

## 2. Solución Seleccionada (Propuesta C)

- El sistema cubrirá la automatización de reservas, confirmaciones y pagos vía WhatsApp, centralizando la administración y monitoreo de operaciones.
- Se implementará un panel Next.js, integración con Supabase/PostgreSQL, validación de pagos (PoC), notificaciones multicanal y observabilidad con Prometheus/Grafana.
- El desarrollo se organizará en 4 fases: núcleo de reservas, validación de pagos, panel administrativo y observabilidad/RAG.

## 3. Alcance Funcional y Requisitos

- Integración WhatsApp Cloud API (mensajes, imágenes, documentos, webhook, escalado a humano).
- Registro y gestión de reservas en base de datos.
- Consulta de disponibilidad, cálculo de precios y confirmación automática.
- Procesamiento y validación de comprobantes de pago (OCR, revisión manual, PoC de automatización).
- Notificaciones automáticas a proveedores (WhatsApp/email).
- Panel administrativo (dashboard, gestión de usuarios, proveedores, actividades, operadores, logs).
- Integración RAG y pipeline ETL para respuestas automáticas.
- Observabilidad y monitoreo avanzado.
- Infraestructura escalable y segura (Docker, Redis, migraciones, control de acceso, GDPR).
- Multilenguaje inicial (ES/EN) para mensajes clave (plantillas parametrizadas).
- Registro exhaustivo de eventos conversacionales y de reservas (auditoría y analítica).

## 4. Fases y Entregables

1. **Núcleo del flujo de reservas:** WhatsApp, registro en BDD, flujo principal sin pagos.
2. **Validación de pagos y comprobantes:** Solicitud, OCR, almacenamiento, revisión manual, PoC automatización.
3. **Panel administrativo y comunicación proveedores:** Dashboard, gestión de usuarios, notificaciones, búsqueda y filtrado.
4. **Observabilidad, RAG y cierre:** Métricas, alertas, integración RAG, pruebas y documentación.

## 5. Criterios de Aceptación

- Reserva registrada y confirmada automáticamente.
- Comprobante procesado o marcado para revisión.
- Notificaciones enviadas correctamente a clientes y proveedores.
- Panel administrativo funcional y seguro.
- Observabilidad y monitoreo activos.

## 6. Supuestos Principales
- Acceso aprobado a WhatsApp Cloud API y credenciales configuradas antes de inicio Fase 1.
- Proveedores responden a solicitudes de disponibilidad en < 2h (ventana laboral) durante MVP.
- Base de datos (PostgreSQL/Supabase) ya provisionada o lista en Semana 1.
- Volumen inicial < 50 conversaciones/día; escalado progresivo.
- Validación automática de pagos limitada a PoC (no conciliación bancaria directa).
- Equipo de operaciones disponible para revisión manual de comprobantes dudosos.

## 7. Fuera de Alcance Inicial (MVP)
- Automatización completa de conciliación bancaria / APIs bancarias.
- Facturación fiscal y generación de factura oficial (se podrá añadir luego).
- Marketplace multi-tenant (solo un operador interno).
- Sistema de reputación avanzada de proveedores.
- Soporte multimoneda.
- Integración con CRM externo.
- Cancelaciones con reembolso automático condicionado al clima (manual inicialmente).

## 8. Riesgos y Mitigaciones
| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Retraso en confirmaciones de proveedores | Bloqueo de cierres de reserva | Recordatorio automático + fallback sugerir alternativas |
| OCR impreciso en comprobantes | Falsos negativos/positivos | Umbral de confianza + cola de revisión manual |
| Picos temporada alta | Lentitud / timeouts | Colas + métricas + autoscaling contenedor (manual v1) |
| Discrepancias de precio manuales | Pérdida de confianza cliente | Pre-check precio + log discrepancias + plantilla disculpa |
| Dependencia de un solo canal (WhatsApp) | Interrupción servicio | Plan futuro canal email/chat web; logs persistentes |
| Datos personales (GDPR) | Riesgo cumplimiento | Minimizar PII en logs, cifrar emails, política retención |

## 9. KPIs Iniciales
- Conversión Conversación → Reserva Confirmada (%).
- Tiempo medio: primer mensaje → solicitud de pago (min).
- Tiempo medio: comprobante recibido → confirmación (min).
- Ratio abandono tras solicitud de pago (%).
- % pagos verificados automáticamente (PoC accuracy).
- % conversaciones con escalado a humano.
- Nº reprogramaciones / cancelaciones por causa.
- % feedback / reseñas generadas post-actividad.
- % mensajes sin clasificación de intención (calidad NL).

## 10. Diagrama de Flujo General

El flujo general del sistema es el siguiente (alineado con el PRD):

```mermaid
... (ver PRD para diagramas completos de flujos y variaciones) ...
```

---

Este brief queda actualizado y alineado con la Propuesta C y el PRD final. Para detalles completos de flujos, fases y criterios, consultar `prd-propuesta-c.md`.

Anexo: El análisis detallado de patrones conversacionales, intenciones, entidades y modelo de estado se encuentra en `analisis-conversaciones.md` (referencia operativa para diseño del agente y dashboard).

## Anexo A (Resumen de Requisitos Clave Operativos)
- Intenciones iniciales: consulta actividad, disponibilidad, logística, iniciar reserva, pago, comprobante, discrepancia precio, reprogramación.
- Estados de reserva: iniciado → pendiente_pago → validando_pago → confirmada → pre_evento → completada → post_seguimiento → cerrada.
- Eventos críticos loggeados: message_received, payment_requested, payment_validated, reservation_confirmed, post_feedback_requested.

---

---