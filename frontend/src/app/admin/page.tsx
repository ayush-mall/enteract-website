"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import MemberCard from "@/components/MemberCard";
import AdminEventsPanel from "@/components/AdminEventsPanel";
import AdminAlumniPanel from "@/components/AdminAlumniPanel";
import AdminGalleryPanel from "@/components/AdminGalleryPanel";
import AdminHallOfFamePanel from "@/components/AdminHallOfFamePanel";
import {
  adminLogin,
  adminLogout,
  commitMembersCsv,
  createAdminMember,
  deleteAdminMember,
  fetchAdminMembers,
  fetchAdminSession,
  fetchAuditLogs,
  previewMembersCsv,
  updateAdminMember,
  type AdminSession,
  type AuditLogEntry,
  type CsvPreviewResponse,
  type Member,
  type MemberStats,
} from "@/lib/api";

type AdminTab =
  | "members"
  | "events"
  | "gallery"
  | "alumni"
  | "hall-of-fame"
  | "csv"
  | "audit";

export default function AdminPage() {
  const [session, setSession] = useState<AdminSession | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  // Login form state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>("members");
  const [members, setMembers] = useState<Member[]>([]);
  const [stats, setStats] = useState<MemberStats>({
    year_2: 0,
    year_3: 0,
    year_4: 0,
    archived: 0,
    total_active: 0,
  });
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [yearFilter, setYearFilter] = useState<number | null>(null);
  const [includeInactive, setIncludeInactive] = useState(true);
  const [search, setSearch] = useState("");
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Add / Edit Member modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [formName, setFormName] = useState("");
  const [formYear, setFormYear] = useState<2 | 3 | 4>(2);
  const [formDomain, setFormDomain] = useState("Acting");
  const [formBatch, setFormBatch] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formSortOrder, setFormSortOrder] = useState("");
  const [formFile, setFormFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [submittingMember, setSubmittingMember] = useState(false);

  // CSV state
  const [csvPreview, setCsvPreview] = useState<CsvPreviewResponse | null>(null);
  const [csvBusy, setCsvBusy] = useState(false);

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<{
    member: Member;
    permanent: boolean;
  } | null>(null);

  // Verify existing session
  useEffect(() => {
    let active = true;
    fetchAdminSession()
      .then((res) => {
        if (active) setSession(res);
      })
      .catch(() => {
        if (active) setSession(null);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadMembers = useCallback(async () => {
    if (!session?.authenticated) return;
    setLoadingMembers(true);
    try {
      const data = await fetchAdminMembers({
        year: yearFilter,
        include_inactive: includeInactive,
        search,
      });
      setMembers(data.members);
      setStats(data.stats);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to fetch members",
      });
    } finally {
      setLoadingMembers(false);
    }
  }, [session, yearFilter, includeInactive, search]);

  const loadAuditLogs = useCallback(async () => {
    if (!session?.authenticated) return;
    try {
      const logs = await fetchAuditLogs();
      setAuditLogs(logs);
    } catch {
      // handled gracefully
    }
  }, [session]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMembers();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadMembers]);

  function handleTabChange(tab: AdminTab) {
    setActiveTab(tab);
    if (tab === "audit") {
      loadAuditLogs();
    }
  }

  function handlePhotoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setFormFile(file);
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(editingMember?.image_url || "");
    }
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const res = await adminLogin(username, password);
      setSession(res);
      setPassword("");
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : "Authentication failed"
      );
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    await adminLogout();
    setSession(null);
    setMembers([]);
  }

  function openAddModal() {
    setEditingMember(null);
    setFormName("");
    setFormYear(2);
    setFormDomain("Acting");
    setFormBatch("");
    setFormDescription("");
    setFormSortOrder("");
    setFormFile(null);
    setPreviewUrl("");
    setFormOpen(true);
  }

  function openEditModal(member: Member) {
    setEditingMember(member);
    setFormName(member.name);
    setFormYear(member.year);
    setFormDomain(member.domain);
    setFormBatch(member.batch);
    setFormDescription(member.description);
    setFormSortOrder(String(member.sort_order));
    setFormFile(null);
    setPreviewUrl(member.image_url);
    setFormOpen(true);
  }

  async function handleMemberFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingMember(true);
    setBanner(null);

    try {
      const fd = new FormData();
      fd.append("name", formName.trim());
      fd.append("year", String(formYear));
      fd.append("domain", formDomain.trim());
      fd.append("batch", formBatch.trim());
      fd.append("description", formDescription.trim());
      if (formSortOrder.trim()) {
        fd.append("sort_order", formSortOrder.trim());
      }
      if (formFile) {
        fd.append("image", formFile);
      }

      if (editingMember) {
        await updateAdminMember(editingMember.id, fd);
        setBanner({
          type: "success",
          text: `Updated ${formName.trim()} successfully.`,
        });
      } else {
        await createAdminMember(fd);
        setBanner({
          type: "success",
          text: `Added ${formName.trim()} to Year ${formYear} on /members.`,
        });
      }

      setFormOpen(false);
      await loadMembers();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save member",
      });
    } finally {
      setSubmittingMember(false);
    }
  }

  async function handleRestoreMember(member: Member) {
    try {
      const fd = new FormData();
      fd.append("is_active", "true");
      await updateAdminMember(member.id, fd);
      setBanner({
        type: "success",
        text: `Restored ${member.name} to the public website.`,
      });
      await loadMembers();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to restore member",
      });
    }
  }

  async function confirmDeleteMember() {
    if (!deleteTarget) return;
    try {
      await deleteAdminMember(deleteTarget.member.id, deleteTarget.permanent);
      setBanner({
        type: "success",
        text: deleteTarget.permanent
          ? `Permanently deleted ${deleteTarget.member.name}.`
          : `Removed ${deleteTarget.member.name} from public /members.`,
      });
      setDeleteTarget(null);
      await loadMembers();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Delete failed",
      });
    }
  }

  async function handleCsvFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvBusy(true);
    setBanner(null);
    try {
      const preview = await previewMembersCsv(file);
      setCsvPreview(preview);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "CSV preview failed",
      });
    } finally {
      setCsvBusy(false);
    }
  }

  async function handleCommitCsv() {
    if (!csvPreview) return;
    const validRows = csvPreview.rows
      .filter((r) => r.valid && r.year !== null)
      .map((r) => ({
        name: r.name,
        year: r.year as number,
        domain: r.domain,
        batch: r.batch,
        description: r.description,
      }));
    if (validRows.length === 0) return;

    setCsvBusy(true);
    setBanner(null);
    try {
      const res = await commitMembersCsv(validRows);
      setBanner({
        type: "success",
        text: `Imported ${res.imported_count} members into PostgreSQL/SQL database.`,
      });
      setCsvPreview(null);
      setActiveTab("members");
      await loadMembers();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "CSV import failed",
      });
    } finally {
      setCsvBusy(false);
    }
  }

  function downloadSampleCsv() {
    const sample =
      "name,year,domain,batch,description\n" +
      "Rahul Sharma,2,Acting,2025-2029,Theatre performer\n" +
      "Priya Singh,3,Direction,2024-2028,Stage director\n" +
      "Aman Kumar,4,Script Writing,2023-2027,Playwright & Nukkad writer\n";
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "enteract-members-sample.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const livePreviewMember: Member = {
    id: "preview",
    name: formName.trim() || "MEMBER NAME",
    image_url: previewUrl,
    year: formYear,
    domain: formDomain || "Acting",
    description: formDescription.trim() || "ENTERACT Performance Unit",
    batch: formBatch.trim(),
    sort_order: Number(formSortOrder) || 1,
    is_active: true,
    created_at: "",
    updated_at: "",
  };

  // =========================================================
  // LOADING STATE
  // =========================================================
  if (checkingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#070b10] pt-24 text-[#F1E7D8]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
          <p className="mt-4 text-xs uppercase tracking-[0.26em] text-cyan-300">
            Verifying Admin Session...
          </p>
        </div>
      </main>
    );
  }

  // =========================================================
  // STAGE A: ADMIN LOGIN VIEW
  // =========================================================
  if (!session?.authenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#070b10] px-5 pt-24 pb-16 text-[#F1E7D8]">
        <div className="w-full max-w-md rounded-2xl border border-cyan-400/35 bg-gradient-to-b from-[#0b1824] to-[#060d15] p-8 shadow-[0_0_50px_rgba(34,211,238,0.12)]">
          <div className="text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#C59A60]/60 bg-[#72252B]/80 text-2xl">
              🎭
            </span>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.3em] text-cyan-300">
              Protected Control Panel
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold text-[#F1E7D8]">
              ENTERACT Admin
            </h1>
            <p className="mt-2 text-xs text-[#A7A09A]">
              Authenticate to manage members, photographs, and club records.
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="mt-8 space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">
                Admin Username
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="enteract_admin"
                className="mt-2 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-300 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">
                Password
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="mt-2 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-300 focus:outline-none"
              />
            </div>

            {loginError && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-xl bg-[#72252B] py-3 text-xs font-bold uppercase tracking-[0.22em] text-[#F1E7D8] ring-1 ring-[#C59A60]/50 transition hover:bg-[#8a2d34] disabled:opacity-60"
            >
              {loggingIn ? "Verifying..." : "Authenticate & Enter"}
            </button>
          </form>

          <p className="mt-6 text-center text-[11px] text-[#A7A09A]">
            Protected via Argon2id hash &amp; HttpOnly JWT session cookie.
          </p>
        </div>
      </main>
    );
  }

  // =========================================================
  // STAGE B: PROTECTED ADMIN CMS DASHBOARD
  // =========================================================
  return (
    <main className="min-h-screen bg-[#070b10] pt-24 pb-16 text-[#F1E7D8]">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Sidebar */}
          <aside className="lg:col-span-3">
            <div className="sticky top-24 rounded-2xl border border-cyan-400/25 bg-[#0b1520] p-6">
              <div className="border-b border-white/10 pb-5">
                <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">
                  ENTERACT ADMIN
                </p>
                <p className="mt-1 text-xs text-emerald-300">
                  ● Authenticated ({session.username})
                </p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-[#A7A09A]">
                  NIT Durgapur · Content Management
                </p>
              </div>

              <nav className="mt-5 flex flex-col gap-2">
                {[
                  { id: "members" as const, label: "Manage Members" },
                  { id: "events" as const, label: "Manage Events" },
                  { id: "gallery" as const, label: "Manage Gallery" },
                  { id: "alumni" as const, label: "Manage Alumni" },
                  { id: "hall-of-fame" as const, label: "Hall of Fame" },
                  { id: "csv" as const, label: "Bulk CSV Import" },
                  { id: "audit" as const, label: "Audit Logs" },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTabChange(item.id)}
                    className={`rounded-xl px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-[0.16em] transition ${
                      activeTab === item.id
                        ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/40"
                        : "text-[#A7A09A] hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}

                <Link
                  href="/members"
                  className="mt-2 rounded-xl border border-white/10 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#C59A60] transition hover:bg-white/5"
                >
                  View Public /members ↗
                </Link>

                <Link
                  href="/alumni"
                  className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#C59A60] transition hover:bg-white/5"
                >
                  View Public /alumni ↗
                </Link>

                <Link
                  href="/events"
                  className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#C59A60] transition hover:bg-white/5"
                >
                  View Public /events ↗
                </Link>

                <Link
                  href="/gallery"
                  className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#C59A60] transition hover:bg-white/5"
                >
                  View Public /gallery ↗
                </Link>

                <Link
                  href="/hall-of-fame"
                  className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#C59A60] transition hover:bg-white/5"
                >
                  View Hall of Fame ↗
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-4 rounded-xl border border-rose-400/30 bg-rose-950/30 px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-[0.16em] text-rose-200 transition hover:bg-rose-900/40"
                >
                  Logout
                </button>
              </nav>
            </div>
          </aside>

          {/* Main Content */}
          <section className="space-y-6 lg:col-span-9">
            {activeTab === "events" && <AdminEventsPanel />}
            {activeTab === "gallery" && <AdminGalleryPanel />}
            {activeTab === "alumni" && <AdminAlumniPanel />}
            {activeTab === "hall-of-fame" && <AdminHallOfFamePanel />}

            {activeTab !== "events" &&
              activeTab !== "gallery" &&
              activeTab !== "alumni" &&
              activeTab !== "hall-of-fame" && (
              <>
                {/* Header & Stats */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <h1 className="font-display text-3xl font-bold text-[#F1E7D8]">
                      Member Management CMS
                    </h1>
                    <p className="mt-1 text-sm text-[#A7A09A]">
                      Add members with photographs, assign academic year, or update
                      and archive profiles dynamically.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="rounded-full bg-[#72252B] px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] text-[#F1E7D8] ring-1 ring-[#C59A60]/60 transition hover:bg-[#8a2d34]"
                  >
                    + Add New Member
                  </button>
                </div>

                {/* Summary Stats */}
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {[
                    { label: "2nd Year", value: stats.year_2, accent: "text-cyan-300" },
                    { label: "3rd Year", value: stats.year_3, accent: "text-cyan-300" },
                    { label: "4th Year", value: stats.year_4, accent: "text-[#C59A60]" },
                    { label: "Archived", value: stats.archived, accent: "text-amber-300" },
                  ].map((card) => (
                    <div
                      key={card.label}
                      className="rounded-2xl border border-cyan-400/20 bg-[#0b1520] p-5"
                    >
                      <p className={`font-display text-3xl font-bold ${card.accent}`}>
                        {card.value}
                      </p>
                      <p className="mt-1 text-xs uppercase tracking-[0.18em] text-[#A7A09A]">
                        {card.label}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Notification Banner */}
                {banner && (
                  <div
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
                      banner.type === "success"
                        ? "border-emerald-400/40 bg-emerald-950/40 text-emerald-200"
                        : "border-rose-400/40 bg-rose-950/40 text-rose-200"
                    }`}
                  >
                    <span>{banner.text}</span>
                    <button
                      type="button"
                      onClick={() => setBanner(null)}
                      className="text-xs opacity-70 hover:opacity-100"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </>
            )}

            {/* TAB 1: MEMBERS MANAGEMENT */}
            {activeTab === "members" && (
              <div className="space-y-5 rounded-2xl border border-cyan-400/20 bg-[#0b1520] p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: "All", value: null },
                      { label: "2nd Year", value: 2 },
                      { label: "3rd Year", value: 3 },
                      { label: "4th Year", value: 4 },
                    ].map((btn) => (
                      <button
                        key={btn.label}
                        type="button"
                        onClick={() => setYearFilter(btn.value)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider transition ${
                          yearFilter === btn.value
                            ? "bg-cyan-500/25 text-cyan-200 border border-cyan-300"
                            : "bg-white/5 text-[#A7A09A] border border-white/10 hover:text-white"
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-xs text-[#A7A09A]">
                      <input
                        type="checkbox"
                        checked={includeInactive}
                        onChange={(e) => setIncludeInactive(e.target.checked)}
                        className="accent-cyan-400"
                      />
                      Show Archived
                    </label>
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search members..."
                      className="rounded-full border border-cyan-400/25 bg-[#060d15] px-4 py-1.5 text-xs text-white focus:border-cyan-300 focus:outline-none"
                    />
                  </div>
                </div>

                {loadingMembers ? (
                  <p className="py-10 text-center text-xs uppercase tracking-[0.2em] text-cyan-300">
                    Loading members...
                  </p>
                ) : members.length === 0 ? (
                  <p className="py-10 text-center text-sm text-[#A7A09A]">
                    No members found. Click &ldquo;+ Add New Member&rdquo; to
                    create one.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-white/10 text-[11px] uppercase tracking-[0.16em] text-[#A7A09A]">
                          <th className="py-3 pr-4">Member</th>
                          <th className="py-3 pr-4">Year</th>
                          <th className="py-3 pr-4">Domain</th>
                          <th className="py-3 pr-4">Order</th>
                          <th className="py-3 pr-4">Status</th>
                          <th className="py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {members.map((m) => (
                          <tr key={m.id} className="hover:bg-white/[0.02]">
                            <td className="py-3.5 pr-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-cyan-400/30 bg-[#071520] text-xs font-bold text-cyan-300">
                                  {m.image_url ? (
                                    <img
                                      src={m.image_url}
                                      alt={m.name}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    m.name.slice(0, 2).toUpperCase()
                                  )}
                                </div>
                                <div>
                                  <p className="font-semibold text-white">
                                    {m.name}
                                  </p>
                                  {m.batch && (
                                    <p className="text-[11px] text-[#A7A09A]">
                                      Batch {m.batch}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 pr-4 text-xs">
                              {m.year === 4
                                ? "Final Year (4th)"
                                : `${m.year}${m.year === 2 ? "nd" : "rd"} Year`}
                            </td>
                            <td className="py-3.5 pr-4 text-xs text-cyan-200">
                              {m.domain}
                            </td>
                            <td className="py-3.5 pr-4 text-xs text-[#A7A09A]">
                              #{m.sort_order}
                            </td>
                            <td className="py-3.5 pr-4">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                                  m.is_active
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : "bg-amber-500/20 text-amber-300"
                                }`}
                              >
                                {m.is_active ? "Active" : "Archived"}
                              </span>
                            </td>
                            <td className="py-3.5 text-right">
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(m)}
                                  className="rounded-lg border border-cyan-400/30 px-2.5 py-1 text-xs text-cyan-200 hover:bg-cyan-500/15"
                                >
                                  Edit
                                </button>
                                {m.is_active ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteTarget({
                                        member: m,
                                        permanent: false,
                                      })
                                    }
                                    className="rounded-lg border border-amber-400/30 px-2.5 py-1 text-xs text-amber-200 hover:bg-amber-500/15"
                                  >
                                    Remove
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleRestoreMember(m)}
                                    className="rounded-lg border border-emerald-400/30 px-2.5 py-1 text-xs text-emerald-200 hover:bg-emerald-500/15"
                                  >
                                    Restore
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      member: m,
                                      permanent: true,
                                    })
                                  }
                                  className="rounded-lg border border-rose-400/30 px-2.5 py-1 text-xs text-rose-200 hover:bg-rose-500/15"
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: BULK CSV IMPORT */}
            {activeTab === "csv" && (
              <div className="space-y-6 rounded-2xl border border-cyan-400/20 bg-[#0b1520] p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-display text-2xl font-bold">
                      Bulk CSV Import
                    </h2>
                    <p className="mt-1 text-xs text-[#A7A09A]">
                      Required columns: <code>name,year,domain</code> (optional:{" "}
                      <code>batch,description</code>). Max 500 rows / 2 MB.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={downloadSampleCsv}
                    className="rounded-full border border-cyan-400/40 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-cyan-200 hover:bg-cyan-500/15"
                  >
                    Download Sample CSV
                  </button>
                </div>

                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileChange}
                  disabled={csvBusy}
                  className="block w-full rounded-xl border border-dashed border-cyan-400/40 bg-[#060d15] p-6 text-sm text-slate-300 file:mr-4 file:rounded-full file:border-0 file:bg-[#72252B] file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white"
                />

                {csvPreview && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#060d15] p-4 text-xs">
                      <span>
                        Total rows: <strong>{csvPreview.total_rows}</strong> ·
                        Valid:{" "}
                        <strong className="text-emerald-300">
                          {csvPreview.valid_count}
                        </strong>{" "}
                        · Errors:{" "}
                        <strong className="text-rose-300">
                          {csvPreview.invalid_count}
                        </strong>
                      </span>
                      <button
                        type="button"
                        disabled={csvBusy || csvPreview.valid_count === 0}
                        onClick={handleCommitCsv}
                        className="rounded-full bg-[#72252B] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
                      >
                        {csvBusy
                          ? "Importing..."
                          : `Import ${csvPreview.valid_count} Valid Members`}
                      </button>
                    </div>

                    <div className="max-h-72 overflow-y-auto rounded-xl border border-white/10">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#060d15] text-[#A7A09A]">
                          <tr>
                            <th className="p-2.5">#</th>
                            <th className="p-2.5">Name</th>
                            <th className="p-2.5">Year</th>
                            <th className="p-2.5">Domain</th>
                            <th className="p-2.5">Validation</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {csvPreview.rows.map((r) => (
                            <tr key={r.row_number}>
                              <td className="p-2.5">{r.row_number}</td>
                              <td className="p-2.5">{r.name}</td>
                              <td className="p-2.5">{r.year ?? "—"}</td>
                              <td className="p-2.5">{r.domain}</td>
                              <td className="p-2.5">
                                {r.valid ? (
                                  <span className="text-emerald-300">Valid</span>
                                ) : (
                                  <span className="text-rose-300">
                                    {r.errors.join(", ")}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: AUDIT LOGS */}
            {activeTab === "audit" && (
              <div className="rounded-2xl border border-cyan-400/20 bg-[#0b1520] p-6">
                <h2 className="font-display text-2xl font-bold">
                  Admin Audit Trail
                </h2>
                <p className="mt-1 text-xs text-[#A7A09A]">
                  Recent member additions, edits, soft removals, permanent
                  deletions, and CSV imports.
                </p>

                <div className="mt-5 space-y-2.5">
                  {auditLogs.length === 0 ? (
                    <p className="py-8 text-center text-sm text-[#A7A09A]">
                      No audit events recorded yet.
                    </p>
                  ) : (
                    auditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-white/10 bg-[#060d15] px-4 py-3 text-xs sm:flex-row sm:items-center"
                      >
                        <div>
                          <span className="mr-2 rounded bg-cyan-500/20 px-2 py-0.5 font-semibold text-cyan-200">
                            {log.action}
                          </span>
                          <span className="text-white">{log.details}</span>
                        </div>
                        <span className="shrink-0 text-[11px] text-[#A7A09A]">
                          {new Date(log.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* =========================================================
          ADD / EDIT MEMBER MODAL (WITH LIVE 3D CARD PREVIEW)
         ========================================================= */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
          <div className="my-8 grid w-full max-w-5xl gap-8 rounded-2xl border border-cyan-400/35 bg-[#08121c] p-6 shadow-2xl lg:grid-cols-12 lg:p-8">
            <div className="lg:col-span-7">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <h2 className="font-display text-2xl font-bold text-[#F1E7D8]">
                  {editingMember ? "Edit Member Profile" : "Add New Member"}
                </h2>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-full border border-white/20 px-3 py-1 text-xs text-[#A7A09A] hover:text-white"
                >
                  ✕ Close
                </button>
              </div>

              <form onSubmit={handleMemberFormSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                    Member Photograph (JPG, PNG, WebP · Max 5 MB)
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoFileChange}
                    className="mt-2 block w-full rounded-xl border border-cyan-400/30 bg-[#050c14] p-2.5 text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-[#72252B] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="e.g. Rahul Sharma"
                      className="mt-1.5 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                      Academic Year *
                    </label>
                    <select
                      value={formYear}
                      onChange={(e) =>
                        setFormYear(Number(e.target.value) as 2 | 3 | 4)
                      }
                      className="mt-1.5 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                    >
                      <option value={2}>2nd Year</option>
                      <option value={3}>3rd Year</option>
                      <option value={4}>Final Year (4th Year)</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                      Domain / Specialization *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={formDomain}
                      onChange={(e) => setFormDomain(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                      placeholder="Enter domain or specialization"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                      Batch (Optional)
                    </label>
                    <input
                      type="text"
                      value={formBatch}
                      onChange={(e) => setFormBatch(e.target.value)}
                      placeholder="e.g. 2025-2029"
                      className="mt-1.5 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                    Short Description
                  </label>
                  <textarea
                    rows={3}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Theatre performer, monoact artist..."
                    className="mt-1.5 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-cyan-200">
                    Display Order (Optional — auto-appends after existing members)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formSortOrder}
                    onChange={(e) => setFormSortOrder(e.target.value)}
                    placeholder="Leave empty to place after existing members"
                    className="mt-1.5 w-full rounded-xl border border-cyan-400/30 bg-[#050c14] px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="rounded-full border border-white/20 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#A7A09A] hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingMember}
                    className="rounded-full bg-[#72252B] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white ring-1 ring-[#C59A60]/50 hover:bg-[#8a2d34] disabled:opacity-60"
                  >
                    {submittingMember
                      ? "Saving..."
                      : editingMember
                      ? "Save Changes"
                      : "+ Add Member"}
                  </button>
                </div>
              </form>
            </div>

            {/* Live Futuristic 3D Card Preview */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-cyan-400/20 bg-[#050c14] p-5 lg:col-span-5">
              <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.26em] text-cyan-300">
                Live 3D Card Preview (Hover to Flip)
              </p>
              <MemberCard
                member={livePreviewMember}
                unitNumber={Number(formSortOrder) || 1}
              />
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          DELETE / ARCHIVE CONFIRMATION MODAL
         ========================================================= */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-rose-400/35 bg-[#0b1520] p-6 shadow-2xl">
            <h3 className="font-display text-xl font-bold text-white">
              {deleteTarget.permanent
                ? "Permanently Delete Member?"
                : "Remove Member from Website?"}
            </h3>
            <p className="mt-2 text-sm text-[#A7A09A]">
              {deleteTarget.permanent
                ? `This will permanently erase ${deleteTarget.member.name} from the database. This action cannot be undone.`
                : `${deleteTarget.member.name} will be hidden from the public /members page while keeping their record archived in the database.`}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#A7A09A]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteMember}
                className={`rounded-full px-5 py-2 text-xs font-bold uppercase tracking-wider text-white ${
                  deleteTarget.permanent
                    ? "bg-rose-700 hover:bg-rose-600"
                    : "bg-amber-700 hover:bg-amber-600"
                }`}
              >
                {deleteTarget.permanent ? "Delete Forever" : "Confirm Remove"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
