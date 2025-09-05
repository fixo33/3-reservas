# Checklist de Integración - Story 1.5
# AI Agent + Database Tool

## ✅ PRE-INTEGRACIÓN

### Archivos Generados:
- [ ] `orchestrator/scripts/activity-database-tool.js` - Creado ✅
- [ ] `orchestrator/prompts/ai-agent-system-prompt-enhanced.md` - Creado ✅
- [ ] `sql/migrations/add-activities-table-fixed.sql` - Ejecutado ✅

### Base de Datos:
- [ ] Tabla `activities` creada con 4 registros de prueba ✅
- [ ] Conexión Supabase funcional ✅
- [ ] Credenciales configuradas en n8n ✅

## 🔧 INTEGRACIÓN MANUAL EN N8N

### Paso 1: Configurar Code Tool
1. [ ] Abrir workflow del AI Agent
2. [ ] Agregar nuevo nodo "Code Tool"
3. [ ] Copiar contenido de `activity-database-tool.js`
4. [ ] Nombrar el tool como: `activity_database`
5. [ ] Conectar Code Tool al AI Agent

### Paso 2: Actualizar System Prompt
1. [ ] Localizar nodo "AI Agent" 
2. [ ] Reemplazar System Prompt actual
3. [ ] Copiar contenido de `ai-agent-system-prompt-enhanced.md`
4. [ ] Guardar cambios

### Paso 3: Configurar Conexiones
```
[Webhook] → [AI Agent] → [Tools]
                ↓         ↓
            [FSM Tool] [Database Tool]
```

## 🧪 VALIDACIÓN FUNCIONAL

### Test 1: Catálogo Completo
**Input**: "¿Qué actividades tienen disponibles?"
**Esperado**: Lista con 4 actividades y precios específicos
- [ ] Casa Rural El Roble - 80€/noche
- [ ] Senderismo Guiado - 25€/persona  
- [ ] Kayak en el Río - 45€/persona
- [ ] Cena Rural - 35€/persona

### Test 2: Consulta Específica
**Input**: "¿Cuánto cuesta el senderismo?"
**Esperado**: "25€ por persona, grupos hasta 12"
- [ ] Precio específico mencionado
- [ ] Capacidad incluida
- [ ] Respuesta natural

### Test 3: Búsqueda con Filtros
**Input**: "Algo para 8 personas por menos de 50€"
**Esperado**: Kayak (45€, hasta 8) y Senderismo (25€, hasta 12)
- [ ] Solo actividades que cumplen criterios
- [ ] Precios y capacidades mostrados

### Test 4: Manejo de Errores
**Input**: Desconectar base de datos temporalmente
**Esperado**: Fallback a datos mock + mensaje de verificación
- [ ] No falla el workflow
- [ ] Datos de respaldo mostrados
- [ ] Usuario informado del estado

## 📊 VERIFICACIÓN TÉCNICA

### Code Tool Logs:
- [ ] Verificar llamadas a Supabase en logs n8n
- [ ] Confirmar cache funcionando (5 min TTL)
- [ ] Validar transformación JSON correcta

### Performance:
- [ ] Respuestas < 3 segundos
- [ ] Cache reduce llamadas repetitivas
- [ ] Sin timeouts en database queries

### Error Handling:
- [ ] Conexión DB falla → Mock data
- [ ] Query malformado → Error específico
- [ ] Timeout → Retry + fallback

## 🎯 CRITERIOS DE ÉXITO

### Funcional:
✅ **ANTES**: "Tenemos varias actividades disponibles"
✅ **DESPUÉS**: "Casa Rural El Roble - 80€/noche (hasta 6 personas)"

### Técnico:
- [ ] Zero downtime durante integración
- [ ] Backward compatibility con FSM tool
- [ ] Database queries optimizadas

### UX:
- [ ] Respuestas más específicas y útiles
- [ ] Conversaciones más naturales
- [ ] Datos siempre actualizados

## 🚀 POST-INTEGRACIÓN

### Monitoreo:
- [ ] Activar logs en n8n para database tool
- [ ] Configurar alertas por errores de conexión
- [ ] Revisar performance después de 24h

### Datos:
- [ ] Agregar más actividades reales
- [ ] Configurar actualización automática
- [ ] Implementar sistema de precios dinámicos

### Evolución:
- [ ] Story 1.6: Implementar `check_availability`
- [ ] Story 1.7: Integrar sistema de reservas
- [ ] Story 1.8: Analytics de conversaciones

## 📋 NOTAS DE IMPLEMENTACIÓN

**Credenciales Necesarias:**
- Supabase URL y API Key ya configuradas ✅

**Variables de Entorno:**
- n8n ya tiene acceso a Supabase ✅

**Backup Plan:**
- Mock data en Code Tool funciona sin DB ✅
- FSM tool mantiene funcionalidad existente ✅

## ✋ SEÑALES DE ALERTA

🔴 **DETENER si:**
- Database tool rompe FSM functionality
- Respuestas toman > 5 segundos
- Errores de autenticación Supabase
- Workflow crashes con nuevas queries

🟡 **REVISAR si:**
- Cache no funciona correctamente
- Mock data se muestra con DB disponible
- Logs muestran queries lentos
- Users reportan info desactualizada

## 🎉 ÉXITO COMPLETO

**Story 1.5 COMPLETADA cuando:**
- [ ] Todos los tests pasan ✅
- [ ] Performance < 3s ✅  
- [ ] Zero breaking changes ✅
- [ ] Users reciben datos específicos ✅
- [ ] AI Agent usa database tool naturalmente ✅

---

**READY FOR MANUAL INTEGRATION** 🚀
