"use client";

import { SUPPORT_EMAIL, SUPPORT_LINK } from "@/lib/site";
import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import Image from "next/image";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import AuthButtons from "@/components/AuthButtons";
import SermonCounter from "@/components/SermonCounter";
import VerseOfTheDay from "@/components/VerseOfTheDay";
import Logo, { LogoMark, slogan } from "@/components/Logo";
import WordCloud from "@/components/WordCloud";
import {
  FiMessageSquare,
  FiSun,
  FiBookmark,
  FiBarChart2,
  FiBookOpen,
  FiCheck,
  FiChevronRight,
  FiCloud,
} from "react-icons/fi";

const FEATURES = [
  {
    icon: <FiMessageSquare className="w-6 h-6" />,
    title: "Notas de sermones",
    text: "Toma notas en vivo, adjunta imágenes y comparte tus mensajes con un enlace.",
  },
  {
    icon: <FiSun className="w-6 h-6" />,
    title: "Reflexiones personales",
    text: "Relee tus prédicas, escribe lo que aprendiste y agrúpalas por temas.",
  },
  {
    icon: <FiBookmark className="w-6 h-6" />,
    title: "Versículos",
    text: "Busca cualquier referencia en NVI, NBLA, LBLA o RVA y guarda tus favoritos.",
  },
  {
    icon: <FiBarChart2 className="w-6 h-6" />,
    title: "Estadísticas",
    text: "Descubre los versículos, libros y temas más presentes en tus sermones con nubes de palabras.",
  },
];

const BENEFITS = [
  { title: "100% en la nube", text: "Tus notas te siguen a cualquier dispositivo" },
  { title: "Reflexiones personales", text: "Tus compromisos quedan fuera de los enlaces compartidos" },
  { title: "Acceso desde tu móvil", text: "Instala la web o usa la aplicación de Android" },
  { title: "Diseño cálido y limpio", text: "Pensada para concentrarte en lo importante" },
];

export default function Home() {
  const { data: session, status } = useSession();
  const [words, setWords] = useState<any[]>([]);
  const [wordsLoading, setWordsLoading] = useState(true);

  useEffect(() => {
    if (session) {
      fetch("/api/sermons/insights")
        .then((res) => {
          if (res.ok) return res.json();
          throw new Error();
        })
        .then((data) => {
          setWords(data.words || []);
        })
        .catch(() => {
          // silent
        })
        .finally(() => {
          setWordsLoading(false);
        });
    }
  }, [session]);

  // Loading state
  if (status === "loading") {
    return (
      <main className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <LogoMark className="w-12 h-12 animate-pulse" />
          <p className="text-selapp-brown-light text-sm">Cargando…</p>
        </div>
      </main>
    );
  }

  // ─── Landing para usuarios no autenticados ───────────────────────────────
  if (!session) {
    return (
      <main className="min-h-screen bg-background">
        <header className="hidden sm:flex mx-auto max-w-6xl px-6 py-6 items-center justify-between">
          <Logo size={42} />
          <div className="flex items-center gap-4"><ThemeToggle/><AuthButtons /></div>
        </header>
        <section className="mx-auto grid max-w-6xl items-center content-center min-h-[100svh] sm:min-h-0 gap-7 px-6 py-6 text-center sm:pt-14 sm:pb-24 lg:grid-cols-2 lg:gap-14 lg:text-left">
          <div className="relative sm:hidden">
            <Logo size={44}/>
            <div className="absolute right-0 top-1/2 -translate-y-1/2"><ThemeToggle/></div>
          </div>
          <Image src="/vuelo/horizonte.svg" width={720} height={300} alt="" priority className="w-full max-w-xl mx-auto rounded-3xl lg:order-last"/>
          <div>
            <h1 className="font-serif text-[30px] font-semibold leading-[1.18] text-foreground text-balance mx-auto max-w-[310px] sm:max-w-none sm:text-[52px]">{slogan}</h1>
            <p className="mt-3 text-base sm:text-lg text-muted-foreground max-w-lg mx-auto lg:mx-0">Organiza tus notas de predicación, escribe reflexiones y guarda los versículos que marcan tu caminar.</p>
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 justify-center lg:justify-start mt-7">
              <Link href="/auth/signup" className="px-7 py-3.5 rounded-2xl font-semibold bg-selapp-gold text-[#171818] hover:brightness-105">Crear mi cuenta</Link>
              <Link href="/auth/signin" className="px-7 py-3.5 rounded-2xl border border-border font-semibold text-primary hover:bg-muted">Ya tengo cuenta</Link>
            </div>
            <Link href="/privacidad" className="inline-block mt-4 text-sm font-medium text-primary">Privacidad y datos</Link>
          </div>
        </section>

        {/* Features */}
        <section className="container mx-auto max-w-6xl px-4 pb-20">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="selapp-card p-6">
                <div className="w-12 h-12 rounded-xl bg-selapp-beige flex items-center justify-center text-selapp-brown mb-4">
                  {f.icon}
                </div>
                <h3 className="font-serif text-lg font-semibold text-selapp-brown-dark mb-2">
                  {f.title}
                </h3>
                <p className="text-sm text-selapp-brown-light leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Beneficios */}
        <section className="container mx-auto max-w-4xl px-4 pb-20">
          <div className="bg-card rounded-3xl shadow-sm border border-selapp-brown/10 p-8 sm:p-12">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-center text-selapp-brown-dark mb-10">
              ¿Por qué Selapp?
            </h2>
            <div className="grid sm:grid-cols-2 gap-x-10 gap-y-6">
              {BENEFITS.map((b) => (
                <div key={b.title} className="flex gap-4 items-start">
                  <span className="w-7 h-7 rounded-full bg-selapp-accent/15 text-selapp-brown flex items-center justify-center shrink-0 mt-0.5">
                    <FiCheck className="w-4 h-4" />
                  </span>
                  <div>
                    <h4 className="font-semibold text-selapp-brown mb-0.5">{b.title}</h4>
                    <p className="text-sm text-selapp-brown-light">{b.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA final */}
        <section className="container mx-auto max-w-4xl px-4 pb-20">
          <div className="bg-gradient-to-br from-[#30312f] to-[#171818] rounded-3xl px-8 py-12 sm:px-14 sm:py-16 text-center shadow-lg">
            <h2 className="font-serif text-2xl sm:text-4xl font-semibold text-white mb-3">
              Comienza tu jornada hoy
            </h2>
            <p className="text-white/70 mb-8 max-w-xl mx-auto">
              Toma la primera nota, guarda el primer versículo y deja que la
              disciplina haga el resto.
            </p>
            <Link
              href="/auth/signup"
              className="inline-block px-10 py-3.5 bg-selapp-cream text-selapp-brown-dark rounded-full font-semibold hover:bg-white transition-colors shadow-md"
            >
              Crear cuenta gratis
            </Link>
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-selapp-brown/10">
          <div className="container mx-auto max-w-6xl px-4 py-8 flex flex-col sm:flex-row items-center justify-between gap-3">
            <Logo size={26} />
            <a className="text-sm font-medium text-primary hover:underline" href={SUPPORT_LINK}>{SUPPORT_EMAIL}</a>
            <p className="text-xs text-selapp-brown-light">
              {slogan}
            </p>
          </div>
        </footer>
      </main>
    );
  }

  // ─── Dashboard para usuarios autenticados ────────────────────────────────
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";
  const today = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
  const firstName =
    session.user?.name?.split(" ")[0] || session.user?.email?.split("@")[0] || "Usuario";

  return (
    <main className="min-h-screen bg-background pb-16">
      {/* Header - solo móvil */}
      <header className="sm:hidden container mx-auto max-w-6xl px-4 py-5 flex items-center justify-between">
        <Logo size={34} />
      </header>

      <div className="container mx-auto px-4 py-6 max-w-6xl">
        {/* Saludo */}
        <div className="mb-10">
          <p className="text-sm text-selapp-brown-light capitalize mb-1">{today}</p>
          <h1 className="font-serif text-3xl md:text-4xl font-semibold text-foreground">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1 text-muted-foreground text-sm">{slogan}</p>
        </div>

        <div className="mx-auto max-w-3xl space-y-6">
          <Link href="/reflections" className="flex items-center gap-4 rounded-2xl bg-card p-5 border border-border shadow-sm hover:border-primary">
            <FiBookOpen size={26} className="text-primary shrink-0"/>
            <div className="flex-1"><h2 className="text-xl font-serif font-semibold">Vuelve a tus prédicas</h2>
            <p className="text-sm text-muted-foreground">Relee un sermón, anota lo que aprendiste y organízalo por temas.</p></div>
            <FiChevronRight className="shrink-0"/>
          </Link>
            <VerseOfTheDay />
            <SermonCounter />

            {/* Nube de palabras de Prédicas */}
            <div className="bg-card rounded-2xl shadow-sm border border-selapp-brown/10 p-5 sm:p-6">
              <h2 className="text-sm font-semibold text-selapp-brown mb-4 flex items-center gap-2 uppercase tracking-wide">
                <FiCloud className="w-4 h-4 text-selapp-accent" /> Nube de palabras de tus sermones
              </h2>
              {wordsLoading ? (
                <div className="h-48 bg-selapp-beige/20 rounded-xl animate-pulse flex items-center justify-center text-xs text-selapp-brown-light">
                  Cargando palabras clave...
                </div>
              ) : (
                <WordCloud words={words} />
              )}
            </div>
          </div>

      </div>
    </main>
  );
}
