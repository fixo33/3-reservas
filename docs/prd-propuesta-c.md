# PRD — Agente Autónomo de Reservas (Propuesta C)

## 1. Resumen ejecutivo
Desarrollar un sistema automatizado de gestión de reservas por WhatsApp, con panel administrativo, integración a base de datos, procesamiento de comprobantes, comunicación multicanal y observabilidad avanzada. El objetivo es optimizar la operación, mejorar la trazabilidad y facilitar la administración centralizada.

## 2. Objetivos
- Automatizar el flujo de reservas, confirmaciones y pagos vía WhatsApp.
- Centralizar la administración y monitoreo de operaciones.
- Garantizar trazabilidad, seguridad y escalabilidad.

## 3. Alcance funcional

### 3.1. Integración WhatsApp
- Recepción y envío de mensajes (texto, imágenes, documentos) vía WhatsApp Cloud API.
- Webhook para eventos entrantes (mensajes, comprobantes, consultas).
- Escalado a operador humano cuando sea necesario.

### 3.2. Gestión de reservas
- Registro de reservas en base de datos (PostgreSQL/Supabase).
- Consulta de disponibilidad y cálculo de precios.
- Confirmación automática de reservas por WhatsApp y email.
- Historial completo de conversaciones y reservas.

## 3.3. Procesamiento de pagos y comprobantes
- Recepción y validación de comprobantes de pago (imagen).
- Procesamiento OCR (Tesseract/servicio en la nube).
- Almacenamiento seguro de comprobantes (Supabase Storage/S3).
- Flujo de revisión manual para comprobantes dudosos.
- La validación automática de pagos (especialmente BIZUM/transferencia) se abordará inicialmente como prueba de concepto (PoC), ya que depende de la disponibilidad de integraciones externas (API bancaria, acceso a notificaciones de email, etc.). Se evaluarán alternativas y, si no es viable la automatización total, se propondrá un flujo asistido o manual.

### 3.4. Comunicación con proveedores
- Notificaciones automáticas por WhatsApp y email a proveedores.
- Confirmación de servicios y coordinación logística.

### 3.5. Panel administrativo (Next.js)
- Dashboard con visualización de reservas, pagos y estado de operaciones.
- Gestión de usuarios, autenticación y permisos (KeyCloak/Supabase/Auth0).
- Gestión de proveedores
- Gestión de actividades
- Gestión de operadores
- Búsqueda y filtrado de reservas, pagos y comprobantes.
- Acceso a historial y logs de auditoría.

### 3.6. RAG y pipeline ETL
- Integración de RAG para mejorar respuestas automáticas.
- Pipeline ETL para actualización de base de conocimiento.

### 3.7. Observabilidad y monitoreo
- Integración con Prometheus/Grafana para métricas y alertas.
- Registro de errores y eventos críticos.
- Panel de monitoreo en tiempo real.

### 3.8. Infraestructura y escalabilidad
- Despliegue en Docker/VPS.
- Colas y workers (Redis, DLQ) para tareas asíncronas y reintentos.
- Migraciones y scripts para la base de datos.

## 4. Requisitos no funcionales
- Seguridad: cifrado de datos sensibles, control de acceso y cumplimiento GDPR.
- Escalabilidad: arquitectura preparada para crecimiento de usuarios y operaciones.
- Disponibilidad: tolerancia a fallos y mecanismos de reintento.
- Documentación: manual de usuario, guía de despliegue y operación.

## 5. Criterios de aceptación
- Reserva registrada y confirmada automáticamente.
- Comprobante procesado o marcado para revisión.
- Notificaciones enviadas correctamente a clientes y proveedores.
- Panel administrativo funcional y seguro.
- Observabilidad y monitoreo activos.



## 6. Entregables y fases

El desarrollo se organizará en 4 entregables/fases principales, cada uno con entregables funcionales y validables:

**Fase 1: Núcleo del flujo de reservas (Semana 1-2)**
- Integración WhatsApp (recepción/envío de mensajes, webhook)
- Registro básico de reservas en la base de datos
- Flujo principal de consulta y reserva (sin validación de pagos)
- Demo de flujo básico funcionando

**Fase 2: Validación de pagos y gestión de comprobantes (Semana 2-3)**
- Solicitud y recepción de comprobantes de pago
- Integración OCR y validación automática (PoC)
- Almacenamiento seguro de comprobantes
- Flujo de revisión manual
- Informe de viabilidad y alternativas para la validación automática de pagos

**Fase 3: Panel administrativo y comunicación con proveedores (Semana 3-4)**
- Dashboard Next.js (visualización de reservas, pagos, logs)
- Gestión de usuarios y autenticación
- Notificaciones automáticas a proveedores (WhatsApp/email)
- Búsqueda y filtrado en el panel

**Fase 4: Observabilidad, RAG y cierre (Semana 4-6)**
- Integración de observabilidad (Prometheus/Grafana)
- Integración RAG y pipeline ETL
- Pruebas de integración, smoke tests y documentación final
- Entrega de scripts, infra y manuales

---

## 7. Diagrama de flujo del proceso

A continuación se muestra el flujo general del sistema, representado en un diagrama para facilitar la comprensión y validación por parte del cliente:

```mermaid
graph TD
	A[Inicio: Mensaje de WhatsApp del Cliente] --> B{Webhook de Twilio};
	B --> C[Analisis de Intencion con LLM];
	C -->|Pregunta sobre actividad| D{Respuesta en Base de Datos?};
	D -->|Si| E[Busqueda en Base de Datos];
	E --> F[Generar Respuesta con LLM];
	F --> G[Enviar Mensaje por WhatsApp];
	G --> H[Fin];

	D -->|No| I[Comunicacion con Proveedor por WhatsApp];
	I --> J{Respuesta Recibida?};
	J -->|Si| K[Generar Respuesta con LLM];
	K --> G;
	J -->|No| L[Escalar a Humano];

	C -->|Deseo de Reservar| M[Solicitar Comprobante de Pago];
	M --> N{Comprobante Recibido?};
	N -->|Si| O[Validar Comprobante con Servicio de Terceros];
	O -->|Pago Valido| P[Confirmar Reserva en BDD];
	P --> Q[Enviar Email de Confirmacion al Cliente];
	P --> R[Enviar WhatsApp de Confirmacion al Cliente];
	P --> S[Enviar Email y WhatsApp al Proveedor];
	S --> T[Fin];
    
	O -->|Pago No Valido| U[Enviar Mensaje de Error al Cliente];
	U --> V[Fin];

	style A fill:#D0E7F5
	style B fill:#C1D8E9
	style C fill:#E0F0E0
	style E fill:#D0E7F5
	style F fill:#E0F0E0
	style I fill:#D0E7F5
	style M fill:#D0E7F5
	style P fill:#E0F0E0
	style Q fill:#D0E7F5
	style R fill:#D0E7F5
	style S fill:#D0E7F5
	style T fill:#C1D8E9
	style U fill:#F5D0D0
	style L fill:#F5D0D0
```
