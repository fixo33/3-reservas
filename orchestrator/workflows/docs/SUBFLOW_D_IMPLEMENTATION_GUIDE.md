# Sub-flujo D: Daily Reconciliation - Implementation Guide

## Quick Start

### 1. File Location & Import
```
File: orchestrator/workflows/wf_followup_subflow_D.json
Import into n8n: Dashboard → Import from file → wf_followup_subflow_D.json
```

### 2. Node-by-Node Configuration

---

## Node Configurations

### D_ScheduleTrigger (Schedule Trigger)
**Type**: `n8n-nodes-base.scheduleTrigger`
**TypeVersion**: 1.2

**Purpose**: Trigger Sub-flujo D every 15 minutes (inherited from parent workflow)

**Configuration**:
```json
{
  "rule": {
    "interval": [{"field": "minutes", "minutesInterval": 15}]
  }
}
```

**Note**: This node inherits timing from `wf_followup.json`. Sub-flujo D has its own internal scheduling check in D0 function.

---

### D0_CheckDailyReconciliationSchedule (Function)
**Type**: `n8n-nodes-base.function`
**TypeVersion**: 1
**Position**: [500, 50]

**Purpose**: Determine if current execution should run reconciliation (only runs at specific hour)

**Configuration**:
```javascript
// Verifica si es momento de ejecutar reconciliación diaria
const now = new Date();
const hour = now.getHours();
const minute = now.getMinutes();

// Ejecutar reconciliación diaria a las 02:00 UTC (configurar la hora)
const executionHour = 2; // EDIT THIS: Change to your desired UTC hour
const shouldExecute = hour === executionHour && minute < 15; // ventana de 15 min

// Alternativamente, usar un flag para testing manual
const forceExecution = false; // SET TO TRUE for manual testing

const executeReconciliation = shouldExecute || forceExecution;
const reconciliation_date = now.toISOString().split('T')[0]; // YYYY-MM-DD
const reconciliation_window_start = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
const reconciliation_window_end = now.toISOString();

return [{ json: { executeReconciliation, reconciliation_date, reconciliation_window_start, reconciliation_window_end } }];
```

**Output**: JSON with boolean flags and time windows

**Customization**:
- Change `executionHour = 2` to desired UTC hour
- Set `forceExecution = true` for manual testing
- Adjust `minute < 15` window if needed

---

### D0_IfReconciliationScheduled (IF Node)
**Type**: `n8n-nodes-base.if`
**TypeVersion**: 2.2
**Position**: [750, 50]

**Purpose**: Route workflow based on whether reconciliation should execute

**Configuration**:
```json
{
  "parameters": {
    "conditions": {
      "options": {
        "caseSensitive": true,
        "leftValue": "",
        "typeValidation": "strict"
      },
      "conditions": [
        {
          "id": "condition-1",
          "leftValue": "={{$json.executeReconciliation}}",
          "rightValue": "",
          "operator": {
            "type": "boolean",
            "operation": "true",
            "singleValue": true
          }
        }
      ],
      "combinator": "and"
    }
  }
}
```

**Outputs**:
- **TRUE branch** (index 0): Execute reconciliation (→ D1_HTTP_GetReservationsForReconciliation)
- **FALSE branch** (index 1): Skip reconciliation (→ D8_CalcArchiveThreshold)

---

### D1_HTTP_GetReservationsForReconciliation (HTTP Request)
**Type**: `n8n-nodes-base.httpRequest`
**TypeVersion**: 1
**Position**: [1050, 50]

**Purpose**: Fetch all relevant reservations from last 24 hours

**Configuration**:
```json
{
  "parameters": {
    "requestMethod": "GET",
    "url": "={{$env.SUPABASE_URL}}/rest/v1/reservations?status=in.(awaiting_payment,confirmed,completed)&created_at=gte.{{$json.reconciliation_window_start}}&created_at=lte.{{$json.reconciliation_window_end}}",
    "responseFormat": "json",
    "jsonParameters": false,
    "headerParameters": [
      {
        "name": "apikey",
        "value": "={{$env.SUPABASE_ANON_KEY}}"
      },
      {
        "name": "Authorization",
        "value": "Bearer ={{$env.SUPABASE_ANON_KEY}}"
      }
    ]
  }
}
```

**Environment Variables Required**:
- `SUPABASE_URL`: e.g., `https://your-project.supabase.co`
- `SUPABASE_ANON_KEY`: Your Supabase anon public key

**Query Details**:
- Filters: `status=in.(awaiting_payment,confirmed,completed)` — includes payments pending and completed
- Time window: Last 24 hours (from D0 function calculation)
- Returns: Array of reservation objects

**Expected Response**:
```json
[
  {
    "id": "res-123",
    "status": "awaiting_payment",
    "customer_id": "cust-456",
    "created_at": "2024-11-27T10:00:00Z",
    "event_at": "2024-12-01T15:00:00Z"
  },
  ...
]
```

---

### D1_SplitBatch_Reconciliation (Split in Batches)
**Type**: `n8n-nodes-base.splitInBatches`
**TypeVersion**: 1
**Position**: [1350, 50]

**Purpose**: Process reservations in batches to avoid API rate limiting

**Configuration**:
```json
{
  "parameters": {
    "batchSize": 50
  }
}
```

**Customization**:
- `batchSize`: 50 (adjust down to 20 if hitting rate limits, up to 100 for speed)

**How It Works**:
- Input: Array of 500 reservations
- Output: 10 separate executions, each with 50 items
- Each batch flows through D2 → D3 → D4 → etc.

---

### D2_HTTP_CheckPaymentProof (HTTP Request)
**Type**: `n8n-nodes-base.httpRequest`
**TypeVersion**: 1
**Position**: [1650, 50]

**Purpose**: For each reservation, check if payment proof exists

**Configuration**:
```json
{
  "parameters": {
    "requestMethod": "GET",
    "url": "={{$env.SUPABASE_URL}}/rest/v1/payments?reservation_id=eq.{{$json.id}}",
    "responseFormat": "json",
    "jsonParameters": false,
    "headerParameters": [
      {
        "name": "apikey",
        "value": "={{$env.SUPABASE_ANON_KEY}}"
      },
      {
        "name": "Authorization",
        "value": "Bearer ={{$env.SUPABASE_ANON_KEY}}"
      }
    ]
  }
}
```

**Loop Context**:
- Executes once per reservation in batch
- `$json.id` = current reservation ID from D1 output
- Returns payment records (array, may be empty)

**Expected Response**:
```json
[
  {
    "id": "pay-789",
    "reservation_id": "res-123",
    "amount": 50.00,
    "payment_method": "transfer",
    "proof_url": "s3://bucket/proof.pdf",
    "created_at": "2024-11-27T11:00:00Z"
  }
]
```

---

### D3_AnalyzeDiscrepancy (Function)
**Type**: `n8n-nodes-base.function`
**TypeVersion**: 1
**Position**: [1950, 50]

**Purpose**: Compare reservation status with payment proof existence

**Configuration**:
```javascript
// Analiza discrepancias entre reservas y comprobantes de pago
const reservation = $json;
const payments = $items('D2_HTTP_CheckPaymentProof')?.[0]?.json || {};

const hasPaymentProof = payments && Object.keys(payments).length > 0;
const needsPaymentProof = ['awaiting_payment', 'confirmed'].includes(reservation.status);
const isCompleted = reservation.status === 'completed';

// Identificar discrepancia
const hasDiscrepancy = (needsPaymentProof && !hasPaymentProof) || (isCompleted && !hasPaymentProof);
const discrepancy_type = hasDiscrepancy ? 'missing_payment_proof' : 'none';
const discrepancy_severity = (discrepancy_type === 'missing_payment_proof' && reservation.status === 'completed') ? 'critical' : (discrepancy_type === 'missing_payment_proof' ? 'warning' : 'none');

const reconciliation_notes = [];
if (hasDiscrepancy) {
  reconciliation_notes.push(`Reserva ${reservation.id} en estado '${reservation.status}' sin comprobante de pago`);
}

const idempotency_key = `wf_followup:recon:${reservation.id}:${new Date().toISOString().slice(0,10)}`;

return [{ json: { reservation, hasPaymentProof, hasDiscrepancy, discrepancy_type, discrepancy_severity, reconciliation_notes, idempotency_key } }];
```

**Logic**:
- `hasPaymentProof`: True if payments array not empty
- `hasDiscrepancy`: True if missing payment proof when needed
- `discrepancy_severity`:
  - `critical`: Completed event without payment
  - `warning`: Awaiting/confirmed status without payment
  - `none`: No discrepancy

**Output**: Enhanced JSON with discrepancy analysis

---

### D4_InsertReconciliationLog (Supabase)
**Type**: `n8n-nodes-base.supabase`
**TypeVersion**: 1
**Position**: [2250, 50]

**Purpose**: Log reconciliation check result for audit trail

**Configuration**:
```json
{
  "parameters": {
    "operation": "insert",
    "tableId": "reservation_logs",
    "columns": {
      "values": [
        {
          "name": "reservation_id",
          "value": "={{$json.reservation.id}}"
        },
        {
          "name": "type",
          "value": "reconciliation_check"
        },
        {
          "name": "payload",
          "value": "={{ { status: $json.reservation.status, has_payment_proof: $json.hasPaymentProof, discrepancy_type: $json.discrepancy_type, severity: $json.discrepancy_severity } }}"
        },
        {
          "name": "result",
          "value": "={{ { has_discrepancy: $json.hasDiscrepancy, notes: $json.reconciliation_notes } }}"
        }
      ]
    }
  }
}
```

**Credentials**: `Supabase VPS Anon`

**Log Record**:
```sql
INSERT INTO reservation_logs (
  reservation_id,
  type,
  payload,
  result,
  created_at
) VALUES (
  'res-123',
  'reconciliation_check',
  '{"status": "awaiting_payment", "has_payment_proof": false, ...}',
  '{"has_discrepancy": true, "notes": [...]}',
  NOW()
);
```

---

### D4_IfDiscrepancyFound (IF Node)
**Type**: `n8n-nodes-base.if`
**TypeVersion**: 2.2
**Position**: [2550, 50]

**Purpose**: Route based on whether discrepancy was found

**Configuration**:
```json
{
  "parameters": {
    "conditions": {
      "conditions": [
        {
          "leftValue": "={{$json.hasDiscrepancy}}",
          "operator": {
            "type": "boolean",
            "operation": "true"
          }
        }
      ]
    }
  }
}
```

**Outputs**:
- **TRUE branch** (index 0): Create GitHub issue (→ D5_CreateDiscrepancyTask_GitHub)
- **FALSE branch** (index 1): Skip issue creation (→ D6_GenerateDailyReport)

---

### D5_CreateDiscrepancyTask_GitHub (HTTP Request)
**Type**: `n8n-nodes-base.httpRequest`
**TypeVersion**: 4.2
**Position**: [2850, 50]

**Purpose**: Create GitHub issue for tracking discrepancy

**Configuration**:
```json
{
  "parameters": {
    "requestMethod": "POST",
    "url": "https://api.github.com/repos/YOUR_ORG/YOUR_REPO/issues",
    "sendBody": true,
    "bodyParameters": {
      "parameters": [
        {
          "name": "title",
          "value": "[Reconciliación] Discrepancia en reserva {{$json.reservation.id}}"
        },
        {
          "name": "body",
          "value": "**Tipo de discrepancia**: {{$json.discrepancy_type}}\\n**Severidad**: {{$json.discrepancy_severity}}\\n**ID Reserva**: {{$json.reservation.id}}\\n**Estado**: {{$json.reservation.status}}\\n**Notas**: {{$json.reconciliation_notes.join(', ')}}"
        },
        {
          "name": "labels",
          "value": "[\"reconciliation\", \"{{$json.discrepancy_severity}}\"]"
        }
      ]
    },
    "headerParameters": [
      {
        "name": "Authorization",
        "value": "token {{$env.GITHUB_TOKEN}}"
      },
      {
        "name": "Accept",
        "value": "application/vnd.github.v3+json"
      }
    ]
  }
}
```

**Environment Variables Required**:
- `GITHUB_TOKEN`: Personal access token with `repo` scope

**Setup Instructions**:
1. Go to GitHub → Settings → Developer settings → Personal access tokens
2. Create new token with scopes: `repo` (full control of private repos)
3. Copy token value to n8n: Settings → Credentials → add `GITHUB_TOKEN` environment variable
4. Replace `YOUR_ORG/YOUR_REPO` with actual GitHub repository

**Alternative Integrations**:
- **Jira**: Replace URL with `https://your-jira.atlassian.net/rest/api/3/issue`
- **Trello**: Use Trello REST API endpoint with board/list IDs
- **Slack**: Replace with Slack webhook for channel notification

---

### D6_GenerateDailyReport (Function)
**Type**: `n8n-nodes-base.function`
**TypeVersion**: 1
**Position**: [3150, 150]

**Purpose**: Aggregate daily reconciliation statistics

**Configuration**:
```javascript
// Genera reporte diario de reconciliación
const now = new Date();
const report_date = now.toISOString().split('T')[0];
const report_generated_at = now.toISOString();

// Contadores (estos vendrían de un agregado en Supabase en un caso real)
// TODO: Replace with actual aggregation query
const total_reservations = 0; // PLACEHOLDER
const total_discrepancies = 0; // PLACEHOLDER
const critical_discrepancies = 0; // PLACEHOLDER
const warning_discrepancies = 0; // PLACEHOLDER

const summary = {
  report_date,
  report_generated_at,
  total_reservations,
  total_discrepancies,
  critical_discrepancies,
  warning_discrepancies,
  reconciliation_status: 'completed'
};

return [{ json: summary }];
```

**Enhancement TODO**: Replace with actual Supabase aggregation
```javascript
// Future: Query Supabase for actual counts
// SELECT COUNT(*) as total_reservations,
//        SUM(CASE WHEN has_discrepancy THEN 1 ELSE 0 END) as total_discrepancies,
//        SUM(CASE WHEN discrepancy_severity='critical' THEN 1 ELSE 0 END) as critical_discrepancies
// FROM reservation_logs WHERE type='reconciliation_check' AND created_at >= TODAY
```

---

### D7_InsertDailyReportLog (Supabase)
**Type**: `n8n-nodes-base.supabase`
**TypeVersion**: 1
**Position**: [3450, 150]

**Purpose**: Store daily report summary in audit log

**Configuration**:
```json
{
  "parameters": {
    "operation": "insert",
    "tableId": "reservation_logs",
    "columns": {
      "values": [
        {
          "name": "reservation_id",
          "value": "system"
        },
        {
          "name": "type",
          "value": "daily_reconciliation_report"
        },
        {
          "name": "payload",
          "value": "={{ { report_date: $json.report_date, total_reservations: $json.total_reservations, total_discrepancies: $json.total_discrepancies } }}"
        },
        {
          "name": "result",
          "value": "={{ { status: $json.reconciliation_status } }}"
        }
      ]
    }
  }
}
```

---

### D8_CalcArchiveThreshold (Function)
**Type**: `n8n-nodes-base.function`
**TypeVersion**: 1
**Position**: [3150, 300]

**Purpose**: Calculate date threshold for archiving old reservations

**Configuration**:
```javascript
// Limpieza y mantenimiento: archiva reservas antiguas (>90 días completadas)
const now = new Date();
const archiveThreshold = 90; // días — EDIT THIS if needed
const archive_before_date = new Date(now.getTime() - archiveThreshold * 24 * 60 * 60 * 1000).toISOString();

return [{ json: { archive_before_date, archiveThreshold } }];
```

**Customization**:
- Change `archiveThreshold = 90` to desired number of days

---

### D9_ArchiveOldReservations (HTTP Request)
**Type**: `n8n-nodes-base.httpRequest`
**TypeVersion**: 4.2
**Position**: [3450, 300]

**Purpose**: Mark completed reservations older than threshold as archived

**Configuration**:
```json
{
  "parameters": {
    "requestMethod": "PATCH",
    "url": "={{$env.SUPABASE_URL}}/rest/v1/reservations?status=eq.completed&completed_at=lt.{{$json.archive_before_date}}",
    "sendBody": true,
    "bodyParameters": {
      "parameters": [
        {
          "name": "archived",
          "value": "true"
        },
        {
          "name": "archive_date",
          "value": "={{new Date().toISOString()}}"
        }
      ]
    },
    "headerParameters": [
      {
        "name": "apikey",
        "value": "={{$env.SUPABASE_ANON_KEY}}"
      },
      {
        "name": "Authorization",
        "value": "Bearer ={{$env.SUPABASE_ANON_KEY}}"
      }
    ]
  }
}
```

**Database Update**:
```sql
UPDATE reservations
SET archived = true, archive_date = NOW()
WHERE status = 'completed' AND completed_at < (NOW() - 90 DAYS)
```

---

## Environment Variables Setup

### In n8n Settings

Go to: **Settings → Variables → Environment Variables**

Add these variables:

```
SUPABASE_URL = https://your-project.supabase.co
SUPABASE_ANON_KEY = eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
GITHUB_TOKEN = ghp_xxxxxxxxxxxxxxxxxxxxx
```

### Verify Variables

Test in any Function node:
```javascript
// This should output your Supabase URL
console.log($env.SUPABASE_URL);
// Output: https://your-project.supabase.co
```

---

## Customization Examples

### Change Reconciliation Hour

**In D0_CheckDailyReconciliationSchedule**:
```javascript
// Original: Runs at 02:00 UTC
const executionHour = 2;

// Change to run at 15:00 UTC (3 PM)
const executionHour = 15;

// Change to run at 00:00 UTC (midnight)
const executionHour = 0;
```

### Change Archive Threshold

**In D8_CalcArchiveThreshold**:
```javascript
// Original: 90 days
const archiveThreshold = 90;

// Change to 60 days
const archiveThreshold = 60;

// Change to 180 days
const archiveThreshold = 180;
```

### Change Batch Size

**In D1_SplitBatch_Reconciliation**:
```json
// Original: 50 per batch
"batchSize": 50

// Faster but more API calls (risk of rate limiting)
"batchSize": 100

// Slower but fewer API calls
"batchSize": 20
```

### Add Slack Notification Instead of GitHub

Replace **D5_CreateDiscrepancyTask_GitHub** with:

```json
{
  "parameters": {
    "requestMethod": "POST",
    "url": "https://hooks.slack.com/services/YOUR/WEBHOOK/URL",
    "sendBody": true,
    "bodyParameters": {
      "parameters": [
        {
          "name": "text",
          "value": ":warning: Discrepancia encontrada: {{$json.reservation.id}} ({{$json.discrepancy_severity}})"
        },
        {
          "name": "attachments",
          "value": "{{[{\"color\": \"{{$json.discrepancy_severity === 'critical' ? 'danger' : 'warning'}}\", \"fields\": [{\"title\": \"Reserva\", \"value\": \"{{$json.reservation.id}}\", \"short\": true}, {\"title\": \"Severidad\", \"value\": \"{{$json.discrepancy_severity}}\", \"short\": true}, {\"title\": \"Estado\", \"value\": \"{{$json.reservation.status}}\", \"short\": true}]}]}}"
        }
      ]
    }
  }
}
```

---

## Testing Workflow

### Step 1: Manual Test (Set forceExecution = true)
```javascript
// In D0_CheckDailyReconciliationSchedule, change:
const forceExecution = false;  // ← change to true
// Then run the workflow
// After testing, change back to false
```

### Step 2: Verify Output at Each Node
- **D1_HTTP_GetReservationsForReconciliation**: Should return array of reservations
- **D3_AnalyzeDiscrepancy**: Should show `hasDiscrepancy: true/false`
- **D4_InsertReconciliationLog**: Check `reservation_logs` table in Supabase
- **D5_CreateDiscrepancyTask_GitHub**: Check GitHub issues created
- **D9_ArchiveOldReservations**: Check `archived` field in Supabase

### Step 3: Production Deployment
1. Revert `forceExecution = false`
2. Verify execution hour matches your timezone
3. Activate parent workflow `wf_followup`
4. Monitor first 24 hours of execution

---

## Troubleshooting

### Issue: "No results returned from Supabase"
**Solution**:
- Check environment variables are set
- Verify table names: `reservations`, `payments`, `reservation_logs`
- Check Supabase RLS (Row Level Security) isn't blocking queries

### Issue: "GitHub API returns 401 Unauthorized"
**Solution**:
- Verify `GITHUB_TOKEN` environment variable is set
- Check token hasn't expired
- Verify token has `repo` scope permission

### Issue: "Batch size too large, getting 413 errors"
**Solution**:
- Reduce `batchSize` in D1_SplitBatch_Reconciliation from 50 to 20
- Or implement pagination with cursor

### Issue: "Workflow doesn't run at scheduled time"
**Solution**:
- Check timezone of execution hour (uses UTC)
- Verify parent workflow `wf_followup` is active
- Check n8n execution logs for errors

---

## Document History

| Date | Version | Changes |
|------|---------|---------|
| 2024-11-28 | 1.0 | Initial implementation based on 1.17 guideline |

---

**Questions?** See SUBFLOW_D_VALIDATION_REPORT.md for detailed architecture and testing information.
