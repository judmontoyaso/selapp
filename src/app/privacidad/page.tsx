import { SUPPORT_EMAIL } from "@/lib/site";
import Link from "next/link";

export default function Privacy() {
  const contact = SUPPORT_EMAIL;
  return <main className="mx-auto max-w-2xl space-y-5 px-6 py-16 leading-relaxed">
    <h1 className="font-serif text-3xl">Política de privacidad de Selapp</h1>
    <p>16 de diciembre de 2026</p>
    <h2 className="text-xl font-semibold">Datos y finalidad</h2>
    <p>Selapp usa tu nombre, correo y una huella de tu contraseña para gestionar el acceso. Almacenamos las notas, fechas, iglesias, predicadores, preferencias, reflexiones personales, temas, lecturas, favoritos, entradas de diario y respuestas que registras para mostrarlos y sincronizarlos. Estos contenidos pueden revelar creencias religiosas. Evita incluir datos privados de terceros.</p>
    <p>Si usas MCP conservamos los últimos 500 eventos autenticados por cuenta. Registramos la hora, el identificador interno de la clave, el tipo de acción y el resultado. El historial excluye el valor de la clave, las consultas y las respuestas. Al eliminar una clave se conserva la actividad anterior. Al eliminar la cuenta se borra el historial.</p>
    <p>Si activas notificaciones web guardamos la suscripción del navegador para enviarte recordatorios. Puedes revocar el permiso en el navegador. Los enlaces que compartas y las imágenes con URL pública pueden ser consultados por quienes tengan el enlace.</p>
    <h2 className="text-xl font-semibold">Lecturas e imágenes</h2>
    <p>Al abrir una nota o favorito con una cita, Selapp puede consultar automáticamente el pasaje en YouVersion. Para esta consulta enviamos el código de la cita y su versión. El resto de tu nota se queda fuera de la solicitud. La lectura en NTV abre Bible.com, donde se aplica la <a className="underline" href="https://www.bible.com/es/privacy" rel="noreferrer">política de YouVersion</a>. Durante la beta no se admiten fotos nuevas. Los enlaces públicos anteriores siguen accesibles a quienes los conozcan.</p>
    <p>Al conectar un cliente MCP, autorizas su acceso según los permisos de la clave. Los clientes pueden recibir tus notas, incluidas las citas que escribiste, y referencias favoritas según los permisos. Revocar la clave no elimina copias que ese cliente ya haya guardado.</p>
    <h2 className="text-xl font-semibold">Procesamiento y conservación</h2>
    <p>Los enlaces compartidos muestran el título, el predicador, la fecha y tus notas. Excluyen el nombre de tu perfil, las fotos adjuntas, las reflexiones personales y sus temas. MCP tampoco recibe archivos adjuntos. Si escribes datos personales o enlaces dentro del texto, se compartirán como parte de tu nota. Al eliminar un sermón se elimina también su reflexión.</p>
    <p>La app se comunica por HTTPS con Selapp. Los proveedores de alojamiento y almacenamiento, incluidos Vercel y Supabase, procesan datos para prestar el servicio. Android guarda la sesión en almacenamiento seguro y conserva notas y cambios pendientes en una base local. Cerrar sesión conserva estas copias.</p>
    <p>Los datos de la cuenta permanecen en la base de datos mientras mantengas la cuenta. Puedes <Link className="underline" href="/eliminar-cuenta">eliminar tu cuenta y sus registros</Link>. Elimina las copias de otros teléfonos desde los ajustes de almacenamiento de Android. Los archivos de imágenes de la web almacenados por separado pueden permanecer tras borrar los registros.</p>
    <p>Las copias de recuperación se guardan con acceso restringido y pueden conservar información anterior a la eliminación de la cuenta. No incluyas contraseñas ni notas privadas en solicitudes de soporte.</p>
    {contact && <p>Para consultar, corregir o eliminar tus datos, escríbenos a <a className="underline" href={"mailto:" + contact}>{contact}</a></p>}
  </main>;
}
