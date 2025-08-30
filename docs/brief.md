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

## 6. Diagrama de Flujo General

El flujo general del sistema es el siguiente (alineado con el PRD):

```mermaid
... (ver PRD para diagramas completos de flujos y variaciones) ...
```

---

Este brief queda actualizado y alineado con la Propuesta C y el PRD final. Para detalles completos de flujos, fases y criterios, consultar `prd-propuesta-c.md`.

Anexo: El análisis detallado de patrones conversacionales, intenciones, entidades y modelo de estado se encuentra en `analisis-conversaciones.md` (referencia operativa para diseño del agente y dashboard).

He completado mi parte del trabajo. Por favor, revisa el documento y hazme saber si necesitas alguna aclaración o si quieres que te ayude a crear las primeras historias de usuario. Mi trabajo como **Analista** ha concluido por ahora.

¡Por supuesto! Es crucial definir los requisitos para asegurar que no se nos escape nada y que el proyecto cumpla con las expectativas. He analizado la información proporcionada y la he organizado en una lista clara de **requisitos funcionales**.

Estos requisitos se dividen en dos categorías:

1.  **Requisitos explícitos:** Aquellos que el cliente mencionó directamente en la publicación, comentarios o cuestionario.
2.  **Requisitos implícitos:** Aquellos que son necesarios para que el sistema funcione correctamente, aunque el cliente no los haya solicitado de forma explícita. Por ejemplo, si el cliente pide que se envíen correos, el sistema necesita una integración de email, que es un requisito implícito.

---

### **Requisitos Funcionales del Proyecto**

#### **1. Comunicación e Interacción con el Cliente**
* El sistema debe recibir y enviar mensajes de WhatsApp a través de una API (ej. Twilio).
* El agente debe responder a preguntas frecuentes sobre actividades y gestionar consultas.
* El agente debe ser capaz de tomar decisiones autónomas en el flujo de reserva (confirmar, enviar seguimiento, etc.).
* El agente debe poder escalarse a un humano en caso de no poder resolver una consulta.
* El sistema debe guardar un historial de todas las conversaciones para seguimiento.
* El agente debe enviar un WhatsApp de confirmación al cliente una vez que la reserva esté completada.
* El agente debe ser multilingüe (español/inglés).

#### **2. Gestión de Actividades y Proveedores**
* El sistema debe conectarse a una base de datos existente de actividades.
* El agente debe consultar la disponibilidad, precios y detalles de las actividades en la base de datos.
* El agente debe comunicarse automáticamente por WhatsApp con los proveedores para confirmar o preguntar sobre una actividad.
* El agente debe enviar un WhatsApp de confirmación al proveedor una vez que la reserva esté completada.
* El agente debe enviar un email de confirmación al proveedor.

#### **3. Gestión de Pagos y Notificaciones**
* El agente debe guiar al cliente para que realice pagos a través de transferencia o BIZUM.
* El agente debe solicitar y recibir un comprobante de pago (captura de pantalla).
* El sistema debe validar automáticamente el comprobante de pago (importe y detalles) en el MVP.
* El agente debe enviar un email de confirmación al cliente una vez que la reserva esté completada.
* El sistema debe poder generar links de pago de Stripe de forma opcional.

#### **4. Escalabilidad y Mantenimiento (Requisitos Implícitos)**
* El flujo de `n8n` debe ser diseñado para ser **escalable y robusto**, permitiendo manejar un volumen alto de consultas (hasta 500+ al mes).
* El sistema debe tener un diseño modular para poder agregar fácilmente nuevos proveedores, idiomas o métodos de pago en el futuro.
* Se requerirá un sistema de **autenticación y permisos** para el acceso al dashboard futuro, asegurando que solo el cliente o su equipo puedan ver las métricas y el historial.
* El sistema debe tener un sistema de **registro de errores (logging)** para facilitar el mantenimiento y la depuración por parte del equipo del cliente.
* El proyecto requerirá un **repositorio de código** (ej. GitHub) para gestionar el código de `n8n` y las integraciones, facilitando el trabajo del equipo de desarrollo y el mantenimiento.

---