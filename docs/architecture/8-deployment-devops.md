# 8. Deployment & DevOps

Objetivo: Definir estrategia completa de deployment, CI/CD, gestión de entornos e infraestructura como código para garantizar entregas confiables, rollbacks seguros y escalabilidad operativa del sistema de reservas WhatsApp.

### 8.1 Principios DevOps
- **Infrastructure as Code:** Toda infraestructura versionada y reproducible mediante Terraform + Docker Compose.
- **GitOps Workflow:** Deployments automáticos triggered por merge a ramas específicas (main→production, develop→staging).
- **Immutable Infrastructure:** Contenedores inmutables con versioning; rollback mediante cambio de image tag.
- **Blue-Green Deployments:** Zero-downtime deployments con health checks y automatic rollback en caso de fallo.
- **Environment Parity:** Máxima similitud entre staging y production para reducir "works on my machine".
- **Observability-First Deployments:** Métricas y logs configurados antes que la aplicación; monitoring de deployment success.
- **Security by Default:** Secrets management centralizado, images escaneadas, networks aisladas.
- **Gradual Rollouts:** Feature flags para separar deployment de release; canary deployments para cambios críticos.

### 8.2 Arquitectura de Entornos

#### 8.2.1 Entornos y Propósito
| Entorno | Propósito | Infrastructure | Data Strategy | Access |
|---------|-----------|----------------|---------------|---------|
| **Local** | Desarrollo individual | Docker Compose + SQLite/Postgres local | Synthetic data + DB seeds | Developer workstation |
| **Development** | Integration testing continuo | Shared VPS + Supabase development project | Refreshed weekly from production subset | Team developers |
| **Staging** | Pre-production validation | Production-like VPS + Supabase staging project | Production-like data (anonymized) | QA + Product team |
| **Production** | Live system | Dedicated VPS + Supabase production project | Real customer data | Admin + monitoring only |

#### 8.2.2 Environment Configuration Strategy
```bash