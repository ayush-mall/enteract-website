"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { motion } from "motion/react";
import {
  fetchPublicAlumni,
  resolveMediaUrl,
  type AlumniSection,
} from "@/lib/api";

export default function AlumniPage() {
  const [sections, setSections] = useState<AlumniSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAlumni = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSections(await fetchPublicAlumni());
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not load the alumni directory."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadAlumni();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAlumni]);

  return (
    <main className="min-h-screen bg-[#070b10] pt-28 pb-24 text-[#F1E7D8]">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <header className="flex flex-col justify-between gap-5 border-b border-cyan-400/20 pb-9 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.34em] text-cyan-300">
              ENTERACT · Alumni Network
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold tracking-wide text-[#F1E7D8] sm:text-6xl">
              Our Alumni
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#A7A09A] sm:text-base">
              Celebrating the people and batches who have shaped ENTERACT.
            </p>
          </div>
        </header>

        {loading && (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 min-[900px]:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={`alumni-skel-${idx}`}
                className="h-32 animate-pulse rounded-2xl border border-cyan-400/10 bg-[#0b1520]/80"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="mt-10 rounded-2xl border border-white/10 bg-[#0b1520] p-8 text-center">
            <p className="font-semibold text-[#F1E7D8]">
              Alumni directory could not be loaded right now.
            </p>
            <button
              type="button"
              onClick={loadAlumni}
              className="mt-4 rounded-full border border-cyan-300/35 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-cyan-200 transition hover:bg-cyan-300/10"
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && sections.length === 0 && (
          <div className="mt-10 rounded-2xl border border-white/10 bg-white/5 p-12 text-center">
            <p className="text-lg font-semibold">Alumni sections are coming soon.</p>
          </div>
        )}

        {!loading && !error && sections.length > 0 && (
          <div className="mt-10 space-y-14">
            {sections.map((section) => (
              <section key={section.id}>
                <div className="mb-6 flex items-end justify-between gap-4 border-l-2 border-cyan-400 pl-4">
                  <h2 className="font-display text-2xl font-bold sm:text-3xl">
                    {section.name}
                  </h2>
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">
                    {section.alumni.length}{" "}
                    {section.alumni.length === 1 ? "Alumnus" : "Alumni"}
                  </span>
                </div>

                {section.alumni.length > 0 ? (
                  <div className="grid gap-4 sm:grid-cols-2 min-[900px]:grid-cols-3">
                    {section.alumni.map((alumnus, index) => (
                      <motion.article
                        key={alumnus.id}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, delay: index * 0.04 }}
                        className="flex items-center gap-4 rounded-2xl border border-cyan-400/15 bg-[#0b1520] p-4 transition hover:border-cyan-300/35"
                      >
                        <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-cyan-300/20 bg-gradient-to-br from-[#72252B]/70 to-[#0b1520]">
                          {alumnus.image_url ? (
                            <Image
                              src={resolveMediaUrl(alumnus.image_url)}
                              alt={alumnus.name}
                              width={96}
                              height={96}
                              unoptimized
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center font-display text-3xl text-[#C59A60]">
                              {alumnus.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display text-lg font-bold text-white">
                            {alumnus.name}
                          </h3>
                          <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[#A7A09A]">
                            {alumnus.batch || section.name}
                          </p>
                          {alumnus.description && (
                            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#A7A09A]">
                              {alumnus.description}
                            </p>
                          )}
                          {alumnus.linkedin_url && (
                            <a
                              href={alumnus.linkedin_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-3 inline-flex rounded-full border border-cyan-300/25 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-cyan-200 transition hover:border-cyan-300 hover:bg-cyan-300/10"
                            >
                              LinkedIn ↗
                            </a>
                          )}
                        </div>
                      </motion.article>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-[#A7A09A]">
                    Alumni for this section will be added soon.
                  </p>
                )}
              </section>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
