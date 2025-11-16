# Changelog: provider-communication-scenarios.md

## [1.1.0] - 2025-10-11

### 🔄 Changed - Migración a tabla `documents` (LangChain compatible)

**Contexto:**
El proyecto originalmente consideraba usar una tabla custom `activity_faq` para almacenar FAQs con embeddings vectoriales. Sin embargo, se decidió adoptar el esquema estándar LangChain (`documents`) para máxima compatibilidad con n8n Supabase Vector Store.

### 📝 Cambios Realizados:

#### 1. Reemplazos de referencias (8 ubicaciones)
- `activity_faq` → `documents` en todo el documento
- Actualizado flujo del Escenario 1 con detalles de filtros metadata
- Actualizado matriz de decisión
- Actualizado flujo general simplificado
- Actualizado notas de implementación

#### 2. Nueva Sección Técnica Agregada
**Ubicación:** Después de "RESUMEN DE ACCIONES POR ESCENARIO"

**Contenido agregado:**
- Esquema SQL de tabla `documents`
- Estructura de metadata JSONB para FAQs
- Documentación de 3 funciones SQL helper:
  - `insert_faq_document()`
  - `search_faq_documents()`
  - `match_documents()`
- Índices de performance (HNSW, BTREE, GIN)
- Configuración detallada de n8n Vector Store
- Ejemplo de flujo de búsqueda semántica
- Ventajas vs tabla custom

#### 3. Metadata Mejorada
**Estructura documentada:**
```json
{
  "activity_id": "uuid",
  "question": "string",
  "answer": "string",
  "source": "provider_response|manual|ai_agent",
  "confidence_score": 0.0-1.0,
  "expires_at": "ISO timestamp",
  "is_active": boolean,
  "faq_type": "structured",
  "created_at": "ISO timestamp"
}
```

#### 4. Notas Técnicas Agregadas
- Nota en RESUMEN EJECUTIVO sobre uso de `documents`
- Changelog al final del documento
- Explicación de ventajas de LangChain schema

### 🎯 Impacto en Implementación:

**Sin cambios en lógica de negocio:**
- Los escenarios siguen siendo los mismos
- La matriz de decisión es idéntica
- Los flujos de trabajo no cambian

**Cambios técnicos:**
1. **Acceso a campos:** 
   - Antes: `activity_faq.question`
   - Ahora: `documents.metadata->>'question'`

2. **Integración n8n:**
   - Antes: Requeriría código custom
   - Ahora: Nodo "Supabase Vector Store" nativo

3. **Funciones SQL:**
   - Disponibles funciones helper para simplificar inserts
   - Función de búsqueda con filtros automáticos

### ✅ Beneficios de la Migración:

1. **Interoperabilidad:** Estándar LangChain reconocido por múltiples frameworks
2. **Mantenibilidad:** Menos código custom en workflows n8n
3. **Performance:** Índices HNSW optimizados out-of-the-box
4. **Flexibilidad:** Fácil migración a otros sistemas RAG
5. **Ecosistema:** Compatible con herramientas LangChain/LangGraph

### 📚 Referencias:

- Migración SQL: `sql/migrations/create-documents-vectorstore-table-fixed.sql`
- Documento PRD: `docs/provider-communication-scenarios.md`
- Historia relacionada: `docs/stories/1.16.provider-communication-workflow.md`

### 🚀 Próximos Pasos Sugeridos:

1. Ejecutar migración SQL en VPS (si no está aplicada)
2. Configurar nodo "Supabase Vector Store" en workflows n8n
3. Probar inserción de FAQs usando `insert_faq_document()`
4. Validar búsqueda semántica con threshold 0.8
5. Implementar workflow de actualización automática desde respuestas de proveedores

---

**Autor:** James (Dev Agent)  
**Fecha:** 11 de octubre de 2025  
**Versión documento:** 1.1.0
