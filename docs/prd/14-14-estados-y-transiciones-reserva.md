# 14. Estados y Transiciones (Reserva)

FSM Actualizada (alineada con arquitectura):

Estados: pending, awaiting\_payment, payment\_submitted, payment\_verifying, confirmed, cancelled, expired

Transiciones principales:

* pending → awaiting\_payment (slots completos / pricing calculado)
* awaiting\_payment → payment\_submitted (comprobante subido)
* payment\_submitted → payment\_verifying (OCR iniciado / en cola)
* payment\_verifying → confirmed (importe válido)
* payment\_verifying → awaiting\_payment (importe inválido / retry)
* awaiting\_payment → expired (timeout TTL)
* pending|awaiting\_payment → cancelled (client\_cancel)
* confirmed → cancelled (admin\_cancel policy)

Estados eliminados / diferidos:

* completed (se pospone hasta introducir post-actividad; fuera de alcance MVP actual)
* payment\_received (desglosado ahora en payment\_submitted + payment\_verifying para mayor granularidad del pipeline OCR)

Mapping antiguo → nuevo:

* payment\_received → payment\_submitted / payment\_verifying según etapa
* completed → (futuro) potencial estado post-actividad; hoy se mantiene en confirmed hasta cierre operativo.

Reglas clave:

* Sólo awaiting\_payment puede expirar.
* confirmed es terminal salvo cancelación administrativa.
* Reintentos limitados comprobante configurable (ej. 2) antes de escalar manual\_review.
