# Panel de Administración - Sistema de Reservas

Panel de administración web construido con Next.js 15, React 19, TypeScript y Tailwind CSS.

## 🚀 Inicio Rápido

### Requisitos Previos

- Node.js 18+ 
- npm, yarn, pnpm o bun
- Instancia de Supabase corriendo (ver `/supabase-project`)

### Configuración

1. **Copiar variables de entorno:**

```bash
cp .env.local.example .env.local
```

2. **Configurar variables requeridas en `.env.local`:**

```env
# Supabase (Requerido)
NEXT_PUBLIC_SUPABASE_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# API (Requerido)
NEXT_PUBLIC_API_URL=http://localhost:3001
```

3. **Instalar dependencias:**

```bash
npm install
```

4. **Iniciar servidor de desarrollo:**

```bash
npm run dev
```

El panel estará disponible en [http://localhost:3002](http://localhost:3002)

## ⚙️ Configuración Opcional

### Integración con Chatwoot

Para habilitar la funcionalidad de conversaciones, configura las siguientes variables:

```env
NEXT_PUBLIC_CHATWOOT_URL=https://your-chatwoot-instance.com
NEXT_PUBLIC_CHATWOOT_ACCOUNT_ID=1
CHATWOOT_ACCESS_TOKEN=your-access-token
```

Si estas variables no están configuradas, la página de conversaciones mostrará un mensaje informativo pero el resto del panel funcionará normalmente.

## 📦 Scripts Disponibles

- `npm run dev` - Inicia el servidor de desarrollo con Turbopack
- `npm run build` - Construye la aplicación para producción
- `npm run start` - Inicia el servidor de producción
- `npm run lint` - Ejecuta el linter
- `npm test` - Ejecuta los tests en modo watch
- `npm run test:run` - Ejecuta los tests una vez
- `npm run test:coverage` - Genera reporte de cobertura

## 🏗️ Arquitectura

### Stack Tecnológico

- **Framework:** Next.js 15 (App Router)
- **UI Library:** React 19
- **Styling:** Tailwind CSS 4
- **Componentes:** shadcn/ui + Radix UI
- **Forms:** React Hook Form + Zod
- **State:** Zustand
- **Data Fetching:** TanStack Query
- **Auth:** Supabase Auth

### Estructura de Directorios

```
src/
├── app/              # App Router (rutas y páginas)
├── components/       # Componentes React
│   ├── ui/          # Componentes base (shadcn/ui)
│   ├── activities/  # Componentes de actividades
│   ├── providers/   # Componentes de proveedores
│   └── ...
├── lib/             # Utilidades y configuración
│   ├── config/      # Configuración (Chatwoot, etc.)
│   ├── schemas/     # Esquemas Zod
│   └── utils.ts     # Funciones utilitarias
└── hooks/           # Custom React hooks
```

## 🔧 Solución de Problemas

### Error: "NEXT_PUBLIC_CHATWOOT_URL environment variable is required"

**Causa:** Las variables de Chatwoot no están configuradas.

**Solución:** 
1. Si deseas usar Chatwoot, configura las variables en `.env.local`
2. Si no necesitas Chatwoot, ignora el error - solo afectará la página de conversaciones

### Error: "Can't resolve '@/components/ui/tabs'"

**Causa:** Falta instalar dependencias de Radix UI.

**Solución:**
```bash
npm install @radix-ui/react-tabs
```

## 🧪 Testing

Los tests están configurados con Vitest y React Testing Library:

```bash
# Modo watch
npm test

# Run once
npm run test:run

# Con cobertura
npm run test:coverage
```

## 📚 Más Información

- [Documentación de Next.js](https://nextjs.org/docs)
- [Documentación de Supabase](https://supabase.com/docs)
- [shadcn/ui](https://ui.shadcn.com)
- [Radix UI](https://www.radix-ui.com)

## 🚀 Despliegue

Ver [documentación de despliegue de Next.js](https://nextjs.org/docs/app/building-your-application/deploying) para más detalles.

