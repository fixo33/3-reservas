# Guía de Usuario: Gestión de Actividades

## Descripción General

El módulo de Gestión de Actividades permite a los administradores crear, editar, organizar y monitorear las actividades disponibles para reserva. Esta guía te ayudará a aprovechar al máximo todas las funcionalidades disponibles.

## Tabla de Contenidos

1. [Acceso y Navegación](#acceso-y-navegación)
2. [Lista de Actividades](#lista-de-actividades)
3. [Crear Nueva Actividad](#crear-nueva-actividad)
4. [Editar Actividades](#editar-actividades)
5. [Gestión de Estados](#gestión-de-estados)
6. [Subida de Imágenes](#subida-de-imágenes)
7. [Analíticas y Métricas](#analíticas-y-métricas)
8. [Atajos de Teclado](#atajos-de-teclado)
9. [Configuración Externa](#configuración-externa)

## Acceso y Navegación

### Requisitos de Acceso
- **Rol requerido**: Administrador
- **Permisos**: Acceso completo para crear, editar y eliminar actividades
- Los usuarios con rol "Agente" solo pueden ver las actividades

### Navegación
1. Inicia sesión en el panel de administración
2. En el menú lateral, selecciona **"Actividades"**
3. También puedes acceder desde **Dashboard** → **Gestión** → **Actividades**

## Lista de Actividades

### Vista General
La lista de actividades muestra todas las actividades registradas con información resumida:

- **Título** y descripción de la actividad
- **Proveedor** responsable
- **Precio base** por persona
- **Capacidad** máxima
- **Estado** actual (Activo, Inactivo, Borrador)
- **Fecha de creación**

### Funciones de Filtrado y Búsqueda

#### Búsqueda
- Utiliza la barra de búsqueda para encontrar actividades por título, descripción o proveedor
- La búsqueda es instantánea y sensible a cambios

#### Filtros Disponibles
- **Por Proveedor**: Filtra actividades de un proveedor específico
- **Por Estado**: Muestra solo actividades activas, inactivas o en borrador
- **Ordenamiento**: Ordena por título, proveedor, precio, capacidad, estado o fecha

#### Paginación
- Navega entre páginas cuando hay muchas actividades
- Cambia el número de elementos por página (10, 25, 50)

### Acciones Rápidas
Para cada actividad, puedes:
- **Ver detalles**: Accede a la vista completa con analíticas
- **Editar**: Modifica la información de la actividad
- **Duplicar**: Crea una copia para usar como plantilla
- **Activar/Desactivar**: Cambia el estado rápidamente
- **Eliminar**: Borra la actividad (solo si no tiene reservas)

## Crear Nueva Actividad

### Proceso Paso a Paso

1. **Iniciar Creación**
   - Haz clic en **"Nueva Actividad"** en la esquina superior derecha
   - Serás dirigido al formulario de creación

2. **Información Básica**
   - **Título**: Nombre descriptivo de la actividad
   - **Descripción**: Detalles sobre qué incluye la actividad
   - **Proveedor**: Selecciona el proveedor responsable

3. **Configuración de Precios**
   - **Precio Base**: Precio en pesos colombianos por persona
   - **Moneda**: Por defecto COP (Peso Colombiano)
   - **Capacidad**: Número máximo de participantes

4. **Imágenes** (Opcional)
   - Sube hasta 5 imágenes
   - Formatos permitidos: JPG, PNG, WebP
   - Tamaño máximo: 10MB por imagen

5. **Estado Inicial**
   - **Borrador**: Para actividades en desarrollo
   - **Activo**: Disponible para reservas inmediatamente
   - **Inactivo**: No disponible para nuevas reservas

### Validaciones Automáticas
- El título es obligatorio
- El precio debe ser mayor a 0
- La capacidad debe ser al menos 1 persona
- El proveedor debe existir en el sistema

### Funciones Avanzadas

#### Autoguardado
- El sistema guarda automáticamente cada 3 segundos
- Solo aplica al modo de edición
- Los cambios se guardan como borrador

#### Vista Previa
- Revisa cómo se verá la actividad antes de publicar
- Accesible con el botón "Vista Previa" o **Ctrl/Cmd + P**

#### Atajos de Teclado
- **Ctrl/Cmd + S**: Guardar actividad
- **Ctrl/Cmd + P**: Ver vista previa
- **Ctrl/Cmd + D**: Guardar como borrador

## Editar Actividades

### Acceso a Edición
1. Desde la lista de actividades, haz clic en **"Editar"**
2. Desde la vista de detalles, usa el botón **"Editar Actividad"**

### Funciones de Edición
- Todos los campos son editables excepto el ID
- Los cambios se guardan automáticamente como borrador
- Indica la última vez que se guardó automáticamente

### Consideraciones Importantes
- Si la actividad tiene reservas, ten cuidado al cambiar precio o capacidad
- Los cambios en estado afectan inmediatamente la disponibilidad
- Las modificaciones importantes se registran en el log de auditoría

## Gestión de Estados

### Estados Disponibles

#### Borrador
- **Uso**: Actividades en desarrollo o prueba
- **Visibilidad**: Solo visible para administradores
- **Reservas**: No se pueden hacer reservas

#### Activo
- **Uso**: Actividades disponibles para el público
- **Visibilidad**: Visible para todos los usuarios
- **Reservas**: Se pueden hacer reservas normalmente

#### Inactivo
- **Uso**: Actividades temporalmente no disponibles
- **Visibilidad**: Visible pero marcada como no disponible
- **Reservas**: No se pueden hacer nuevas reservas

### Cambio de Estado
- **Botón de alternancia**: En la lista o vista de detalle
- **Confirmación**: No se requiere confirmación para cambios de estado
- **Efecto inmediato**: Los cambios se aplican instantáneamente

## Subida de Imágenes

### Métodos de Subida
1. **Arrastrar y soltar**: Arrastra archivos directamente al área de subida
2. **Selección de archivos**: Haz clic en el área para abrir el explorador

### Especificaciones Técnicas
- **Formatos soportados**: JPEG, PNG, WebP
- **Tamaño máximo**: 10MB por imagen
- **Cantidad máxima**: 5 imágenes por actividad
- **Resolución recomendada**: 1920x1080 píxeles

### Gestión de Imágenes
- **Previsualización**: Ve las imágenes antes de subirlas
- **Eliminar**: Remueve imágenes no deseadas
- **Reordenar**: Cambia el orden de las imágenes (funcionalidad futura)

### Buenas Prácticas
- Usa imágenes de alta calidad que muestren la actividad
- Incluye fotos del entorno y equipamiento
- Evita imágenes con texto superpuesto
- Mantén un estilo visual consistente

## Analíticas y Métricas

### Información Disponible
Cada actividad incluye un dashboard de analíticas con:

#### Métricas Principales
- **Total de Reservas**: Número acumulado de reservas
- **Ingresos Totales**: Dinero generado por la actividad
- **Calificación Promedio**: Basada en reseñas de clientes
- **Porcentaje de Ocupación**: Utilización de la capacidad

#### Análisis Temporal
- **Horarios Populares**: Los horarios más solicitados
- **Actividad Reciente**: Reservas de los últimos días
- **Tendencias Mensuales**: Crecimiento o decrecimiento

#### Insights Automáticos
El sistema proporciona recomendaciones basadas en datos:
- Sugerencias para optimizar capacidad
- Alertas sobre alta demanda
- Recomendaciones de precios

### Interpretación de Datos
- **Verde**: Métricas positivas, buen rendimiento
- **Amarillo**: Atención requerida, revisar configuración
- **Rojo**: Problemas detectados, acción necesaria

## Atajos de Teclado

### Globales (en cualquier vista)
- **Ctrl/Cmd + N**: Nueva actividad
- **Ctrl/Cmd + F**: Enfocar barra de búsqueda
- **Escape**: Cancelar acción actual

### En Formularios
- **Ctrl/Cmd + S**: Guardar
- **Ctrl/Cmd + P**: Vista previa
- **Ctrl/Cmd + D**: Guardar como borrador
- **Tab**: Navegar entre campos
- **Enter**: Enviar formulario

### En Listas
- **Ctrl/Cmd + A**: Seleccionar todos (funcionalidad futura)
- **Delete**: Eliminar seleccionados (con confirmación)

## Configuración Externa

### Acceso a Sistemas Externos
Como administrador, tienes acceso a sistemas externos desde **Configuración**:

#### Evolution API
- **Propósito**: Configuración de WhatsApp y mensajería
- **Acceso**: Se abre en nueva pestaña
- **Documentación**: Incluye guías de configuración

#### Sistema de Monitoreo
- **Propósito**: Métricas del sistema y logs
- **Acceso**: Panel de monitoreo completo
- **Alertas**: Notificaciones de problemas

### Seguridad
- Todos los enlaces externos se abren con medidas de seguridad
- Solo administradores tienen acceso a configuración
- Las sesiones expiran automáticamente por seguridad

## Resolución de Problemas

### Problemas Comunes

#### No puedo crear actividades
- **Verificar**: Que tengas rol de administrador
- **Solución**: Contacta al administrador del sistema para permisos

#### Las imágenes no se suben
- **Verificar**: Formato y tamaño de archivo
- **Solución**: Usa JPG/PNG bajo 10MB

#### No veo las analíticas
- **Verificar**: Que la actividad tenga al menos algunas reservas
- **Nota**: Las analíticas son simuladas en versión de desarrollo

#### Error al eliminar actividad
- **Causa**: La actividad tiene reservas asociadas
- **Solución**: Desactiva la actividad en lugar de eliminarla

### Contacto y Soporte
Para problemas técnicos o dudas adicionales:
- **Soporte técnico**: Via sistema de tickets interno
- **Documentación**: Consulta esta guía o la documentación técnica
- **Capacitación**: Solicita sesiones de entrenamiento adicional

---

**Última actualización**: Enero 2025
**Versión del sistema**: 1.14
**Audiencia**: Administradores del sistema de reservas