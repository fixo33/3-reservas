# Epic 4. Payment Proof & OCR Verification
**Outcome:** Comprobantes capturados y verificados automáticamente con pipeline OCR, habilitando confirmación rápida o revisión manual.
**RFs Core:** RF6, RF7, RF16 (manual_review UI).
**Historias Iniciales:**
- US4.1 (RF6) Subir comprobante y crear payment_proof (status=pending).
- US4.2 (RF6) Calcular sha256 y phash + set expires_at(90d).
- US4.3 (RF6) Lanzar job OCR y transición payment_submitted→payment_verifying.
- US4.4 (RF7) Parsear importe y comparar con esperado.
- US4.5 (RF7) Actualizar estados payment y reserva (confirmed / retry / rejected).
- US4.6 (RF16) Vista panel cola manual_review filtrable.
**Nuevas Historias:**
- US4.7 (NEW) Reintento OCR manual desde panel (SHOULD).
- US4.8 (NEW) Heurística detección duplicados por phash (SHOULD).
- US4.9 (NEW) Regla tolerancia configurable (MUST si pricing variable). 
**KPIs:** ocr_accuracy_rate; payment_verification_duration_seconds; payment_proofs_manual_review_rate.
**DoR:** Tolerancia importe acordada; imagenes ejemplo ≥10; contenedor OCR accesible.
**DoD:** ≥80% acierto dataset prueba; métricas OCR exportadas; logs no contienen texto completo.
