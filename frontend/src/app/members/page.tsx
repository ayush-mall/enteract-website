"use client";

import { useEffect, useState, useCallback } from "react";
import { motion } from "motion/react";
import MemberCard from "@/components/MemberCard";
import { fetchPublicMembers, type Member } from "@/lib/api";

const YEAR_GROUPS: Array<{
  year: 2 | 3 | 4;
  title: string;
  subtitle: string;
}> = [
  {
    year: 4,
    title: "4th Year",
    subtitle: "Senior ensemble, mentors, and club leadership",
  },
  {
    year: 3,
    title: "3rd Year",
    subtitle: "Core directors, lead actors, and production leads",
  },
  {
    year: 2,
    title: "2nd Year",
    subtitle: "Rising performers, writers, and stage technicians",
  },
];

export default function MembersPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [search, setSearch] = useState("");

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPublicMembers(selectedYear, search);
      setMembers(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Members directory is temporarily unavailable."
      );
    } finally {
      setLoading(false);
    }
  }, [selectedYear, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMembers();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadMembers]);

  const visibleGroups = selectedYear
    ? YEAR_GROUPS.filter((g) => g.year === selectedYear)
    : YEAR_GROUPS;

  return (
    <main className="min-h-screen bg-[#070b10] pt-28 pb-24 text-[#F1E7D8]">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-cyan-400/20 pb-10 md:flex-row md:items-end">
          <div>
            <h1 className="mt-3 font-display text-4xl font-bold tracking-wide text-[#F1E7D8] sm:text-6xl">
              ENTERACT Members
            </h1>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-2">
            {[
              { label: "All Years", value: null },
              { label: "2nd Year", value: 2 },
              { label: "3rd Year", value: 3 },
              { label: "4th Year", value: 4 },
            ].map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => setSelectedYear(tab.value)}
                className={`rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] transition ${
                  selectedYear === tab.value
                    ? "border border-cyan-300 bg-cyan-500/20 text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.2)]"
                    : "border border-white/15 bg-white/5 text-[#A7A09A] hover:border-cyan-400/40 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or domain..."
            className="w-full rounded-full border border-cyan-400/25 bg-[#0c1622] px-4 py-2 text-sm text-white placeholder:text-slate-400 focus:border-cyan-300 focus:outline-none sm:w-72"
          />
        </div>

        {/* Silent Skeleton Cards While Data Hydrates */}
        {loading && (
          <div className="mt-12 grid justify-items-center gap-6 sm:grid-cols-2 md:grid-cols-3 min-[900px]:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={`member-skel-${idx}`}
                className="h-[322px] w-full max-w-[248px] animate-pulse rounded-xl border border-cyan-400/15 bg-[#091521]/80"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="mt-12 rounded-2xl border border-white/10 bg-[#0b1520] p-8 text-center">
            <p className="text-base font-semibold text-[#F1E7D8]">
              Ensemble directory could not be loaded right now.
            </p>
            <button
              type="button"
              onClick={loadMembers}
              className="mt-4 rounded-full border border-cyan-300/40 bg-cyan-950/40 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-cyan-200 transition hover:bg-cyan-900/50"
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && members.length === 0 && (
          <div className="mt-12 rounded-2xl border border-white/10 bg-white/5 p-12 text-center">
            <p className="text-lg font-semibold text-[#F1E7D8]">
              No active members match your filter yet.
            </p>
            <p className="mt-2 text-sm text-[#A7A09A]">
              Log into the Admin Dashboard to add members to 2nd, 3rd, or 4th Year.
            </p>
          </div>
        )}

        {/* Grouped Year Sections */}
        {!loading && !error && members.length > 0 && (
          <div className="mt-12 space-y-16">
            {visibleGroups.map((group) => {
              const groupMembers = members.filter((m) => m.year === group.year);
              if (groupMembers.length === 0) return null;

              return (
                <section key={group.year} className="space-y-6">
                  <div className="flex flex-col justify-between gap-2 border-l-2 border-cyan-400 pl-4 sm:flex-row sm:items-end">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[#F1E7D8] sm:text-3xl">
                        {group.title}
                      </h2>
                      <p className="text-xs tracking-wide text-[#A7A09A]">
                        {group.subtitle}
                      </p>
                    </div>
                    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
                      {groupMembers.length}{" "}
                      {groupMembers.length === 1 ? "Member" : "Members"}
                    </span>
                  </div>

                  <div className="grid justify-items-center gap-6 sm:grid-cols-2 md:grid-cols-3 min-[900px]:grid-cols-4">
                    {groupMembers.map((member, idx) => (
                      <motion.div
                        key={member.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: idx * 0.05 }}
                        className="flex w-full justify-center"
                      >
                        <MemberCard
                          member={member}
                          unitNumber={member.sort_order || idx + 1}
                        />
                      </motion.div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
