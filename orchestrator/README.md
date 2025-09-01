# Orchestrator

Este directorio contiene todos los workflows de n8n y scripts relacionados con la orquestación del sistema de reservas.

## Estructura

```
orchestrator/
├── README.md                 # Este archivo
├── workflows/               # Workflows exportados de n8n (.json)
│   ├── inbound/            # Workflows de entrada (WhatsApp, webhooks)
│   ├── outbound/           # Workflows de salida (envío mensajes)
│   ├── processing/         # Workflows de procesamiento interno
│   └── admin/              # Workflows administrativos
├── scripts/                # Scripts auxiliares
│   ├── export-workflows.js # Exportar workflows desde n8n
│   ├── import-workflows.js # Importar workflows a n8n
│   └── backup-n8n.sh      # Backup de configuración n8n
└── docs/                   # Documentación específica de workflows
    ├── workflow-naming.md
    └── deployment-guide.md
```

## Workflows Principales

### 1. Inbound Flows
- **wf_inbound_router_v1**: Router principal de mensajes entrantes WhatsApp
- **wf_webhook_processor_v1**: Procesador genérico de webhooks externos

### 2. Processing Flows  
- **wf_conversation_manager_v1**: Gestión de conversaciones y contexto
- **wf_reservation_processor_v1**: Procesamiento de reservas y validaciones
- **wf_payment_verification_v1**: Verificación de comprobantes de pago

### 3. Outbound Flows
- **wf_whatsapp_sender_v1**: Envío de mensajes WhatsApp
- **wf_notification_dispatcher_v1**: Dispatcher de notificaciones multi-canal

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
