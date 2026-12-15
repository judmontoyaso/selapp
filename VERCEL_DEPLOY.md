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

## Publicar la Beta 9 en el proyecto existente

La web y la PWA utilizan el mismo despliegue. La APK de pruebas usa `https://selapp.vercel.app/api`. Verifica que ese dominio sea el proyecto correcto antes de publicar. No crees otro proyecto con una URL diferente por accidente.

### 1. Resolver la exposición de credenciales

- Revisa el incidente de GitHub y los registros de uso. Corrige la fuente de la filtración y revisa los cambios seleccionados para Git. No subas .env, volcados, claves, archivos locales de asistentes ni APK.
- Sustituye el secreto de servicio de Supabase en los consumidores autorizados del servidor, incluidos Vercel y n8n si lo usa. Si era un JWT heredado de service_role, retira también el secreto JWT heredado de acuerdo con [Supabase](https://supabase.com/docs/guides/security/rotate-leaked-api-keys). Coordina las claves públicas y las sesiones afectadas. Borrar un archivo del repositorio no revoca una clave.
- La ruta /api/check-env anterior devolvía un fragmento privado VAPID. Trátala como expuesta si se publicó. Cierra la ruta y sustituye el par VAPID donde corresponda, comprobando la renovación de suscripciones. Evita restaurar una versión vulnerable.
- Confirma con el responsable del entorno que las credenciales retiradas dejaron de funcionar. No pegues valores en informes o chats.

### 2. Preparar Vercel y una base aislada de prueba

Usa el proyecto Next.js existente, raíz de selapp y `npm run build`. Revisa en Settings → Environment Variables que Preview y Production empleen datos y secretos separados. El build genera Prisma y compila Next.js. No aplica SQL.

| Uso | Variables que revisar |
| --- | --- |
| Base y sesión | DATABASE_URL, NEXTAUTH_URL, NEXTAUTH_SECRET |
| Contacto público | PRIVACY_CONTACT_EMAIL |
| Archivos | NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_STORAGE_BUCKET, SUPABASE_SERVICE_ROLE_KEY solo en servidor |
| Notificaciones | NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET |
| Correo | EMAIL_HOST, EMAIL_PORT, EMAIL_SECURE, EMAIL_USER, EMAIL_PASSWORD, EMAIL_FROM, EMAIL_FROM_NAME |
| Integraciones habilitadas | YOUVERSION_API_KEY, N8N_WEBHOOK_SECRET si se usa el flujo existente |

Nunca pongas un secreto en una variable NEXT_PUBLIC. Confirma la URL de sesión de cada entorno. Si se usan claves personales de MCP, deja desactivada la clave maestra heredada. Comprueba las cuotas y los permisos de almacenamiento con datos ficticios.

### 3. Validar antes de promover

1. Crea una copia de prueba saneada con el esquema actual. Guarda un respaldo recuperable de producción y verifica que se puede restaurar.
2. Revisa y ejecuta [release-beta9.sql](prisma/release-beta9.sql) en el editor SQL de la copia. Es una transacción aditiva para una instalación existente. Consolida directorio, reflexiones, eventos MCP, series y compromisos. No requiere ejecutar los tres scripts individuales. Los SQL sueltos del proyecto no los aplica automáticamente prisma migrate deploy. No uses db push en producción.
3. Revisa que el resto del esquema previo coincide con prisma/schema.prisma. La migración no crea una base desde cero. Si hay diferencias previas, detén la promoción y corrígelas primero en la copia.
4. Prepara una rama de revisión con los archivos de aplicación, fuentes con su licencia, package-lock, SQL, pruebas y guía. Verifica secretos antes de enviar. El proyecto está en main y un push a la rama de producción puede publicar automáticamente.
5. Prueba la URL Preview con dos cuentas de prueba. Confirma que /api/check-env devuelve 404, que los datos entre cuentas están separados, que MCP respeta permisos y que los enlaces públicos no muestran reflexiones. Crea dos series del mismo predicador, edita un paso, filtra y exporta dos mensajes. Abre el PDF, Markdown y calendario. Verifica tema oscuro, PWA instalada y reanudación tras perder la conexión.

### 4. Producción y recuperación

En ventana controlada, verifica nuevamente el destino, realiza el respaldo y ejecuta el mismo SQL validado en la base de producción. Promueve la versión aprobada con las variables de producción según la [guía de Vercel](https://vercel.com/docs/deployments/promote-preview-to-production). Verifica la URL estable, el inicio de sesión, las notificaciones, los archivos y los flujos anteriores con una cuenta de prueba. Cierra y vuelve a abrir la PWA. Publica Android después del servidor.

Si falla el SQL, no publiques. Si falla la app, vuelve al último despliegue seguro compatible con las claves nuevas. Mantén las columnas aditivas y los datos creados. No restaures credenciales comprometidas. Si la versión anterior expone secretos, bloquea la ruta y usa una compilación corregida.

Para repetir las pruebas de interfaz local con Chrome instalado, usa `node tests/e2e/android-local.cjs --ui --flutter`. El script abre Chrome sin interfaz y utiliza solo cuentas de prueba locales.

### 5. Verificación final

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
- Confirma que las reglas de acceso permiten solo las conexiones previstas desde el servicio
- Ve a Supabase Dashboard → Settings → Database → Connection Pooling
- Considera usar Connection Pooling para evitar límites de conexiones

## Comandos Útiles

### Revisión local del cambio
```powershell
git status --short
git diff --check
git diff --cached --name-only
```
Comprueba los archivos nuevos, incluidos los SQL, fuentes y componentes. Revisa también el contenido preparado para Git sin compartir credenciales.

### Ver logs en tiempo real
Ve a tu proyecto en Vercel → Deployments → Click en el deploy actual → View Function Logs

### Rollback a versión anterior
Usa únicamente una versión segura y sigue la sección de recuperación.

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

### Rotación ante una exposición

No incluyas valores en este documento, en incidencias ni en ejemplos versionados. Conserva los secretos en el gestor del entorno. Antes de publicar, revisa los cambios preparados para Git y activa la protección contra secretos en GitHub donde esté disponible.

1. Revisa los registros de Supabase, Vercel y la base de datos. Conserva fechas y eventos sin copiar credenciales ni datos de usuarios.
2. En Supabase, sustituye las claves heredadas por una clave secreta de servidor y otra publicable para los clientes. Actualiza las integraciones activas, incluido n8n si corresponde. La aplicación usa los nombres de variable existentes. Desactiva las claves heredadas en API Keys y verifica su estado. Crear otra clave por sí solo no desactiva la anterior.
3. Restablece la contraseña de PostgreSQL y actualiza las conexiones de aplicaciones, trabajos y entornos afectados.
4. Sustituye NEXTAUTH_SECRET y el par de claves VAPID si quedaron expuestos. Avisa de que las sesiones y los enlaces firmados pueden caducar y de que las notificaciones web pueden requerir una suscripción nueva.
5. Despliega los cambios de configuración y verifica inicio de sesión, cargas, lecturas, sincronización y avisos con datos de prueba. Revisa los despliegues anteriores antes de hacer una reversión.
6. Verifica la revocación antes de cerrar el incidente. La eliminación de un archivo no invalida credenciales presentes en el historial.

[Claves de Supabase](https://supabase.com/docs/guides/getting-started/api-keys) · [Historial de GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)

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
