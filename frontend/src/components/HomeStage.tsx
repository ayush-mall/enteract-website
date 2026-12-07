"use client";

import { useEffect, useLayoutEffect, useRef, useState, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion } from "motion/react";
import CurtainEntrance from "./CurtainEntrance";
import { getPublicAssetPath } from "@/lib/api";

gsap.registerPlugin(ScrollTrigger);

interface ActivityItem {
  title: string;
  description: string;
}

interface HomeApiData {
  club_name: string;
  subtitle: string;
  tagline: string;
  activities: ActivityItem[];
}

const DEFAULT_HOME_DATA: HomeApiData = {
  club_name: "ENTERACT",
  subtitle: "The Official Dramatics Club of NIT Durgapur",
  tagline: "Where stories take the stage.",
  activities: [
    {
      title: "Nukkad Natak",
      description:
        "High-energy street theatre highlighting pressing social issues across campuses and cultural festivals.",
    },
    {
      title: "Stage Plays",
      description:
        "Full-length theatrical productions blending powerful storytelling, dramatic lighting, and live performance.",
    },
    {
      title: "Monoacts & Mime",
      description:
        "Intimate solo performances and expressive silent theatre driven by pure physical and vocal craft.",
    },
    {
      title: "Short & Ad Films",
      description:
        "Cinematic visual storytelling from scriptwriting and direction to camera work and post-production.",
    },
  ],
};

const ACTIVITY_ICONS = ["📣", "🎭", "🎙️", "🎬"];

const PRODUCTION_HIGHLIGHTS = [
  {
    act: "Nukkad & Stage",
    title: "Goonj & Street Theatre",
    venue: "IIT Patna · ISM Dhanbad · NIT Durgapur",
    note: "Award-winning productions bringing raw social storytelling from campus quads to national festival stages.",
  },
  {
    act: "Aarohan & Recstacy",
    title: "Live Festival Showcases",
    venue: "NIT Durgapur Cultural & Tech Stages",
    note: "Original stage plays, high-impact mimes, and monoacts crafted by generations of ENTERACT performers.",
  },
  {
    act: "Cinematic Craft",
    title: "Short Films & Ad Filmmaking",
    venue: "Screenplay · Direction · Cinematography",
    note: "Extending theatrical storytelling from live proscenium stages into tightly framed short films.",
  },
];

export default function HomeStage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const heroBgRef = useRef<HTMLDivElement>(null);
  const heroTextRef = useRef<HTMLDivElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);

  const [playTrigger, setPlayTrigger] = useState(0);
  const [homeData, setHomeData] = useState<HomeApiData>(DEFAULT_HOME_DATA);

  const apiBase =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  useLayoutEffect(() => {
    const previousScrollRestoration = window.history.scrollRestoration;
    const html = document.documentElement;
    const previousScrollBehavior = html.style.scrollBehavior;

    window.history.scrollRestoration = "manual";
    html.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);

    const restoreScrollBehavior = requestAnimationFrame(() => {
      html.style.scrollBehavior = previousScrollBehavior;
    });

    return () => {
      cancelAnimationFrame(restoreScrollBehavior);
      html.style.scrollBehavior = previousScrollBehavior;
      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, []);

  useEffect(() => {
    const handleReplay = () => {
      setPlayTrigger((prev) => prev + 1);
    };
    window.addEventListener("enteract:replay-curtain", handleReplay);
    return () => {
      window.removeEventListener("enteract:replay-curtain", handleReplay);
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function checkBackend() {
      try {
        const res = await fetch(`${apiBase}/api/home`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error("Backend error");
        const data: HomeApiData = await res.json();
        if (active) {
          setHomeData(data);
        }
      } catch {
        if (active) {
          setHomeData(DEFAULT_HOME_DATA);
        }
      }
    }
    checkBackend();
    return () => {
      active = false;
    };
  }, [apiBase]);

  const runHeroReveal = useCallback(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!heroTextRef.current) return;

    const otherElements =
      heroTextRef.current.querySelectorAll<HTMLElement>(
        ".hero-reveal-item:not(.hero-title)"
      );
    const revealDuration = 0.9;
    const supportingDuration = 0.56;
    const supportingStagger =
      otherElements.length > 1
        ? (revealDuration - supportingDuration) / (otherElements.length - 1)
        : 0;

    if (prefersReducedMotion) {
      gsap.set(otherElements, {
        opacity: 1,
        y: 0,
      });
      return;
    }

    const reveal = gsap.timeline();
    reveal
      .fromTo(
        otherElements,
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: supportingDuration,
          stagger: supportingStagger,
          ease: "power3.out",
        },
        0
      );
  }, []);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const isFinePointer =
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: fine)").matches;

    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      if (heroBgRef.current && isFinePointer) {
        gsap.to(heroBgRef.current, {
          yPercent: 14,
          scale: 1.07,
          ease: "none",
          scrollTrigger: {
            trigger: "#stage-hero",
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        });
      }

      if (isFinePointer) {
        gsap.utils.toArray<HTMLElement>(".scroll-reveal").forEach((el) => {
          gsap.fromTo(
            el,
            { opacity: 0, y: 40 },
            {
              opacity: 1,
              y: 0,
              duration: 0.75,
              ease: "power3.out",
              scrollTrigger: {
                trigger: el,
                start: "top 84%",
                once: true,
              },
            }
          );
        });
      }
    }, rootRef);

    return () => ctx.revert();
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (!spotlightRef.current) return;
    if (
      typeof window !== "undefined" &&
      !window.matchMedia("(pointer: fine)").matches
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    spotlightRef.current.style.background = `radial-gradient(520px circle at ${x}% ${y}%, rgba(197, 154, 96, 0.22), rgba(114, 37, 43, 0.08) 42%, transparent 72%)`;
  };

  return (
    <div ref={rootRef} className="relative min-h-screen bg-[#171719] text-[#F1E7D8]">
      {/* Classic Velvet Curtain Entrance */}
      <CurtainEntrance
        playTrigger={playTrigger}
        onOpenStart={runHeroReveal}
      />

      {/* =========================================================
          ACT I: HERO STAGE (Uploaded Stage Curtain Photo + Spotlight)
         ========================================================= */}
      <section
        id="stage-hero"
        onMouseMove={handleMouseMove}
        className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#171719] pt-20 pb-16"
      >
        <div
          ref={heroBgRef}
          className="pointer-events-none absolute inset-0 scale-105"
        >
          <Image
            src={getPublicAssetPath("/images/hall-stage-background.jpg")}
            alt="ENTERACT Theatre Stage Curtains and Spotlight"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-60 brightness-[0.82] contrast-[1.08]"
          />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 46% 58% at 50% 48%, rgba(23,23,25,0.92) 0%, rgba(23,23,25,0.78) 56%, rgba(23,23,25,0.34) 100%)",
          }}
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#171719] via-[#171719]/70 to-transparent"
        />

        <div
          ref={spotlightRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(520px circle at 50% 42%, rgba(197, 154, 96, 0.22), rgba(114, 37, 43, 0.08) 42%, transparent 72%)",
          }}
        />

        <div
          ref={heroTextRef}
          className="relative z-10 mx-auto max-w-4xl px-6 text-center"
        >
          <div className="hero-reveal-item inline-flex items-center gap-2.5 rounded-full border border-[#C59A60]/45 bg-[#171719]/75 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.32em] text-[#C59A60] backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C59A60]" />
            Act I · The Story Begins Here
          </div>

          <h1
            aria-label={homeData.club_name}
            className="hero-reveal-item hero-title mt-6 font-display text-5xl font-extrabold tracking-[0.14em] text-[#F1E7D8] drop-shadow-[0_12px_32px_rgba(0,0,0,0.85)] sm:text-7xl md:text-8xl"
            style={{ perspective: "900px" }}
          >
            {Array.from(homeData.club_name).map((letter, index) => (
              <span
                key={`${letter}-${index}`}
                aria-hidden="true"
                className="hero-title-letter inline-block origin-bottom transition-[color,transform,filter] duration-300 hover:scale-110 hover:text-[#C59A60] hover:drop-shadow-[0_0_16px_rgba(197,154,96,0.75)]"
              >
                {letter === " " ? "\u00a0" : letter}
              </span>
            ))}
          </h1>

          <p className="hero-reveal-item mt-4 font-display text-xl italic tracking-wide text-[#C59A60] sm:text-2xl">
            The Official Dramatics Club of NIT Durgapur
          </p>

          <p className="hero-reveal-item mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-[#F1E7D8]/85 sm:text-base">
            {homeData.tagline} Blending Nukkad Natak, stage plays, monoacts,
            mime, and filmmaking with social consciousness and cinematic
            storytelling.
          </p>

          <div className="hero-reveal-item mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/members"
              className="rounded-full bg-[#72252B] px-7 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#F1E7D8] shadow-lg shadow-[#72252B]/40 ring-1 ring-[#C59A60]/50 transition hover:-translate-y-0.5 hover:bg-[#8a2d34]"
            >
              Meet The Ensemble
            </Link>
          </div>

          <div className="hero-reveal-item mt-14 flex flex-col items-center gap-2 text-[10px] uppercase tracking-[0.35em] text-[#A7A09A]">
            <span>Scroll To Raise Act II</span>
            <span className="h-8 w-px bg-gradient-to-b from-[#C59A60] to-transparent" />
          </div>
        </div>
      </section>

      {/* =========================================================
          ACT II: WARM IVORY SECTION (Club Identity & What We Do)
         ========================================================= */}
      <section
        id="act-ii"
        className="relative bg-[#F1E7D8] py-24 text-[#171719]"
      >
        <div className="mx-auto max-w-6xl px-6 sm:px-8">
          <div className="scroll-reveal grid gap-10 md:grid-cols-12 md:items-center">
            <div className="md:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-[0.32em] text-[#72252B]">
                Act II · Every Face Has A Story
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-[#171719] sm:text-5xl">
                Theatre, Social Awareness &amp; Cinematic Storytelling.
              </h2>
              <p className="mt-5 text-base leading-relaxed text-[#171719]/80">
                As the official dramatics club of{" "}
                <strong className="font-semibold text-[#72252B]">
                  NIT Durgapur
                </strong>
                , ENTERACT transforms open campus quads and auditorium stages
                into living narratives. From hard-hitting Nukkad Nataks on
                pressing social realities to intimate monoacts and short films,
                every production is built from original scripts and raw ensemble
                energy.
              </p>
            </div>

            <div className="md:col-span-5">
              <div className="relative overflow-hidden rounded-2xl border border-[#72252B]/25 bg-[#171719] p-3 shadow-2xl">
                <div className="relative aspect-[16/10] overflow-hidden rounded-xl">
                  <Image
                    src={getPublicAssetPath(
                      "/images/enteract-stage-performance.jpeg"
                    )}
                    alt="ENTERACT street theatre performance on campus"
                    fill
                    sizes="(max-width: 1024px) 100vw, 40vw"
                    className="object-cover"
                  />
                </div>
              </div>
            </div>
          </div>

          <div id="what-we-do" className="mt-20">
            <div className="scroll-reveal mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#72252B]">
                  Our Craft
                </p>
                <h3 className="mt-2 font-display text-3xl font-bold text-[#171719]">
                  What We Do On &amp; Off Stage
                </h3>
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 min-[900px]:grid-cols-4">
              {homeData.activities.map((activity, idx) => (
                <motion.article
                  key={activity.title}
                  whileHover={{ y: -8, scale: 1.01 }}
                  transition={{ type: "spring", stiffness: 260, damping: 20 }}
                  className="scroll-reveal group flex flex-col justify-between rounded-2xl border border-[#72252B]/20 bg-white/95 p-6 shadow-sm transition-shadow hover:border-[#72252B]/50 hover:shadow-xl"
                >
                  <div>
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#72252B] text-2xl text-[#F1E7D8] shadow-md transition-transform duration-300 group-hover:scale-110">
                      {ACTIVITY_ICONS[idx % ACTIVITY_ICONS.length]}
                    </div>
                    <h4 className="mt-5 font-display text-xl font-bold text-[#171719]">
                      {activity.title}
                    </h4>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#171719]/75">
                      {activity.description}
                    </p>
                  </div>
                  <div className="mt-6 h-0.5 w-10 bg-[#C59A60] transition-all duration-300 group-hover:w-full" />
                </motion.article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          ACT III: THEATRE BURGUNDY SECTION (Spotlight Showcase)
         ========================================================= */}
      <section
        id="act-iii"
        className="relative overflow-hidden bg-[#72252B] py-24 text-[#F1E7D8]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-28 h-96 w-96 rounded-full bg-[#C59A60]/15 blur-3xl"
        />

        <div className="relative mx-auto max-w-6xl px-6 sm:px-8">
          <div className="scroll-reveal flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.32em] text-[#C59A60]">
                Act III · The Spotlight Is Yours
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold sm:text-5xl">
                Stages, Festivals &amp; Recognition
              </h2>
            </div>
            <motion.div
              animate={{ rotate: [0, -6, 6, 0] }}
              transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }}
              className="flex h-16 w-16 items-center justify-center rounded-full border border-[#C59A60]/50 bg-[#171719]/50 text-3xl shadow-lg"
            >
              🎭
            </motion.div>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {PRODUCTION_HIGHLIGHTS.map((item) => (
              <motion.div
                key={item.title}
                whileHover={{ y: -6 }}
                transition={{ type: "spring", stiffness: 250, damping: 22 }}
                className="scroll-reveal rounded-2xl border border-[#C59A60]/30 bg-[#171719]/75 p-7"
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#C59A60]">
                  {item.act}
                </span>
                <h3 className="mt-3 font-display text-2xl font-bold text-[#F1E7D8]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs font-medium tracking-wider text-[#F1E7D8]/70">
                  {item.venue}
                </p>
                <p className="mt-4 text-sm leading-relaxed text-[#F1E7D8]/85">
                  {item.note}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================
          ACT IV: FOOTER & NIT DURGAPUR IDENTITY
         ========================================================= */}
      <footer
        id="act-iv"
        className="border-t border-[#C59A60]/25 bg-[#171719] py-16 text-[#F1E7D8]"
      >
        <div className="mx-auto max-w-6xl px-6 sm:px-8">
          <div className="flex flex-col justify-between gap-10 md:flex-row md:items-center">
            <div>
              <p className="text-xs uppercase tracking-[0.32em] text-[#C59A60]">
                Act IV · A Legacy That Remains
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-[0.12em]">
                ENTERACT
              </h2>
              <p className="mt-1 text-sm text-[#A7A09A]">
                The Official Dramatics Club of NIT Durgapur
              </p>
              <div className="mt-4 space-y-1 text-sm text-[#A7A09A]">
                <p>
                  <span className="text-[#C59A60]">President:</span>{" "}
                  Abhishek Raj Pandey
                </p>
                <p>
                  <span className="text-[#C59A60]">Mobile:</span>{" "}
                  <a
                    href="tel:+919142503063"
                    className="transition hover:text-[#F1E7D8]"
                  >
                    +91 91425 03063
                  </a>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href="https://youtube.com/@enteractclubnitdgp?si=Yil98LjW9LL6xOiR"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ENTERACT on YouTube"
                title="YouTube"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#C59A60]/40 text-[#F1E7D8] transition hover:border-[#C59A60] hover:bg-[#72252B]"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                  <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
                </svg>
              </a>
              <a
                href="https://www.instagram.com/enteractclub?utm_source=ig_web_button_share_sheet&dmpr=ZDNlZDc0MzIxNw=="
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ENTERACT on Instagram"
                title="Instagram"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#C59A60]/40 text-[#F1E7D8] transition hover:border-[#C59A60] hover:bg-[#72252B]"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                  <path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2.2A2.8 2.8 0 0 0 4.2 7v10A2.8 2.8 0 0 0 7 19.8h10a2.8 2.8 0 0 0 2.8-2.8V7A2.8 2.8 0 0 0 17 4.2H7Zm5 3.1a4.7 4.7 0 1 1 0 9.4 4.7 4.7 0 0 1 0-9.4Zm0 2.2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Zm5-3.5a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2Z" />
                </svg>
              </a>
              <a
                href="https://www.linkedin.com/company/enteract-nit-durgapur/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ENTERACT on LinkedIn"
                title="LinkedIn"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#C59A60]/40 text-[#F1E7D8] transition hover:border-[#C59A60] hover:bg-[#72252B]"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                  <path d="M5.2 3a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4ZM3.3 9h3.8v12H3.3V9Zm6.2 0h3.6v1.6h.1A4 4 0 0 1 16.8 8c4 0 4.7 2.6 4.7 6v7h-3.8v-6.2c0-1.5 0-3.4-2.1-3.4s-2.4 1.6-2.4 3.3V21H9.5V9Z" />
                </svg>
              </a>
            </div>
          </div>

        </div>
      </footer>
    </div>
  );
}
