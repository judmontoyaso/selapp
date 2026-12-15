"use client";

import {SeriesField} from "@/components/SermonExtras";
import { SermonDirectoryFields } from "@/components/ChurchDirectory";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { FiBookOpen, FiFileText, FiTrash2, FiPlus, FiSearch } from "react-icons/fi";
import Pagination from "@/components/Pagination";
import SermonSkeleton from "@/components/SermonSkeleton";
import SearchBar from "@/components/SearchBar";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface Sermon {
  id: string;
  title: string;
  church?: string | null;
  series?: string | null;
  pastor: string;
  date: string;
  _count: {
    messages: number;
  };
}

export default function SermonsClient({
  initialSermons,
  initialTotalPages,
  initialPage,
  initialSearch
}: {
  initialSermons: Sermon[];
  initialTotalPages: number;
  initialPage: number;
  initialSearch: string;
}) {
  const router = useRouter();

  const [sermons, setSermons] = useState<Sermon[]>(initialSermons);
  const [loading, setLoading] = useState(false); // Inicia en false porque usamos data pre-cargada
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [isSearching, setIsSearching] = useState(false);
  const [sermonToDelete, setSermonToDelete] = useState<{ id: string; title: string } | null>(null);
  const [deletingSermon, setDeletingSermon] = useState(false);

  const [creating, setCreating] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [newSermon, setNewSermon] = useState({
    title: "",
    church: "", pastor: "", series:"",
    date: new Date().toISOString().split("T")[0],
  });

  useEffect(() => {
    const handleOpenAdd = () => {
      setShowModal(true);
    };
    window.addEventListener("selapp_open_add_sermon", handleOpenAdd);
    return () => window.removeEventListener("selapp_open_add_sermon", handleOpenAdd);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("add") === "true") {
      setShowModal(true);
      const newUrl = window.location.pathname;
      window.history.replaceState(null, "", newUrl);
    }
  }, []);

  const fetchSermons = async (page: number, query: string) => {
    setLoading(true);
    try {
      // Codificar la query por seguridad en URL
      const encodedQuery = encodeURIComponent(query);
      const res = await fetch(`/api/sermons?page=${page}&limit=12&search=${encodedQuery}`);
      if (!res.ok) {
        throw new Error(`API responded with status: ${res.status}`);
      }

      const responseBody = await res.json();
      console.log("Sermones API Response (Manual Trigger):", responseBody);

      // Manejar el formato de Paginación ({ data: [...], meta: {...} })
      if (responseBody && responseBody.data) {
        setSermons(Array.isArray(responseBody.data) ? responseBody.data : []);
        setTotalPages(responseBody.meta?.totalPages || 1);
      }
      // Manejar el formato antiguo directo (array)
      else if (Array.isArray(responseBody)) {
        setSermons(responseBody);
        setTotalPages(1);
      }
      else {
        console.warn("Formato Inesperado de API:", responseBody);
        setSermons([]);
      }
    } catch (error) {
      console.error("Error fetching sermons:", error);
      setSermons([]);
    } finally {
      setLoading(false);
      setIsSearching(false);
    }
  };

  const handleSearch = (query: string) => {
    setIsSearching(true);
    setSearchQuery(query);
    setCurrentPage(1); // Volver a la pag 1 al buscar

    const url = query ? `?page=1&search=${encodeURIComponent(query)}` : `?page=1`;
    // Usar window.history en vez de router.push para no matar estado asíncrono, pero llamar al API local
    window.history.replaceState(null, '', url);
    fetchSermons(1, query);
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);

    const url = searchQuery ? `?page=${page}&search=${encodeURIComponent(searchQuery)}` : `?page=${page}`;
    window.history.replaceState(null, '', url);
    fetchSermons(page, searchQuery);
  };

  const handleDeleteSermon = (sermonId: string, sermonTitle: string) => {
    setSermonToDelete({ id: sermonId, title: sermonTitle });
  };

  const confirmDeleteSermon = async () => {
    if (!sermonToDelete) return;
    setDeletingSermon(true);
    try {
      const res = await fetch(`/api/sermons/${sermonToDelete.id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        setSermons(sermons.filter(sermon => sermon.id !== sermonToDelete.id));
        toast.success("Sermón eliminado correctamente");
      } else {
        toast.error("Error al eliminar el sermón");
      }
    } catch (error) {
      console.error("Error deleting sermon:", error);
      toast.error("Error al eliminar el sermón");
    } finally {
      setDeletingSermon(false);
      setSermonToDelete(null);
    }
  };

  const handleCreateSermon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    if (!newSermon.title.trim() || !newSermon.pastor.trim()) return void toast.warning("Indica el título y el predicador");
    setCreating(true);
    try {
      const res = await fetch("/api/sermons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({...newSermon, series:newSermon.series.trim()||null, church:newSermon.church || null}),
      });

      if (res.ok) {
        const createdSermon = await res.json();
        setShowModal(false);
        setNewSermon({
          title: "",
          church: "", pastor: "", series:"",
          date: new Date().toISOString().split("T")[0],
        });
        // Redirigir al sermón recién creado en modo editar
        router.push(`/sermons/${createdSermon.id}?mode=chat`);
      } else toast.error("No se pudo crear el sermón");
    } catch {
      toast.error("No se pudo crear el sermón");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-selapp-beige via-selapp-cream to-white pb-24">
      <div className="container mx-auto px-4 py-8 mt-4 sm:mt-0">
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-selapp-brown-dark mb-2 flex items-center gap-3">
          <FiBookOpen className="w-7 h-7 sm:w-8 sm:h-8 text-selapp-accent" />
          Mis Sermones
        </h1>
        <p className="text-selapp-brown-light mb-6 text-sm sm:text-base max-w-md">
          Organiza y gestiona tus notas dominicales y predicaciones.
        </p>

        <div className="mb-10 flex flex-wrap gap-4 items-center">
          <button
            onClick={() => setShowModal(true)}
            className="group relative inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-white font-medium bg-gradient-to-r from-selapp-brown to-selapp-accent shadow-md hover:shadow-xl transition-all hover:-translate-y-0.5"
          >
            {/* Brillo sutil de fondo */}
            <div className="absolute inset-0 w-full h-full bg-white/20 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <FiPlus className="w-5 h-5 relative z-10" />
            <span className="relative z-10 border-l border-white/20 pl-2">Crear Sermón</span>
          </button>
          <Link className="text-sm font-medium text-primary underline underline-offset-4" href="/churches">Iglesias y predicadores</Link>
        </div>

        {/* Buscador Profundo */}
        <SearchBar
          onSearch={handleSearch}
          initialValue={searchQuery}
          placeholder="Buscar por título, iglesia, predicador o serie…"
        />

        {loading || isSearching ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <SermonSkeleton key={i} />
            ))}
          </div>
        ) : sermons.length === 0 ? (
          <div className="text-center py-16 selapp-card flex flex-col items-center max-w-lg mx-auto border-dashed border-2">
            <div className="w-20 h-20 bg-selapp-beige rounded-full flex items-center justify-center mb-6 shadow-sm">
              <FiSearch className="w-10 h-10 text-selapp-accent" />
            </div>
            <h3 className="text-xl font-bold text-selapp-brown mb-2">
              {searchQuery ? "No se encontraron sermones" : "Aún no tienes notas"}
            </h3>
            <p className="text-selapp-brown-light mb-8 text-base">
              {searchQuery
                ? `No hay coincidencias en títulos, iglesias, predicadores o contenido para "${searchQuery}".`
                : "Comienza a guardar tus predicaciones usando nuestro formato estilo chat."}
            </p>
            {!searchQuery && (
              <button
                onClick={() => setShowModal(true)}
                className="bg-selapp-brown hover:bg-selapp-brown-dark text-white px-6 py-2 rounded-full transition-all duration-200"
              >
                Crear mi primer sermón
              </button>
            )}
            {searchQuery && (
              <button
                onClick={() => handleSearch("")}
                className="bg-selapp-beige hover:bg-selapp-beige-dark text-selapp-brown px-6 py-2 rounded-full transition-all duration-200"
              >
                Limpiar Búsqueda
              </button>
            )}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sermons.map((sermon) => (
              <div key={sermon.id} className="block relative group">
                <Link href={`/sermons/${sermon.id}`} className="block">
                  <div className="selapp-card p-6 group h-full hover:shadow-lg transition-all hover:scale-[1.02] border-l-4 border-transparent hover:border-selapp-accent">
                    <div className="flex items-start justify-between mb-4">
                      {/* Icono con fondo circular que da "vida" */}
                      <div className="flex-shrink-0 w-12 h-12 bg-selapp-beige group-hover:bg-selapp-accent/10 rounded-full flex items-center justify-center transition-colors">
                        <FiBookOpen className="w-6 h-6 text-selapp-accent" />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-selapp-brown-light bg-selapp-beige px-3 py-1 rounded-full">
                          {sermon._count.messages} mensajes
                        </span>
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleDeleteSermon(sermon.id, sermon.title);
                          }}
                          className="text-red-500/70 hover:text-red-600 p-2 rounded-lg hover:bg-red-50 transition-colors opacity-0 group-hover:opacity-100"
                          title="Eliminar sermón"
                        >
                          <FiTrash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                    <h3 className="text-xl font-bold text-selapp-brown mb-2 group-hover:text-selapp-brown-dark transition-colors">
                      {sermon.title}
                    </h3>
                    <p className="text-selapp-brown-light text-sm mb-2 break-words">
                      {[sermon.church, sermon.pastor, sermon.series].filter(Boolean).join(" · ")}
                    </p>
                    <p className="text-selapp-brown-light text-xs">
                      {new Date(sermon.date).toLocaleDateString("es", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                </Link>
              </div>
            ))}
          </div>
        )}

        {/* Paginación */}
        {totalPages > 1 && (
          <div className="mt-12">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          </div>
        )}
      </div>

      {/* Modal para Crear Sermón */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-card text-foreground max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-6 sm:p-8 w-full max-w-md shadow-2xl animate-in slide-in-from-bottom-5 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-200">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl sm:text-2xl font-bold text-selapp-brown">
                Nuevo Sermón
              </h2>
              <button
                onClick={() => { setShowModal(false); setNewSermon(prev=>({...prev,church:"",pastor:"",series:""})); }}
                className="sm:hidden text-gray-400 hover:text-gray-600 p-2"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateSermon} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-selapp-brown mb-1 sm:mb-2">
                  Título
                </label>
                <input
                  type="text"
                  required
                  value={newSermon.title}
                  onChange={(e) =>
                    setNewSermon({ ...newSermon, title: e.target.value })
                  }
                  className="w-full bg-background text-foreground px-4 py-3 rounded-xl border border-selapp-brown/20 focus:border-selapp-brown focus:ring-2 focus:ring-selapp-brown/20 outline-none transition-all"
                  placeholder="Título del sermón"
                  autoFocus
                />
              </div>
              <SermonDirectoryFields create value={newSermon}
                onChange={pair => setNewSermon(prev => ({...prev,...pair,series:prev.pastor===pair.pastor&&prev.church===pair.church?prev.series:""}))} />
              <SeriesField value={newSermon} onChange={series=>setNewSermon(prev=>({...prev,series}))}/>
              <div>
                <label className="block text-sm font-medium text-selapp-brown mb-1 sm:mb-2">
                  Fecha
                </label>
                <input
                  type="date"
                  required
                  value={newSermon.date}
                  onChange={(e) =>
                    setNewSermon({ ...newSermon, date: e.target.value })
                  }
                  className="w-full bg-background text-foreground px-4 py-3 rounded-xl border border-selapp-brown/20 focus:border-selapp-brown focus:ring-2 focus:ring-selapp-brown/20 outline-none transition-all"
                />
              </div>
              <div className="flex gap-3 pt-6 pb-2 sm:pb-0">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); setNewSermon(prev=>({...prev,church:"",pastor:"",series:""})); }}
                  className="hidden sm:block flex-1 px-6 py-3 rounded-xl border border-selapp-brown/20 text-selapp-brown hover:bg-selapp-beige transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit" disabled={creating}
                  className="flex-1 px-6 py-3 rounded-xl bg-selapp-brown hover:bg-selapp-brown-dark text-white transition-all shadow-lg hover:shadow-xl font-medium"
                >
                  {creating ? "Guardando…" : "Crear Sermón"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={!!sermonToDelete}
        onOpenChange={(open) => !open && setSermonToDelete(null)}
        title="Eliminar sermón"
        description={`¿Estás seguro de que quieres eliminar el sermón "${sermonToDelete?.title}"? También se eliminarán sus notas, tu reflexión y los temas asociados. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        variant="destructive"
        loading={deletingSermon}
        onConfirm={confirmDeleteSermon}
      />
    </div>
  );
}
