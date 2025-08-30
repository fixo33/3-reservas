# 5. Alcance Funcional (In / Out MVP)

IN (MVP):

* Webhook WhatsApp Cloud API: recepción/envío texto + media (imágenes comprobante).
* Detección básica de intención + extracción slots principales (actividad, fecha, nº personas, email, método pago, comprobante sí/no).
* Flujo núcleo reserva hasta confirmación (FSM actualizada: pending → awaiting\_payment → payment\_submitted → payment\_verifying → confirmed; posibilidad de cancelled / expired).
* Registro estructurado de reservas, pagos, comprobantes, mensajes y eventos.
* Panel mínimo (Next.js) lectura: listado reservas, detalle, estado pago, comprobante + logs.
* Notificación proveedor (WhatsApp/email) al confirmar.
* OCR PoC (Tesseract/local o API) + heurística importe = esperado ± tolerancia.
* Observabilidad básica: métricas clave (conteo eventos, latencia pasos) + logs estructurados.
* Seguridad mínima: control acceso panel (roles: operator, admin, webhook, system) + retención comprobantes (política 90 días cifrada + hashes).

OUT (Futuro / No MVP inmediato):

* Conciliación bancaria real / integración API bancaria.
* Marketplace multi-tenant / multi-operador externo.
* Pagos Stripe / links inteligentes (fase posterior).
* Facturación fiscal oficial.
* Multicanal completo (email inbound, webchat) – solo outbound email MVP.
* Reembolsos automáticos según clima.
* Sistema reputación proveedores.
* Soporte multimoneda.
* RAG / embeddings operativos avanzados (fase posterior F4, sólo preparación mínima de tablas en arquitectura; fuera de MVP funcional efectivo).
