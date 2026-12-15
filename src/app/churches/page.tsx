import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ChurchDirectory } from "@/components/ChurchDirectory";

export default async function ChurchesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) redirect("/auth/signin");
  return (
    <main className="max-w-2xl mx-auto px-4 pt-10 pb-28 text-foreground">
      <Link href="/sermons" className="text-sm text-primary">
        ← Sermones
      </Link>
      <h1 className="mt-5 font-serif text-3xl font-semibold">
        Iglesias y predicadores
      </h1>
      <p className="my-4 text-sm text-muted-foreground">
        Tu directorio es personal. Elige una iglesia predeterminada y un
        predicador habitual por iglesia para los nuevos sermones.
      </p>
      <ChurchDirectory />
    </main>
  );
}
