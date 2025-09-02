# Orchestrator

Este directorio contiene todos los workflows de n8n y scripts relacionados con la orquestación del sistema de reservas.

## Estructura

```
orchestrator/
├── README.md                 # Este archivo
├── workflows/               # Workflows exportados de n8n (.json)
│   └── wf_inbound_router_v1.json  # Router principal WhatsApp
├── scripts/                # Scripts auxiliares y funciones de nodos
│   ├── normalize-phone-function.js     # Función normalización teléfonos
│   ├── update-metrics-function.js      # Función métricas workflow
│   ├── response-payload-function.js    # Función respuesta webhook
│   ├── export-workflows.js            # Exportar workflows desde n8n
│   ├── import-workflows.js            # Importar workflows a n8n
│   └── backup-n8n.sh                 # Backup de configuración n8n
└── docs/                   # Documentación específica de workflows
    ├── workflow-naming.md
    └── deployment-guide.md
```

## Workflows Principales

### 1. wf_inbound_router_v1
**Archivo**: `workflows/wf_inbound_router_v1.json`  
**Propósito**: Router principal de mensajes entrantes WhatsApp  
**Webhook URL**: `https://n8n2.devaw.xyz/webhook/whatsapp-webhook`  

**Nodos y Funciones**:
- `10_webhook_inbound`: Recibe webhook WhatsApp Cloud API
- `20_normalize_phone`: Normaliza teléfono E.164 + hash → `scripts/normalize-phone-function.js`
- `30_upsert_customer`: HTTP Request → NestJS `/customers/upsert`
- `40_upsert_conversation`: HTTP Request → NestJS `/conversations/inbound`
- `50_persist_webhook_event`: HTTP Request → NestJS `/webhook-events`
- `60_persist_message`: HTTP Request → NestJS `/messages`
- `70_update_metrics`: Métricas workflow → `scripts/update-metrics-function.js`
- `80_response_payload`: Prepara respuesta → `scripts/response-payload-function.js`
- `90_reply`: Responde HTTP 200 a WhatsApp

## Scripts de Funciones

### normalize-phone-function.js
Función JavaScript para el nodo `20_normalize_phone`:
- Extrae datos del webhook WhatsApp
- Normaliza número a formato E.164
- Genera hash determinista (sin crypto module)
- Crea correlation ID único

### update-metrics-function.js  
Función JavaScript para el nodo `70_update_metrics`:
- Calcula tiempo de procesamiento
- Genera métricas estructuradas
- Log para sistema de monitoreo

### response-payload-function.js
Función JavaScript para el nodo `80_response_payload`:
- Prepara respuesta HTTP estándar
- Incluye correlation ID
- Formato JSON consistente

## Convenciones

### Naming Convention
- Prefijo: `wf_` (workflow)
- Categoría: `inbound|outbound|processing|admin`
- Nombre: descriptivo en snake_case
- Versión: `_v1`, `_v2`, etc.

Ejemplo: `wf_inbound_router_v1`

### Node Naming
- Usar nombres descriptivos en inglés
- Incluir propósito: `Parse WhatsApp Message`
- Para conditional nodes: `Check Message Type`
- Para HTTP requests: `POST Customer to DB`

### Error Handling
- Todos los workflows deben tener error handling
- Usar error workflow global: `wf_error_handler_v1`
- Log errores en tabla `workflow_errors`

## Scripts de Gestión

### Export Workflows
```bash
cd orchestrator/scripts
node export-workflows.js
```

### Import Workflows  
```bash
cd orchestrator/scripts
node import-workflows.js --file=../workflows/inbound/wf_inbound_router_v1.json
```

### Backup n8n Configuration
```bash
cd orchestrator/scripts
./backup-n8n.sh
```

## Development Workflow

1. **Desarrollar** workflow en n8n UI
2. **Exportar** usando script cuando esté estable
3. **Versionado** en Git con tag semántico
4. **Import** a otras instancias n8n (staging, prod)

## Testing

- Usar workflow `wf_test_runner_v1` para tests automatizados
- Test data en `orchestrator/test-data/`
- Validar workflows antes de deploy a producción

## Monitoring

- Health check endpoint: `/webhook/health`
- Metrics collection: workflow execution times, error rates
- Alerts configuradas para workflows críticos

## Next Steps

1. Configurar export/import automatizado
2. Implementar workflow testing framework
3. Setup monitoring y alerting
4. Documentar troubleshooting común
