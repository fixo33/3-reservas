# 7. Security & Compliance

Objetivo: Definir estrategia integral de seguridad que proteja datos PII, cumpla con GDPR, implemente defensa en profundidad y establezca procedimientos de respuesta a incidentes. Enfoque pragmático adaptado al contexto (VPS + servicios gestionados) sin sobre-ingeniería temprana.

### 7.1 Principios de Seguridad
- **Defense in Depth:** Múltiples capas de protección (network, application, data, identity).
- **Least Privilege:** Acceso mínimo necesario para cada rol y servicio.
- **Zero Trust Network:** Validación explícita de todas las conexiones, incluso internas.
- **Privacy by Design:** Minimización PII desde diseño; cifrado por defecto; retención controlada.
- **Incident Response:** Procedimientos documentados para detección, contención y recuperación.
- **Compliance as Code:** Políticas automatizadas donde sea posible (RLS, retention, access logs).
- **Security Awareness:** Training básico para operadores del panel; documentación amenazas comunes.

### 7.2 Threat Model & Risk Assessment

#### 7.2.1 Assets Críticos
| Asset | Valor | Impacto Compromiso | Probabilidad |
|-------|-------|-------------------|-------------|
| **Customer PII** (phone, name) | Alto | Regulatorio (GDPR) + reputacional | Medio |
| **Payment Proofs** (comprobantes) | Alto | Financiero + legal (disputas) | Medio |
| **Conversation History** | Medio | Privacidad + competitivo | Bajo |
| **Provider Business Data** | Medio | Competitivo + operacional | Bajo |
| **System Credentials** | Crítico | Acceso total + lateral movement | Alto |
| **API Keys** (WhatsApp, Supabase) | Crítico | Interrupción servicio + costi | Medio |

#### 7.2.2 Threat Actors & Attack Vectors
```
1. EXTERNAL ATTACKERS
   - Web Application Attacks: SQLi, XSS, CSRF, API abuse
   - Credential Stuffing: panel login, API keys exposure
   - Data Exfiltration: scraping PII, payment proofs
   
2. INTERNAL THREATS
   - Malicious Insiders: operators accessing unauthorized data
   - Accidental Exposure: misconfiguración, logs verbose
   
3. SUPPLY CHAIN
   - Dependency Vulnerabilities: npm packages, Docker images
   - Third-party Service Compromise: Supabase, WhatsApp API
   
4. COMPLIANCE VIOLATIONS
   - GDPR Non-compliance: retention excessive, consent missing
   - Data Residency: almacenamiento fuera UE
```

#### 7.2.3 Risk Matrix
```
         Low Impact    Medium Impact    High Impact
High Probability:    API DoS          Credential Leak   Customer PII Breach
Med Probability:     Config Drift     Payment Fraud     Ransom/Encryption  
Low Probability:     Minor Bugs       Service Outage    Full System Comp.
```

### 7.3 Network Security

#### 7.3.1 VPS Hardening
```yaml