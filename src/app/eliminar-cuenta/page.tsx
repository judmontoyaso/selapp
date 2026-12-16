'use client';

import { SUPPORT_EMAIL, SUPPORT_LINK } from "@/lib/site";
import { useState, type FormEvent } from "react";
import { signIn, signOut, useSession } from "next-auth/react";

export default function DeleteAccount() {
  const { data, status } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deleted, setDeleted] = useState(false);

  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const password = new FormData(event.currentTarget).get("password");
    setBusy(true);
    setError("");
    try {
      const result = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirm: true }),
      });
      if (!result.ok || !(await result.json()).deleted) {
        setError(result.status === 403 ? "Revisa tu contraseña." : "No se pudo confirmar la eliminación. Intenta de nuevo.");
        return;
      }
      setDeleted(true);
      await signOut({ redirect: false });
    } catch {
      setError("No se pudo confirmar la eliminación. Comprueba tu conexión.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="mx-auto max-w-xl space-y-6 px-6 py-16">
    <h1 className="font-serif text-3xl">Eliminar tu cuenta de Selapp</h1>
    {deleted ? <p role="status">Tu cuenta se eliminó.</p> : <>
      <p>Se borrarán de la base de datos tu cuenta, sermones, notas, diario, favoritos y respuestas. Esta acción es permanente. Las copias locales en otros dispositivos y los archivos de imágenes alojados por separado pueden permanecer.</p>
      {status === "loading" ? <p>Comprobando sesión…</p> : !data?.user ?
        <button className="underline" onClick={() => signIn(undefined, { callbackUrl: "/eliminar-cuenta" })}>Iniciar sesión para continuar</button> :
        <form onSubmit={remove} className="space-y-5">
          <p>Cuenta de {data.user.email}</p>
          <label className="block">Contraseña actual
            <input className="mt-2 block w-full rounded-lg border bg-transparent p-3" name="password" type="password" autoComplete="current-password" required />
          </label>
          <label className="block"><input type="checkbox" required /> Entiendo que perderé mis datos.</label>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="rounded-lg bg-red-800 px-5 py-3 text-white">{busy ? "Eliminando…" : "Eliminar mi cuenta definitivamente"}</button>
        </form>}
    </>}
    <p className="text-sm text-muted-foreground">Si no puedes acceder a tu cuenta, solicita ayuda en <a className="underline" href={SUPPORT_LINK}>{SUPPORT_EMAIL}</a>. No envíes tu contraseña ni códigos de acceso.</p>
  </main>;
}
