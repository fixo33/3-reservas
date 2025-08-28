# Flujos e Interacciones Identificados — Análisis de Conversaciones con Clientes

## Diagramas de flujo

### 1. Flujo general de reserva
```mermaid
graph TD
	A[Cliente inicia contacto] --> B[Equipo responde y consulta detalles]
	B --> C[Cliente aclara dudas]
	C --> D[Equipo responde y confirma condiciones]
	D --> E[Cliente solicita reservar]
	E --> F[Equipo indica importe y método de pago]
	F --> G[Cliente realiza pago y envía comprobante]
	G --> H[Equipo confirma pago y envía detalles]
	H --> I[Cliente realiza la actividad]
	I --> J[Equipo realiza seguimiento post-actividad]
```

### 2. Variación: Actividad no disponible o cambio de condiciones
```mermaid
graph TD
	A[Cliente solicita actividad] --> B{¿Disponible?}
	B -- Sí --> C[Continuar flujo general]
	B -- No --> D[Equipo ofrece alternativas]
	D --> E{¿Cliente acepta alternativa?}
	E -- Sí --> C
	E -- No --> F[Fin del proceso]
```

### 3. Variación: Pago y comprobante
```mermaid
graph TD
	A[Equipo indica importe y método de pago]
	A --> B[Cliente realiza pago]
	B --> C{¿Comprobante recibido?}
	C -- Sí --> D[Equipo confirma y envía detalles]
	C -- No --> E[Equipo solicita comprobante]
	E --> C
```

### 4. Variación: Cambios, cancelaciones o errores
```mermaid
graph TD
	A[Cliente detecta error o solicita cambio]
	A --> B[Equipo revisa y corrige]
	B --> C[Equipo informa al cliente]
	C --> D[Flujo continúa según lo acordado]
```

## 1. Flujo General de Reserva
1. Cliente inicia contacto (WhatsApp o web) solicitando información o reserva de una actividad.
2. Equipo responde con saludo, información básica y consulta de detalles (fecha, número de personas, preferencias).
3. Cliente aclara dudas sobre la actividad (precio, duración, condiciones, fotos, logística, etc.).
4. Equipo responde a dudas, consulta disponibilidad con proveedor si es necesario y confirma condiciones.
5. Cliente confirma interés y solicita instrucciones para reservar.
6. Equipo indica importe, método de pago (transferencia o Bizum), y solicita comprobante y email de contacto.
7. Cliente realiza el pago y envía comprobante y email.
8. Equipo confirma recepción del pago, envía email de confirmación y detalles logísticos (ubicación, contacto proveedor, instrucciones).
9. Tras la actividad, equipo realiza seguimiento y ofrece descuento o solicita reseña.

## 2. Variaciones y Casos Específicos
- Si hay error en el precio o condiciones, el equipo lo aclara y ajusta según lo conversado previamente.
- Si la actividad no está disponible, se ofrecen alternativas (otras fechas, ubicaciones o actividades).
- Si el cliente tiene dudas logísticas (ubicación, parking, material incluido), el equipo responde y proporciona detalles adicionales.
- En caso de mal tiempo o cancelación, se informa sobre la política de devolución.
- Si el pago es por Bizum y no hay justificante, se solicita captura de pantalla.
- Si la actividad involucra a menores, se aclaran condiciones especiales (acompañamiento, edad mínima).
- Si el cliente solicita factura o comprobante adicional, se gestiona por email.

## 3. Interacciones Clave
- Saludo y personalización en la atención.
- Resolución de dudas antes de cerrar la reserva.
- Confirmación de pago como paso obligatorio para bloquear la reserva.
- Solicitud de comprobante y email para enviar confirmación.
- Envío de detalles logísticos y contacto del proveedor local.
- Seguimiento post-actividad (agradecimiento, descuento, solicitud de reseña).

## 4. Excepciones y Escalados
- Si el cliente no responde, el equipo realiza seguimiento proactivo.
- Si hay error en la gestión (precio, email equivocado), el equipo lo reconoce y corrige.
- Si el cliente quiere cambiar la fecha, se gestiona con el proveedor y se reprograma.
- Si el cliente solicita actividades fuera de lo ofertado, se asesora y recomienda alternativas.

## 5. Resumen de Canales y Métodos
- Contacto y gestión principal por WhatsApp.
- Confirmaciones y detalles logísticos por email.
- Pagos por transferencia bancaria o Bizum.
- Envío de comprobantes por WhatsApp.
- Seguimiento y atención post-actividad por WhatsApp y email.

---

Este análisis resume los flujos e interacciones reales identificados en las conversaciones, sirviendo como base para modelar los workflows y casos de uso del sistema de reservas automatizado.
