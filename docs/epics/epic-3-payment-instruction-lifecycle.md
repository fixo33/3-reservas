# Epic 3. Payment Instruction & Lifecycle
**Outcome:** Emisión consistente de instrucciones de pago y registro payment inicial alineado a reserva.
**RFs Core:** RF5.
**Historias Iniciales:**
- US3.1 (RF5) Generar instrucciones pago plantilla localized (ES/EN).
- US3.2 (RF5) Crear registro payment (status=pending) junto a instrucciones.
- US3.3 (RF5) Enviar mensaje con retry y tracking delivery.
**Nuevas Historias:**
- US3.4 (NEW) Versionado plantillas pago y rollback rápido (SHOULD).
- US3.5 (NEW) Parámetros cálculo (impuestos/fees) externalizados (LATER).
**KPIs:** payment_instruction_to_proof_time (later); instructions_sent_total.
**DoR:** Plantilla aprobada; diccionario variables (amount, method, deadline).
**DoD:** Mensajes contienen correlation_id; fallback reenvío manual documentado.
