# 22. Próximos Pasos Inmediatos

1. Validar este PRD actualizado (FSM y nuevos RF) con stakeholders (marcar secciones CHANGE si se modifica).
2. Generar migraciones SQL a partir del modelo entidades (ya definidas en arquitectura) y añadir triggers updated\_at.
3. Definir mapping intent→acción (tabla FSM) y crear backlog de historias faltantes (RF13–RF17 desglosar en historias).
4. Preparar dataset arranque (ej. 30 ejemplos anotados) para intent classifier v1.
5. Diseñar job purga comprobantes (90d) + prueba de restauración backup base.
6. Definir métricas dashboards iniciales (lista mínima) y alertas umbral.
7. Redactar definiciones DoR/DoD por epic.
8. Implementar workflow inbound siguiendo `workflow-orchestration-guidelines.md` (versión mínima hasta awaiting\_payment + pago) y versionarlo en repo.

***

CHANGE LOG

* 1.1.0 (2025-08-30): Alineación FSM con arquitectura, nuevos RF (13-17), política retención detallada, métricas ampliadas, riesgos adicionales.
* 1.0.0 (2025-08-30): Versión inicial generada automáticamente a partir de documentos base.
