# 3. Tech Stack

Tabla definitiva de tecnologías (única fuente de verdad). Las versiones marcadas "planned" indican adopción futura condicionada a escala.

| Category | Technology | Version | Purpose | Rationale |
|----------|------------|---------|---------|-----------|
| Frontend Language | TypeScript | 5.5.x | Tipado estático compartido FE/BE | Consistencia, reducción bugs, DX superior |
| Frontend Framework | Next.js | 15.x | SSR/ISR App Router panel admin | Adoptado estable: Partial Prerendering, mejoras streaming y caching; experiencia previa del equipo |
| Runtime | Node.js | 20.x LTS | Runtime build FE y ejecución API / workers | LTS estable, incluye fetch nativo (basado en undici); upgrade 22.x tras validación dependencias |
| UI Component Library | shadcn/ui (Radix + Tailwind) | Snapshot commit | Librería de componentes accesibles reutilizables | Generador sobre Radix + Tailwind: acelera UI consistente, permite control total del código copiando componentes |
| State Management | Zustand + TanStack Query | Zustand 4.x / Query 5.x | Estado local ligero + server state caching | Minimiza boilerplate comparado con Redux; Query optimiza fetching |
| Backend Language | TypeScript | 5.5.x | Código dominio y API | Unificación lenguaje fullstack |
| Backend Framework | NestJS | 11.x | Organización modular API / DI | Convenciones, integración testing y guards auth |
| API Style | REST (OpenAPI 3.1) | Spec 3.1 | Endpoints CRUD y acciones dominio | Simplicidad integración n8n / panel; amplia tooling |
| Database | Supabase Postgres | PG 15.x + pgvector 0.5.x | Persistencia dominio + embeddings RAG/memoria | Servicio gestionado, soporte vector nativo, menos Ops |
| Cache | Redis (optional) | 7.2.x (planned) | Locks, rate limiting, colas ligeras futuro | Solo cuando >1k conv/día para no sobre‑optimizar |
| File Storage | Supabase Storage | Managed | Comprobantes de pago (URLs firmadas) | Integrado mismo proveedor, latencia baja, ACL simple |
| Authentication | Supabase Auth (GoTrue) | 2.x | Gestión usuarios panel / JWT | Acelera MVP, OAuth futuro fácil, elimina auth custom inicial |
| Frontend Testing | Vitest + Testing Library | Vitest 1.x | Unit + component tests | Rapidez, ESM friendly, converge con tooling moderno |
| Backend Testing | Jest | 29.x | Unit + integration API | Integración madura con Nest (schematics, mocks) |
| E2E Testing | Playwright | 1.46.x | Flujos end‑to‑end panel/API | Confiable, tracing y fixtures potentes |
| Build Tool | Turborepo + npm workspaces | 1.x | Caches y orquestación monorepo | Acelera builds/pruebas incrementales |
| Bundler/Transpile | Next.js SWC + tsc (types) | SWC builtin | Empaquetado panel / chequeo tipos | Aprovecha pipeline optimizada Next; evita duplicar bundlers |
| IaC Tool | Terraform (futuro) | 1.9.x (planned) | Gestionar infra multi‑env | Adoptar cuando se cree staging / separar recursos |
| CI/CD | GitHub Actions | n/a | Pipelines build/test/deploy | Integración nativa repos, marketplace actions |
| Monitoring | Prometheus + Grafana | Prom 2.53.x / Graf 11.x | Métricas negocio & sistema | Stack OSS estándar, fácil extensión |
| Logging | Loki + Pino | Loki 2.9.x / Pino 8.x | Logs estructurados centralizados | Bajo overhead y correlación request-id |
| CSS Framework | Tailwind CSS | 3.4.x | Estilos utilitarios panel | Velocidad iteración y consistencia diseño |
| OCR | Tesseract | 5.3.x | Extracción texto comprobantes | OSS, suficiente para PoC; reemplazable por servicio ML |
| Orchestration | n8n | 1.70.x | Workflows inbound, pagos, OCR pipeline | Visual, rápido iterar, delega branching conversational |
| Vector / RAG | pgvector (Supabase) | 0.5.x | Similaridad embeddings intents/RAG | Nativo en Postgres, simplifica queries híbridas |
| Validation | Zod | 3.x | Esquemas DTO API / parsing | Madurez y ecosistema; Zod 4.0.1 recién lanzado → migración tras estabilizar breaking changes |
| HTTP Client (BE) | undici | 6.x | Llamadas externas (WhatsApp, email) | Alto rendimiento + control fino; recordar consumir/dumpear body para liberar recursos |
| Messaging (futuro) | BullMQ (optional) | 4.x (planned) | Jobs diferidos / retries complejos | Solo si Redis se introduce y colas crecen |

Notas:
- Prisma se mantiene evaluado; inicialmente se usará `supabase-js` + capa repos + Zod. Si complejidad queries crece o se desea migración DB alternativa, reconsiderar Prisma.
- Redis y BullMQ se activarán únicamente tras métricas reales que justifiquen colas dedicadas.
- Versiones "x" permiten parches sin actualizar documento (seguir semver minor/patch). Cambios major requieren actualizar esta sección y changelog.
 - Validación versiones: Adoptado Next.js 15.x estable (PPR + mejoras server actions); Zod 4 recién liberado → diferir adopción; Node 20.x LTS garantiza compatibilidad (plan evaluar 22.x). Consumo correcto de responses en undici para evitar leaks.

Próximo paso tras confirmación: Sección 4 (Data Models) con interfaces compartidas y relaciones clave.

<!-- 4. Data Models -->