"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { getPublicAssetPath } from "@/lib/api";

const navItems = [
  { label: "Home", href: "/home" },
  { label: "Events", href: "/events" },
  { label: "Members", href: "/members" },
  { label: "Gallery", href: "/gallery" },
  { label: "Alumni", href: "/alumni" },
  { label: "Hall of Fame", href: "/hall-of-fame" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 36);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 isolate transition-all duration-500 ${
        scrolled
          ? "bg-[#171719]/92 backdrop-blur-md border-b border-[#C59A60]/25 py-3 shadow-lg shadow-black/40"
          : "bg-gradient-to-b from-[#171719]/90 via-[#171719]/50 to-transparent py-4"
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 sm:px-8">
        {/* Brand Emblem */}
        <Link href="/home" className="group relative z-10 flex items-center gap-3">
          <Image
            src={getPublicAssetPath("/images/enteract-logo.png")}
            alt="ENTERACT logo"
            width={96}
            height={78}
            priority
            className="h-10 w-12 translate-y-1 object-contain transition-transform duration-300 group-hover:scale-105"
          />
          <div className="leading-tight">
            <span className="block font-display text-lg font-bold tracking-[0.2em] text-[#F1E7D8]">
              ENTERACT
            </span>
            <span className="block text-[10px] uppercase tracking-[0.26em] text-[#C59A60]">
              NIT Durgapur
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-4 min-[900px]:gap-6 md:flex">
          {navItems.map((item) => {
            const isActive =
              item.href === "/home"
                ? pathname === "/" || pathname === "/home"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative py-1 text-xs font-medium uppercase tracking-[0.18em] transition-colors ${
                  isActive
                    ? "text-[#C59A60]"
                    : "text-[#F1E7D8]/85 hover:text-[#C59A60]"
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute right-0 -bottom-0.5 left-0 h-0.5 rounded-full bg-[#C59A60]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-3">
          {/* Mobile Hamburger */}
          <button
            type="button"
            aria-label="Toggle Menu"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C59A60]/40 bg-[#171719]/80 text-[#F1E7D8] md:hidden"
          >
            <span className="text-sm">{mobileOpen ? "✕" : "☰"}</span>
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-b border-[#C59A60]/25 bg-[#171719]/95 px-6 py-4 md:hidden"
          >
            <div className="flex flex-col gap-3">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="py-1.5 text-xs font-medium uppercase tracking-[0.2em] text-[#F1E7D8]/90 hover:text-[#C59A60]"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
