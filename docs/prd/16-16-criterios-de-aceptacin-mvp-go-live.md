# 16. Criterios de Aceptación (MVP Go-Live)

CA1 Flujo completo reserva confirmada (pending→awaiting\_payment→payment\_submitted→payment\_verifying→confirmed) sin intervención humana para caso simple (actividad existente + pago correcto).
CA2 Panel muestra reservas y estados actualizándose en <5s tras evento (polling o websocket simple) e incluye filtros para awaiting\_payment, payment\_submitted, payment\_verifying.
CA3 OCR con ≥80% de acierto importe esperado en comprobantes legibles; latencia media verificación <30s y p95 <60s.
CA4 Métricas expuestas (incluyendo ocr\_latency\_seconds, webhook\_error\_rate) y contadores incrementan correctamente tras eventos simulados.
CA5 Logs auditables de cada transición estado disponibles (audit\_log + reservation\_state\_transitions) con correlation\_id.
CA6 Purga de comprobantes >90 días elimina binario y preserva hashes (prueba controlada).
