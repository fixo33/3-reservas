# 5. API Specification

Objetivo: Definir contratos REST OpenAPI 3.1 para interacción panel administrativo ↔ backend y n8n workflows ↔ backend. Organizado por dominios funcionales con esquemas Zod derivados de interfaces TypeScript. Incluye versionado, autenticación, manejo de errores estándar y patrones de paginación.

### 5.1 Principios API Design
- **RESTful Resource-Oriented:** Endpoints siguen convenciones REST estándar (GET, POST, PUT, DELETE) sobre recursos (`/reservations`, `/payments`).
- **OpenAPI 3.1 Specification:** Documentación máquina-readable con generación automática de SDKs y validación request/response.
- **Consistent Error Envelope:** Formato uniforme errores HTTP con `error_code`, `message`, `details` y `correlation_id`.
- **Pagination Standards:** Cursor-based para recursos grandes (mensajes) y offset-based para listados pequeños (reservas por provider).
- **Request/Response Validation:** Zod schemas en runtime + OpenAPI types en compile-time.
- **API Versioning:** URL versioning (`/api/v1/`) con deprecation policy (6 meses notice).
- **Authentication:** Bearer JWT (Supabase Auth) con scopes diferenciados por rol (admin, agent, webhook).
- **Idempotency:** Headers `Idempotency-Key` para operaciones mutantes críticas (crear reserva, procesar pago).
- **Rate Limiting:** Implementado en reverse proxy (future Redis-backed) con headers informativos.

### 5.2 Base URL & Authentication
```
Base URL: https://api.reservas.domain.com/api/v1
Authentication: Bearer <supabase_jwt_token>
Content-Type: application/json
```

Roles y scopes:
- `admin`: CRUD completo sobre todas las entidades + analytics endpoints.
- `agent`: Lectura reservas/conversaciones + actualización estado reservas (no delete).
- `webhook`: Solo endpoints específicos webhook (inbound messages, payment notifications).
- `system`: Para workflows n8n (interno, service role key).

### 5.3 Error Handling Standard
Formato error uniforme:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Los datos proporcionados son inválidos",
    "details": {
      "field_errors": {
        "start_date": ["Fecha debe ser futura"],
        "party_size": ["Debe ser mayor que 0"]
      }
    },
    "correlation_id": "req_01HZ8K9XMWQT7R2F4YKGB3N5S7"
  }
}
```

HTTP Status Codes:
- `200` OK, `201` Created, `204` No Content
- `400` Bad Request (validación), `401` Unauthorized, `403` Forbidden, `404` Not Found
- `409` Conflict (optimistic locking), `422` Unprocessable Entity (business rules)
- `429` Too Many Requests, `500` Internal Server Error

### 5.4 Endpoints por Dominio

#### 5.4.1 Providers Management
```
GET    /providers                    # List providers (admin only)
POST   /providers                    # Create provider (admin only)
GET    /providers/{id}               # Get provider details
PUT    /providers/{id}               # Update provider (admin only)
DELETE /providers/{id}               # Delete provider (admin only)
GET    /providers/{id}/activities    # List activities for provider
GET    /providers/{id}/reservations  # List reservations for provider (paginated)
```

#### 5.4.2 Activities Management
```
GET    /activities                   # List activities (filtros: provider_id, available_date)
POST   /activities                   # Create activity (admin only)
GET    /activities/{id}              # Get activity details
PUT    /activities/{id}              # Update activity (admin only)
DELETE /activities/{id}              # Delete activity (admin only)
GET    /activities/{id}/availability # Check availability for date range
```

#### 5.4.3 Customers Management
```
GET    /customers                    # List customers (admin/agent, search by phone_hash)
POST   /customers                    # Create customer (usually via webhook)
GET    /customers/{id}               # Get customer details
PUT    /customers/{id}               # Update customer (minimal PII updates)
GET    /customers/{id}/reservations  # Customer reservation history
GET    /customers/{id}/conversations # Customer conversation history
```

#### 5.4.4 Reservations (Core Domain)
```
GET    /reservations                 # List reservations (filtros: status, provider_id, date_range)
POST   /reservations                 # Create reservation (webhook/panel)
GET    /reservations/{id}            # Get reservation details + related entities
PUT    /reservations/{id}            # Update reservation (business rules validation)
DELETE /reservations/{id}            # Cancel reservation (FSM transition)
POST   /reservations/{id}/transitions # Execute state transition (con reason)
GET    /reservations/{id}/state-history # Get FSM transition history
POST   /reservations/{id}/confirm    # Confirm reservation (shortcut transition)
POST   /reservations/{id}/cancel     # Cancel reservation (shortcut transition)
```

#### 5.4.5 Payments & Proofs
```
GET    /payments                     # List payments (filtros: status, reservation_id)
POST   /payments                     # Create payment (via webhook typically)
GET    /payments/{id}                # Get payment details
PUT    /payments/{id}                # Update payment status
GET    /payments/{id}/proofs         # List payment proofs for payment
POST   /payments/{id}/proofs         # Upload payment proof (multipart)
GET    /payment-proofs/{id}          # Get proof details + metadata
PUT    /payment-proofs/{id}          # Update proof status (verification result)
DELETE /payment-proofs/{id}          # Delete proof (before verification only)
GET    /payment-proofs/{id}/download # Download proof file (signed URL)
POST   /payment-proofs/{id}/verify   # Trigger OCR verification
```

#### 5.4.6 Conversations & Messages
```
GET    /conversations               # List conversations (filtros: customer_id, open)
POST   /conversations               # Create conversation
GET    /conversations/{id}          # Get conversation details
PUT    /conversations/{id}          # Update conversation (close/reopen)
GET    /conversations/{id}/messages # List messages (cursor paginated, desc order)
POST   /conversations/{id}/messages # Send message (inbound/outbound)
GET    /messages/{id}               # Get message details
POST   /conversations/{id}/memory   # Store memory embedding
GET    /conversations/{id}/memory   # Retrieve relevant memories (vector search)
```

#### 5.4.7 Webhooks (External Integration)
```
POST   /webhooks/whatsapp           # WhatsApp Cloud API webhook
POST   /webhooks/payment-gateway    # Payment gateway notifications
GET    /webhooks/events             # List webhook events (admin debugging)
POST   /webhooks/events/{id}/replay # Replay failed webhook event
```

#### 5.4.8 Analytics & Reporting
```
GET    /analytics/dashboard         # KPIs dashboard (reservations, revenue)
GET    /analytics/reservations      # Reservation analytics (time series)
GET    /analytics/conversations     # Conversation metrics (volume, resolution)
GET    /analytics/payments          # Payment success rates, amounts
```

#### 5.4.9 System & Health
```
GET    /health                      # Health check (public)
GET    /health/detailed             # Detailed health (admin only)
GET    /metrics                     # Prometheus metrics endpoint
GET    /api-docs                    # OpenAPI 3.1 specification (public)
```

### 5.5 Request/Response Schemas (OpenAPI)

#### 5.5.1 Reservation Schemas
```yaml
CreateReservationRequest:
  type: object
  required: [activity_id, customer_id, start_date, end_date, party_size]
  properties:
    activity_id: { type: string, pattern: '^[0-9A-HJKMNP-TV-Z]{26}$' }
    customer_id: { type: string, pattern: '^[0-9A-HJKMNP-TV-Z]{26}$' }
    start_date: { type: string, format: date }
    end_date: { type: string, format: date }
    party_size: { type: integer, minimum: 1, maximum: 20 }
    notes: { type: string, maxLength: 500 }

ReservationResponse:
  type: object
  properties:
    id: { type: string }
    activity_id: { type: string }
    provider_id: { type: string }
    customer_id: { type: string }
    start_date: { type: string, format: date }
    end_date: { type: string, format: date }
    party_size: { type: integer }
    status: { type: string, enum: [pending, awaiting_payment, payment_submitted, payment_verifying, confirmed, cancelled, expired] }
    total_price_cents: { type: integer }
    currency: { type: string, default: EUR }
    expires_at: { type: string, format: date-time, nullable: true }
    notes: { type: string, nullable: true }
    version: { type: integer }
    created_at: { type: string, format: date-time }
    updated_at: { type: string, format: date-time }
    # Expanded relations (optional)
    activity: { $ref: '#/components/schemas/ActivityResponse' }
    customer: { $ref: '#/components/schemas/CustomerResponse' }
    payments: { type: array, items: { $ref: '#/components/schemas/PaymentResponse' } }

TransitionReservationRequest:
  type: object
  required: [to_status]
  properties:
    to_status: { type: string, enum: [awaiting_payment, payment_submitted, confirmed, cancelled, expired] }
    reason: { type: string, maxLength: 200 }
    metadata: { type: object }
```

#### 5.5.2 Payment & Proof Schemas
```yaml
CreatePaymentRequest:
  type: object
  required: [reservation_id, amount_cents]
  properties:
    reservation_id: { type: string }
    amount_cents: { type: integer, minimum: 1 }
    currency: { type: string, default: EUR }
    external_reference: { type: string, maxLength: 100 }

PaymentResponse:
  type: object
  properties:
    id: { type: string }
    reservation_id: { type: string }
    amount_cents: { type: integer }
    currency: { type: string }
    status: { type: string, enum: [pending, proof_received, verifying, confirmed, rejected] }
    external_reference: { type: string, nullable: true }
    version: { type: integer }
    created_at: { type: string, format: date-time }
    updated_at: { type: string, format: date-time }
    proofs: { type: array, items: { $ref: '#/components/schemas/PaymentProofResponse' } }

PaymentProofResponse:
  type: object
  properties:
    id: { type: string }
    payment_id: { type: string }
    storage_path: { type: string }
    sha256: { type: string }
    phash: { type: string, nullable: true }
    expires_at: { type: string, format: date-time }
    ocr_text: { type: string, nullable: true }
    status: { type: string, enum: [pending, verified, rejected] }
    created_at: { type: string, format: date-time }
    download_url: { type: string, format: uri, description: "Signed URL for file download" }
```

#### 5.5.3 Conversation & Message Schemas
```yaml
CreateConversationRequest:
  type: object
  required: [customer_id]
  properties:
    customer_id: { type: string }
    provider_id: { type: string, nullable: true }
    reservation_id: { type: string, nullable: true }

MessageResponse:
  type: object
  properties:
    id: { type: string }
    conversation_id: { type: string }
    role: { type: string, enum: [user, assistant, system, provider] }
    direction: { type: string, enum: [inbound, outbound] }
    content: { type: string }
    created_at: { type: string, format: date-time }

CreateMessageRequest:
  type: object
  required: [role, direction, content]
  properties:
    role: { type: string, enum: [user, assistant, system, provider] }
    direction: { type: string, enum: [inbound, outbound] }
    content: { type: string, maxLength: 2000 }
    raw_payload: { type: object, description: "Original webhook payload" }
```

### 5.6 Pagination & Filtering

#### 5.6.1 Cursor Pagination (Messages)
```yaml
MessageListResponse:
  type: object
  properties:
    data: { type: array, items: { $ref: '#/components/schemas/MessageResponse' } }
    pagination:
      type: object
      properties:
        next_cursor: { type: string, nullable: true }
        prev_cursor: { type: string, nullable: true }
        has_more: { type: boolean }
