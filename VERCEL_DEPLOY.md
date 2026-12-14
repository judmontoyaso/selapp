# Guía de Despliegue en Vercel - selapp

## Pasos para desplegar en Vercel

### Validación local antes de publicar

Desde la raíz de `selapp`, con las dependencias instaladas y PostgreSQL 17 en el PATH, ejecuta lo siguiente.

```powershell
npm run build
node --test tests/mobile-api.test.cjs
node tests/e2e/android-local.cjs --flutter
```

El último comando requiere el proyecto hermano `selapp_mobile` con Flutter configurado. Sin `--flutter` se prueban solo las rutas web. El script crea una instancia temporal en localhost, aplica el esquema a la base vacía y ejecuta Next.js en otro puerto local. Registra usuarios ficticios, comprueba los datos y detiene ambos procesos. No aplica migraciones a la base desplegada.

### 1. Preparar el Repositorio

Asegúrate de que todos los cambios estén commiteados y pusheados a GitHub:

```powershell
git add --patch
git commit -m "Preparar para deploy en Vercel"
git push origin main
```

### 2. Crear Proyecto en Vercel

1. Ve a [vercel.com](https://vercel.com) e inicia sesión
2. Click en "Add New" → "Project"
3. Importa tu repositorio de GitHub `judmontoyaso/selapp`
4. Configura el proyecto:
   - **Framework Preset**: Next.js (detectado automáticamente)
   - **Root Directory**: `./` (por defecto)
   - **Build Command**: `npm run build` (por defecto)
   - **Output Directory**: `.next` (por defecto)
   - **Install Command**: `npm install` (por defecto)

### 3. Configurar Variables de Entorno

**IMPORTANTE**: Antes de desplegar, debes añadir TODAS estas variables de entorno en Vercel.

Ve a **Project Settings** → **Environment Variables** y añade:

Configura los valores desde los paneles de los proveedores para cada entorno. Conserva las claves fuera de Git y de los registros de compilación.

| Servicio | Variables |
| --- | --- |
| PostgreSQL | `DATABASE_URL` |
| Supabase | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_STORAGE_BUCKET` |
| Notificaciones | `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` |
| Sesión | `NEXTAUTH_URL`, `NEXTAUTH_SECRET` |
| Privacidad | `PRIVACY_CONTACT_EMAIL` |

Rota las credenciales que hayan quedado en versiones anteriores. Cambiar esta guía no revoca valores ya distribuidos.

### 4. Configurar el Entorno

Para cada variable de entorno, selecciona los entornos donde debe estar disponible:
- ✅ **Production** (obligatorio)
- ✅ **Preview** (recomendado para pruebas)
- ⬜ **Development** (opcional)

### 5. Ejecutar Migraciones de Base de Datos

**ANTES del primer deploy**, ejecuta las migraciones desde tu máquina local:

```powershell
# Asegúrate de que DATABASE_URL apunta a tu DB de producción (Supabase)
npx prisma migrate deploy
npx prisma generate
```

Esto creará las tablas necesarias en tu base de datos de Supabase.

### 6. Deploy

Una vez configuradas las variables de entorno:

1. Click en **"Deploy"** en Vercel
2. Espera a que el build complete (2-3 minutos)
3. Vercel te dará una URL: `https://selapp.vercel.app`

### 7. Verificar el Deploy

Visita tu aplicación en la URL proporcionada y verifica:

- ✅ La página principal carga correctamente
- ✅ Las rutas `/sermons`, `/devotionals`, `/notes` funcionan
- ✅ Las imágenes se suben correctamente a Supabase Storage
- ✅ Las notificaciones push funcionan (en HTTPS)

## Troubleshooting

### Error: "Failed to collect page data"
- Asegúrate de que TODAS las variables de entorno están configuradas en Vercel
- Verifica que `DATABASE_URL` sea accesible desde los servidores de Vercel
- Revisa los logs de build en Vercel para más detalles

### Error: "Prisma Client not generated"
- El script `postinstall` en `package.json` ejecuta automáticamente `prisma generate`
- Si falla, verifica que `prisma` está en `devDependencies`

### PWA no se instala
- Asegúrate de que los íconos existen en `public/`:
  - `icon-192x192.png`
  - `icon-512x512.png`
- Vercel provee HTTPS automáticamente (necesario para PWA)

### Notificaciones Push no funcionan
- VAPID keys deben estar configuradas correctamente
- Las notificaciones push solo funcionan sobre HTTPS
- Verifica que el Service Worker esté registrado

### Base de datos no conecta
- Verifica que Supabase permite conexiones desde cualquier IP
- Ve a Supabase Dashboard → Settings → Database → Connection Pooling
- Considera usar Connection Pooling para evitar límites de conexiones

## Comandos Útiles

### Redesplegar después de cambios
```powershell
git add --patch
git commit -m "Descripción de cambios"
git push origin main
```
Vercel detectará el push y redesplegará automáticamente.

### Ver logs en tiempo real
Ve a tu proyecto en Vercel → Deployments → Click en el deploy actual → View Function Logs

### Rollback a versión anterior
Ve a Deployments → Click en un deploy anterior → "Promote to Production"

## Dominios Personalizados

Para usar un dominio propio (ej. `selapp.com`):

1. Ve a Project Settings → Domains
2. Añade tu dominio
3. Configura los DNS según las instrucciones de Vercel
4. Actualiza `NEXTAUTH_URL` al nuevo dominio

## Optimizaciones Recomendadas

### Caching
Vercel cachea automáticamente assets estáticos y páginas generadas.

### Edge Functions
Considera mover algunas API routes a Edge Functions para mejor rendimiento global.

### Analytics
Activa Vercel Analytics en Project Settings → Analytics para métricas de rendimiento.

### Monitoring
Configura alertas en Settings → Alerts para recibir notificaciones si el deploy falla.

## Seguridad

### Rotar Secrets
Si necesitas cambiar algún secret (ej. NEXTAUTH_SECRET):

1. Genera un nuevo valor
2. Actualiza la variable en Vercel
3. Redeploy
4. **Nota**: Todos los usuarios deberán volver a iniciar sesión

### Backup de Base de Datos
Configura backups automáticos en Supabase:
- Ve a Supabase Dashboard → Database → Backups
- Configura backups diarios

## Recursos

- [Documentación de Vercel](https://vercel.com/docs)
- [Documentación de Next.js](https://nextjs.org/docs)
- [Documentación de Prisma](https://www.prisma.io/docs)
- [Documentación de Supabase](https://supabase.com/docs)

---

**¡Tu aplicación selapp está lista para producción!** 🚀
