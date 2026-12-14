import Link from "next/link";

export default function Privacy() {
  const contact = process.env.PRIVACY_CONTACT_EMAIL;
  return <main className="mx-auto max-w-2xl space-y-5 px-6 py-16 leading-relaxed">
    <h1 className="font-serif text-3xl">Política de privacidad de Selapp</h1>
    <p>13 de diciembre de 2026</p>
    <h2 className="text-xl font-semibold">Datos y finalidad</h2>
    <p>Selapp usa tu nombre, correo y una huella de tu contraseña para gestionar el acceso. Almacenamos las notas, fechas, predicadores, lecturas, favoritos, entradas de diario y respuestas que registras para mostrarlos y sincronizarlos. Estos contenidos pueden revelar creencias religiosas. Evita incluir datos privados de terceros.</p>
    <p>Si activas notificaciones web guardamos la suscripción del navegador para enviarte recordatorios. Puedes revocar el permiso en el navegador. Los enlaces que compartas y las imágenes con URL pública pueden ser consultados por quienes tengan el enlace.</p>
    <h2 className="text-xl font-semibold">Procesamiento y conservación</h2>
    <p>La app se comunica por HTTPS con Selapp. Los proveedores de alojamiento y almacenamiento, incluidos Vercel y Supabase, procesan datos para prestar el servicio. Android guarda la sesión en almacenamiento seguro y conserva notas y cambios pendientes en una base local. Cerrar sesión conserva estas copias.</p>
    <p>Los datos de la cuenta permanecen en la base de datos mientras mantengas la cuenta. Puedes <Link className="underline" href="/eliminar-cuenta">eliminar tu cuenta y sus registros</Link>. Elimina las copias de otros teléfonos desde los ajustes de almacenamiento de Android. Los archivos de imágenes de la web almacenados por separado pueden permanecer tras borrar los registros.</p>
    {contact && <p>Contacto de privacidad de Selapp: <a className="underline" href={"mailto:" + contact}>{contact}</a></p>}
  </main>;
}
