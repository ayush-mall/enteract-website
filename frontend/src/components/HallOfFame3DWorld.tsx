"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import * as THREE from "three";
import {
  getPublicAssetPath,
  type HallOfFameEntry,
} from "@/lib/api";

export type WorldPhase = "gate" | "opening" | "room";

interface HallOfFame3DWorldProps {
  entries: HallOfFameEntry[];
  phase: WorldPhase;
  onGateOpened: () => void;
  onExitWorld: () => void;
  onSelectEntry: (entry: HallOfFameEntry) => void;
  modalOpen: boolean;
}

interface PlacedExhibit {
  entry: HallOfFameEntry;
  position: [number, number, number];
  rotationY: number;
  wallName: string;
}

function resolveTextureUrl(imageUrl: string): string {
  if (!imageUrl) return "";
  const apiBase =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  const resolved = imageUrl.startsWith("/uploads/")
    ? `${apiBase}${imageUrl}`
    : imageUrl.startsWith("/")
      ? getPublicAssetPath(imageUrl)
      : imageUrl;
  if (resolved.startsWith("http://") || resolved.startsWith("https://")) {
    const sep = resolved.includes("?") ? "&" : "?";
    return `${resolved}${sep}cors=1`;
  }
  return resolved;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function buildFallbackArtTexture(entry: HallOfFameEntry): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 576;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 768, 576);
    grad.addColorStop(0, "#3b0d14");
    grad.addColorStop(0.55, "#191119");
    grad.addColorStop(1, "#0d0b10");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 768, 576);

    const glow = ctx.createRadialGradient(384, 220, 20, 384, 220, 300);
    glow.addColorStop(0, "rgba(212, 168, 87, 0.36)");
    glow.addColorStop(1, "rgba(212, 168, 87, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 768, 576);

    ctx.strokeStyle = "rgba(212, 168, 87, 0.55)";
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 26, 716, 524);

    ctx.fillStyle = "#e6bf78";
    ctx.font = "bold 78px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("🎭", 384, 200);

    ctx.fillStyle = "#c59a60";
    ctx.font = "bold 22px system-ui, sans-serif";
    ctx.fillText(
      `${entry.year}  ·  ${entry.position}`.toUpperCase(),
      384,
      275
    );

    ctx.fillStyle = "#f5ead7";
    ctx.font = "bold 36px Georgia, serif";
    const lines = wrapLines(ctx, entry.title, 620, 2);
    lines.forEach((line, idx) => {
      ctx.fillText(line, 384, 345 + idx * 46);
    });

    ctx.fillStyle = "#b8a898";
    ctx.font = "22px system-ui, sans-serif";
    ctx.fillText(entry.place, 384, 465);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildPlaqueTexture(entry: HallOfFameEntry): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 300;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#161115";
    ctx.fillRect(0, 0, 1024, 300);

    ctx.strokeStyle = "#c59a60";
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 1004, 280);

    ctx.strokeStyle = "rgba(197, 154, 96, 0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, 980, 256);

    ctx.fillStyle = "#d9b06c";
    ctx.font = "bold 26px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      `${entry.year}  ·  ${entry.position}`.toUpperCase(),
      512,
      72
    );

    ctx.fillStyle = "#f5ead7";
    ctx.font = "bold 42px Georgia, serif";
    const titleLines = wrapLines(ctx, entry.title, 900, 2);
    titleLines.forEach((line, i) => {
      ctx.fillText(line, 512, 134 + i * 48);
    });

    ctx.fillStyle = "#b9a794";
    ctx.font = "26px system-ui, sans-serif";
    ctx.fillText(entry.place, 512, 248);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildBannerTexture(
  kicker: string,
  heading: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 240;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#181016";
    ctx.fillRect(0, 0, 1280, 240);

    ctx.strokeStyle = "#c59a60";
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, 1264, 224);

    ctx.fillStyle = "#d9b06c";
    ctx.font = "bold 24px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(kicker.toUpperCase(), 640, 82);

    ctx.fillStyle = "#f7ecda";
    ctx.font = "bold 62px Georgia, serif";
    ctx.fillText(heading.toUpperCase(), 640, 165);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildMarbleFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const base = ctx.createLinearGradient(0, 0, 1024, 1024);
    base.addColorStop(0, "#211923");
    base.addColorStop(0.5, "#121017");
    base.addColorStop(1, "#241b20");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 1024, 1024);

    for (let i = 0; i < 22; i += 1) {
      const offset = i * 53 - 120;
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.bezierCurveTo(
        offset + 320,
        280,
        offset - 160,
        660,
        offset + 220,
        1024
      );
      ctx.strokeStyle =
        i % 4 === 0
          ? "rgba(197, 154, 96, 0.22)"
          : "rgba(220, 207, 204, 0.12)";
      ctx.lineWidth = i % 4 === 0 ? 3 : 2;
      ctx.stroke();
    }

    for (let i = 0; i < 8; i += 1) {
      const offset = i * 137 - 180;
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.bezierCurveTo(offset - 180, 300, offset + 240, 680, offset + 80, 1024);
      ctx.strokeStyle = "rgba(236, 222, 216, 0.08)";
      ctx.lineWidth = 9;
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function AnimatedFlowerStem({ index }: { index: number }) {
  const stemRef = useRef<THREE.Group>(null);
  const flowerColors = ["#d4a857", "#b94a5b", "#f0d7a2"];

  useFrame(({ clock }) => {
    if (!stemRef.current) return;
    const time = clock.elapsedTime * 1.4 + index * 1.8;
    stemRef.current.rotation.z = Math.sin(time) * 0.12;
    stemRef.current.rotation.x = Math.cos(time * 0.8) * 0.07;
  });

  return (
    <group ref={stemRef} position={[(index - 1) * 0.2, 0.43, 0]}>
      <mesh position={[0, 0.29, 0]}>
        <cylinderGeometry args={[0.018, 0.026, 0.58, 8]} />
        <meshStandardMaterial color="#557344" roughness={0.78} />
      </mesh>
      <mesh position={[-0.09, 0.2, 0]} rotation={[0, 0, 0.65]}>
        <sphereGeometry args={[0.11, 10, 8]} />
        <meshStandardMaterial color="#66864a" roughness={0.8} />
      </mesh>
      <mesh position={[0.09, 0.34, 0]} rotation={[0, 0, -0.65]}>
        <sphereGeometry args={[0.1, 10, 8]} />
        <meshStandardMaterial color="#789455" roughness={0.8} />
      </mesh>
      <group position={[0, 0.61, 0]}>
        {Array.from({ length: 5 }, (_, petal) => {
          const angle = (petal / 5) * Math.PI * 2;
          return (
            <mesh
              key={petal}
              position={[Math.cos(angle) * 0.09, Math.sin(angle) * 0.09, 0]}
              scale={[0.72, 1, 0.58]}
            >
              <sphereGeometry args={[0.075, 10, 8]} />
              <meshStandardMaterial
                color={flowerColors[index]}
                roughness={0.55}
                emissive={flowerColors[index]}
                emissiveIntensity={0.08}
              />
            </mesh>
          );
        })}
        <mesh position={[0, 0, 0.025]}>
          <sphereGeometry args={[0.045, 10, 8]} />
          <meshStandardMaterial color="#f4c95d" roughness={0.48} />
        </mesh>
      </group>
    </group>
  );
}

function AnimatedFlowerPot({
  position,
}: {
  position: [number, number, number];
}) {
  return (
    <group position={position} scale={0.85}>
      <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.38, 0.27, 0.48, 16]} />
        <meshStandardMaterial
          color="#742b31"
          roughness={0.56}
          metalness={0.12}
        />
      </mesh>
      <mesh position={[0, 0.47, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.36, 0.045, 8, 20]} />
        <meshStandardMaterial
          color="#d4a857"
          metalness={0.72}
          roughness={0.3}
        />
      </mesh>
      <mesh position={[0, 0.44, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.33, 16]} />
        <meshStandardMaterial color="#2a1c17" roughness={1} />
      </mesh>
      {[0, 1, 2].map((index) => (
        <AnimatedFlowerStem key={index} index={index} />
      ))}
    </group>
  );
}

function WallBanner({
  kicker,
  heading,
  position,
  rotationY = 0,
  width = 6.2,
}: {
  kicker: string;
  heading: string;
  position: [number, number, number];
  rotationY?: number;
  width?: number;
}) {
  const texture = useMemo(
    () => buildBannerTexture(kicker, heading),
    [kicker, heading]
  );

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0, -0.12]}>
        <boxGeometry args={[width + 0.22, 1.34, 0.22]} />
        <meshStandardMaterial color="#18121b" roughness={0.78} />
      </mesh>
      <mesh>
        <boxGeometry args={[width + 0.16, 1.28, 0.1]} />
        <meshStandardMaterial color="#c59a60" metalness={0.78} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0, 0.06]}>
        <planeGeometry args={[width, 1.12]} />
        <meshBasicMaterial map={texture} />
      </mesh>
    </group>
  );
}

function GalleryFrame3D({
  exhibit,
  highlighted,
  onSelect,
}: {
  exhibit: PlacedExhibit;
  highlighted: boolean;
  onSelect: (entry: HallOfFameEntry) => void;
}) {
  const { entry, position, rotationY } = exhibit;
  const fallbackTexture = useMemo(() => buildFallbackArtTexture(entry), [entry]);
  const plaqueTexture = useMemo(() => buildPlaqueTexture(entry), [entry]);
  const [photoTexture, setPhotoTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let disposed = false;
    let loadedTex: THREE.Texture | null = null;
    const url = resolveTextureUrl(entry.image_url);

    if (!url) {
      return () => {
        fallbackTexture.dispose();
      };
    }

    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (disposed) return;
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      loadedTex = tex;
      setPhotoTexture(tex);
    };
    img.onerror = () => {
      if (!disposed) setPhotoTexture(null);
    };
    img.src = url;

    return () => {
      disposed = true;
      loadedTex?.dispose();
      fallbackTexture.dispose();
    };
  }, [entry.image_url, fallbackTexture]);

  useEffect(() => {
    return () => {
      plaqueTexture.dispose();
    };
  }, [plaqueTexture]);

  const activeArtMap = photoTexture || fallbackTexture;

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(entry);
      }}
    >
      {/* Recessed Wall-Mount Pedestal Backing (anchors frame proud of corner columns) */}
      <mesh position={[0, 0, -0.15]}>
        <boxGeometry args={[3.36, 2.6, 0.18]} />
        <meshStandardMaterial color="#18121b" roughness={0.78} />
      </mesh>

      {/* Ornate Antique Gold Outer Frame */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[3.24, 2.48, 0.16]} />
        <meshStandardMaterial
          color={highlighted ? "#f2cc81" : "#c59a60"}
          metalness={0.82}
          roughness={0.24}
          emissive={highlighted ? "#a87424" : "#1c1205"}
          emissiveIntensity={highlighted ? 0.45 : 0.12}
        />
      </mesh>

      {/* Deep Burgundy Velvet Inner Mat */}
      <mesh position={[0, 0, 0.06]}>
        <boxGeometry args={[2.96, 2.2, 0.06]} />
        <meshStandardMaterial color="#3c0e15" roughness={0.85} />
      </mesh>

      {/* Framed Photo / Artwork Plane */}
      <mesh position={[0, 0, 0.1]}>
        <planeGeometry args={[2.72, 1.98]} />
        <meshStandardMaterial
          map={activeArtMap}
          roughness={0.42}
          metalness={0.05}
        />
      </mesh>

      {/* Overhead Brass Museum Picture Light Bar */}
      <group position={[0, 1.44, 0.34]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.045, 0.045, 1.45, 16]} />
          <meshStandardMaterial color="#d4a857" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[0, 0, -0.18]}>
          <boxGeometry args={[0.12, 0.06, 0.36]} />
          <meshStandardMaterial color="#c59a60" metalness={0.8} roughness={0.25} />
        </mesh>
        <pointLight
          position={[0, -0.18, 0.25]}
          color="#ffd894"
          intensity={highlighted ? 4.2 : 2.6}
          distance={6.5}
          decay={1.8}
        />
      </group>

      {/* Engraved Plaque Directly Below Frame */}
      <group position={[0, -1.78, 0.04]}>
        <mesh position={[0, 0, -0.15]}>
          <boxGeometry args={[2.84, 0.9, 0.22]} />
          <meshStandardMaterial color="#18121b" roughness={0.78} />
        </mesh>
        <mesh>
          <boxGeometry args={[2.76, 0.84, 0.08]} />
          <meshStandardMaterial
            color={highlighted ? "#e8c074" : "#b88f56"}
            metalness={0.78}
            roughness={0.28}
          />
        </mesh>
        <mesh position={[0, 0, 0.05]}>
          <planeGeometry args={[2.62, 0.74]} />
          <meshBasicMaterial map={plaqueTexture} />
        </mesh>
      </group>
    </group>
  );
}

function TheatreGates3D({
  phase,
  gateZ,
}: {
  phase: WorldPhase;
  gateZ: number;
}) {
  const leftDoorRef = useRef<THREE.Group>(null);
  const rightDoorRef = useRef<THREE.Group>(null);
  const crestLightRef = useRef<THREE.PointLight>(null);

  useFrame((_, rawDelta) => {
    const targetAngle = phase === "gate" ? 0 : 1.92;
    const delta = Math.min(rawDelta, 0.05);
    const speed = 1 - Math.exp(-2.4 * delta);
    if (leftDoorRef.current) {
      leftDoorRef.current.rotation.y = THREE.MathUtils.lerp(
        leftDoorRef.current.rotation.y,
        -targetAngle,
        speed
      );
    }
    if (rightDoorRef.current) {
      rightDoorRef.current.rotation.y = THREE.MathUtils.lerp(
        rightDoorRef.current.rotation.y,
        targetAngle,
        speed
      );
    }
    if (crestLightRef.current) {
      crestLightRef.current.intensity =
        phase === "gate" ? 5.5 : 8.5;
    }
  });

  const barOffsets = [-1.95, -1.5, -1.05, -0.6, -0.15];

  return (
    <group position={[0, 0, gateZ]}>
      {/* Left & Right Marble Gate Pillars */}
      <mesh position={[-3.05, 3.2, 0]}>
        <boxGeometry args={[0.9, 6.4, 0.9]} />
        <meshStandardMaterial color="#1d1820" roughness={0.6} />
      </mesh>
      <mesh position={[3.05, 3.2, 0]}>
        <boxGeometry args={[0.9, 6.4, 0.9]} />
        <meshStandardMaterial color="#1d1820" roughness={0.6} />
      </mesh>

      {/* Gold Arch Header Above Gate */}
      <mesh position={[0, 5.7, 0]}>
        <boxGeometry args={[7.1, 1.3, 0.85]} />
        <meshStandardMaterial color="#2a1118" roughness={0.55} />
      </mesh>
      <mesh position={[0, 5.05, 0.45]}>
        <boxGeometry args={[6.9, 0.14, 0.14]} />
        <meshStandardMaterial color="#d4a857" metalness={0.85} roughness={0.22} />
      </mesh>

      {/* Gate Lantern Glow */}
      <pointLight
        ref={crestLightRef}
        position={[0, 4.4, 1.6]}
        color="#ffd485"
        intensity={5.5}
        distance={14}
      />

      {/* Side Enclosure Walls Beside Gate */}
      <mesh position={[-7.5, 3.6, 0]}>
        <boxGeometry args={[8.2, 7.2, 0.5]} />
        <meshStandardMaterial color="#151118" roughness={0.85} />
      </mesh>
      <mesh position={[7.5, 3.6, 0]}>
        <boxGeometry args={[8.2, 7.2, 0.5]} />
        <meshStandardMaterial color="#151118" roughness={0.85} />
      </mesh>

      {/* LEFT SWINGING 3D GATE DOOR (Hinged at x = -2.6) */}
      <group ref={leftDoorRef} position={[-2.6, 0, 0]}>
        {/* Lower solid burgundy panel */}
        <mesh position={[1.3, 1.0, 0]}>
          <boxGeometry args={[2.56, 2.0, 0.14]} />
          <meshStandardMaterial color="#3c0e15" roughness={0.65} />
        </mesh>
        {/* Outer gold frame */}
        <mesh position={[1.3, 2.5, 0]}>
          <boxGeometry args={[2.58, 4.95, 0.08]} />
          <meshStandardMaterial
            color="#20191f"
            metalness={0.55}
            roughness={0.4}
            transparent
            opacity={0.35}
          />
        </mesh>
        <mesh position={[2.54, 2.5, 0]}>
          <boxGeometry args={[0.1, 4.95, 0.18]} />
          <meshStandardMaterial color="#d4a857" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[1.3, 4.95, 0]}>
          <boxGeometry args={[2.58, 0.12, 0.18]} />
          <meshStandardMaterial color="#d4a857" metalness={0.85} roughness={0.22} />
        </mesh>
        {barOffsets.map((bx, i) => (
          <mesh key={`lbar-${i}`} position={[2.4 + bx, 3.45, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 2.9, 12]} />
            <meshStandardMaterial color="#d4a857" metalness={0.86} roughness={0.22} />
          </mesh>
        ))}
      </group>

      {/* RIGHT SWINGING 3D GATE DOOR (Hinged at x = +2.6) */}
      <group ref={rightDoorRef} position={[2.6, 0, 0]}>
        <mesh position={[-1.3, 1.0, 0]}>
          <boxGeometry args={[2.56, 2.0, 0.14]} />
          <meshStandardMaterial color="#3c0e15" roughness={0.65} />
        </mesh>
        <mesh position={[-1.3, 2.5, 0]}>
          <boxGeometry args={[2.58, 4.95, 0.08]} />
          <meshStandardMaterial
            color="#20191f"
            metalness={0.55}
            roughness={0.4}
            transparent
            opacity={0.35}
          />
        </mesh>
        <mesh position={[-2.54, 2.5, 0]}>
          <boxGeometry args={[0.1, 4.95, 0.18]} />
          <meshStandardMaterial color="#d4a857" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[-1.3, 4.95, 0]}>
          <boxGeometry args={[2.58, 0.12, 0.18]} />
          <meshStandardMaterial color="#d4a857" metalness={0.85} roughness={0.22} />
        </mesh>
        {barOffsets.map((bx, i) => (
          <mesh key={`rbar-${i}`} position={[-2.4 - bx, 3.45, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 2.9, 12]} />
            <meshStandardMaterial color="#d4a857" metalness={0.86} roughness={0.22} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function MuseumArchitecture({
  roomWidth,
  roomDepth,
  sideRunnerPositions,
}: {
  roomWidth: number;
  roomDepth: number;
  sideRunnerPositions: number[];
}) {
  const halfW = roomWidth / 2;
  const halfD = roomDepth / 2;
  const wallHeight = 7.4;
  const marbleFloorTexture = useMemo(() => buildMarbleFloorTexture(), []);
  const centralRunnerLength = roomDepth + 9;
  const centralRunnerStart = 1.5 - centralRunnerLength / 2;
  const centralRunnerEnd = 1.5 + centralRunnerLength / 2;
  let borderCursor = centralRunnerStart;
  const centralBorderSegments: Array<{ center: number; length: number }> = [];
  for (const runnerZ of [...sideRunnerPositions].sort((a, b) => a - b)) {
    const gapStart = Math.max(centralRunnerStart, runnerZ - 1.7);
    const gapEnd = Math.min(centralRunnerEnd, runnerZ + 1.7);
    if (gapStart > borderCursor) {
      centralBorderSegments.push({
        center: (borderCursor + gapStart) / 2,
        length: gapStart - borderCursor,
      });
    }
    borderCursor = Math.max(borderCursor, gapEnd);
  }
  if (borderCursor < centralRunnerEnd) {
    centralBorderSegments.push({
      center: (borderCursor + centralRunnerEnd) / 2,
      length: centralRunnerEnd - borderCursor,
    });
  }

  // Keep architectural pillars only at the four hall corners, recessed behind the exhibit display plane
  const columnPositions: [number, number][] = [
    [-halfW + 0.14, -halfD + 0.14],
    [halfW - 0.14, -halfD + 0.14],
    [-halfW + 0.14, halfD - 0.55],
    [halfW - 0.14, halfD - 0.55],
  ];

  useEffect(() => {
    return () => marbleFloorTexture.dispose();
  }, [marbleFloorTexture]);

  return (
    <group>
      {/* Dark Marble Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[roomWidth + 4, roomDepth + 14]} />
        <meshStandardMaterial
          map={marbleFloorTexture}
          roughness={0.3}
          metalness={0.24}
        />
      </mesh>

      {/* Crimson Velvet Central Carpet Runner */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 1.5]}>
        <planeGeometry args={[3.4, roomDepth + 9]} />
        <meshStandardMaterial color="#6d1721" roughness={0.9} />
      </mesh>
      {/* Gold Carpet Borders, opened where the side branches join */}
      {[-1.74, 1.74].flatMap((x) =>
        centralBorderSegments.map((segment) => (
          <mesh
            key={`central-carpet-border-${x}-${segment.center}`}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[x, 0.014, segment.center]}
          >
            <planeGeometry args={[0.08, segment.length]} />
            <meshStandardMaterial
              color="#d4a857"
              metalness={0.8}
              roughness={0.25}
            />
          </mesh>
        ))
      )}

      {/* Perpendicular Carpet Branches Facing the Side-Wall Exhibits */}
      {sideRunnerPositions.flatMap((runnerZ) =>
        [-1, 1].map((side) => {
          const runnerWidth = 3.4;
          const runnerLength = halfW - 2.1;
          const runnerX = side * (1.7 + runnerLength / 2);
          const borderOffset = runnerWidth / 2 - 0.04;
          return (
            <group key={`side-runner-${side}-${runnerZ}`}>
              <mesh
                rotation={[-Math.PI / 2, 0, 0]}
                position={[runnerX, 0.013, runnerZ]}
              >
                <planeGeometry args={[runnerLength, runnerWidth]} />
                <meshStandardMaterial color="#6d1721" roughness={0.9} />
              </mesh>
              {[-1, 1].map((edge) => (
                <mesh
                  key={`side-runner-border-${side}-${runnerZ}-${edge}`}
                  rotation={[-Math.PI / 2, 0, 0]}
                  position={[runnerX, 0.015, runnerZ + edge * borderOffset]}
                >
                  <planeGeometry args={[runnerLength, 0.08]} />
                  <meshStandardMaterial
                    color="#d4a857"
                    metalness={0.8}
                    roughness={0.25}
                  />
                </mesh>
              ))}
            </group>
          );
        })
      )}

      {/* Flower Pots Flanking the Carpet Ends Beneath the Wall Displays */}
      {[-1, 1].map((side) => (
        <AnimatedFlowerPot
          key={`front-flower-pot-${side}`}
          position={[side * 2.35, 0, -halfD + 1.7]}
        />
      ))}
      {sideRunnerPositions.flatMap((runnerZ) =>
        [-1, 1].flatMap((side) =>
          [-1, 1].map((offset) => (
            <AnimatedFlowerPot
              key={`side-flower-pot-${side}-${runnerZ}-${offset}`}
              position={[side * (halfW - 1.2), 0, runnerZ + offset * 2.05]}
            />
          ))
        )
      )}

      {/* Ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, wallHeight, 0]}>
        <planeGeometry args={[roomWidth + 4, roomDepth + 12]} />
        <meshStandardMaterial color="#0b090f" roughness={0.92} />
      </mesh>

      {/* FRONT WALL (Main Stage Wall) */}
      <group position={[0, 0, -halfD]}>
        <mesh position={[0, wallHeight / 2, 0]}>
          <boxGeometry args={[roomWidth, wallHeight, 0.35]} />
          <meshStandardMaterial color="#15111a" roughness={0.82} />
        </mesh>
        {/* Burgundy Wainscoting + Gold Trim */}
        <mesh position={[0, 0.65, 0.2]}>
          <boxGeometry args={[roomWidth, 1.3, 0.08]} />
          <meshStandardMaterial color="#4f121b" roughness={0.78} />
        </mesh>
        <mesh position={[0, 1.32, 0.24]}>
          <boxGeometry args={[roomWidth, 0.1, 0.08]} />
          <meshStandardMaterial color="#d4a857" metalness={0.82} roughness={0.25} />
        </mesh>
      </group>

      {/* LEFT WALL */}
      <group position={[-halfW, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, wallHeight / 2, 0]}>
          <boxGeometry args={[roomDepth, wallHeight, 0.35]} />
          <meshStandardMaterial color="#141019" roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.65, 0.2]}>
          <boxGeometry args={[roomDepth, 1.3, 0.08]} />
          <meshStandardMaterial color="#4f121b" roughness={0.78} />
        </mesh>
        <mesh position={[0, 1.32, 0.24]}>
          <boxGeometry args={[roomDepth, 0.1, 0.08]} />
          <meshStandardMaterial color="#d4a857" metalness={0.82} roughness={0.25} />
        </mesh>
      </group>

      {/* RIGHT WALL */}
      <group position={[halfW, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, wallHeight / 2, 0]}>
          <boxGeometry args={[roomDepth, wallHeight, 0.35]} />
          <meshStandardMaterial color="#141019" roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.65, 0.2]}>
          <boxGeometry args={[roomDepth, 1.3, 0.08]} />
          <meshStandardMaterial color="#4f121b" roughness={0.78} />
        </mesh>
        <mesh position={[0, 1.32, 0.24]}>
          <boxGeometry args={[roomDepth, 0.1, 0.08]} />
          <meshStandardMaterial color="#d4a857" metalness={0.82} roughness={0.25} />
        </mesh>
      </group>

      {/* Architectural Corner Columns with Ivory Shaft & Gold Capitals (recessed behind exhibits) */}
      {columnPositions.map(([cx, cz], idx) => (
        <group key={`col-${idx}`} position={[cx, 0, cz]}>
          <mesh position={[0, 0.3, 0]}>
            <boxGeometry args={[0.56, 0.6, 0.56]} />
            <meshStandardMaterial color="#c59a60" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 3.65, 0]}>
            <cylinderGeometry args={[0.21, 0.24, 6.2, 20]} />
            <meshStandardMaterial color="#e8dcc8" roughness={0.55} />
          </mesh>
          <mesh position={[0, 6.9, 0]}>
            <boxGeometry args={[0.6, 0.5, 0.6]} />
            <meshStandardMaterial color="#c59a60" metalness={0.75} roughness={0.28} />
          </mesh>
        </group>
      ))}

      {/* Warm Central Overhead Gallery Chandeliers / Lights */}
      {[-halfD * 0.45, 0, halfD * 0.45].map((lz, idx) => (
        <group key={`chandelier-${idx}`} position={[0, 6.65, lz]}>
          <mesh>
            <cylinderGeometry args={[0.9, 0.25, 0.35, 16]} />
            <meshStandardMaterial
              color="#d4a857"
              metalness={0.85}
              roughness={0.2}
              emissive="#8a5a18"
              emissiveIntensity={0.45}
            />
          </mesh>
          <pointLight
            position={[0, -0.5, 0]}
            color="#ffe0a3"
            intensity={12}
            distance={20}
            decay={1.5}
          />
        </group>
      ))}
    </group>
  );
}

function PlayerRig({
  phase,
  modalOpen,
  roomWidth,
  roomDepth,
  exhibits,
  onGateOpened,
  onExitWorld,
  onFocusedChange,
  onSelectEntry,
  keysRef,
}: {
  phase: WorldPhase;
  modalOpen: boolean;
  roomWidth: number;
  roomDepth: number;
  exhibits: PlacedExhibit[];
  onGateOpened: () => void;
  onExitWorld: () => void;
  onFocusedChange: (entry: HallOfFameEntry | null) => void;
  onSelectEntry: (entry: HallOfFameEntry) => void;
  keysRef: { current: Set<string> };
}) {
  const gl = useThree((s) => s.gl);
  const yawRef = useRef(0);
  const pitchRef = useRef(0.04);
  const posRef = useRef(new THREE.Vector3(0, 1.75, 16.2));
  const velocityRef = useRef(new THREE.Vector3());
  const bobPhaseRef = useRef(0);
  const draggingRef = useRef(false);
  const lastDragRef = useRef<{ x: number; y: number } | null>(null);
  const openingProgressRef = useRef(0);
  const openedNotifiedRef = useRef(false);
  const needsGateResetRef = useRef(true);
  const focusedIdRef = useRef<string | null>(null);
  const pointerLockedRef = useRef(false);
  const suppressLockExitRef = useRef(false);
  const gateZ = roomDepth / 2;

  const focusedExhibitRef = useRef<HallOfFameEntry | null>(null);

  // Reset movement refs when phase changes
  useEffect(() => {
    if (phase === "gate") {
      needsGateResetRef.current = true;
      yawRef.current = 0;
      pitchRef.current = 0.04;
      posRef.current.set(0, 1.75, gateZ + 6.2);
      openingProgressRef.current = 0;
      openedNotifiedRef.current = false;
      velocityRef.current.set(0, 0, 0);
    } else if (phase === "opening") {
      openingProgressRef.current = 0;
      openedNotifiedRef.current = false;
    }
  }, [phase, gateZ]);

  // Keyboard, PointerLock, & Drag Controls
  useEffect(() => {
    const dom = gl.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "escape") {
        if (phase === "room" || phase === "opening") {
          e.preventDefault();
          if (document.pointerLockElement) {
            document.exitPointerLock();
          }
          onExitWorld();
        }
        return;
      }

      if (phase !== "room" || modalOpen) return;

      if (k === " " || k === "f") {
        if (focusedExhibitRef.current) {
          e.preventDefault();
          if (document.pointerLockElement) {
            suppressLockExitRef.current = true;
            document.exitPointerLock();
          }
          onSelectEntry(focusedExhibitRef.current);
        }
        return;
      }

      if (
        [
          "w",
          "a",
          "s",
          "d",
          "q",
          "e",
          "arrowup",
          "arrowdown",
          "arrowleft",
          "arrowright",
        ].includes(k)
      ) {
        e.preventDefault();
        keysRef.current.add(k);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    const onBlur = () => {
      keysRef.current.clear();
      draggingRef.current = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (phase !== "room" || modalOpen) return;
      if (document.pointerLockElement === dom) {
        yawRef.current -= e.movementX * 0.0024;
        pitchRef.current = THREE.MathUtils.clamp(
          pitchRef.current - e.movementY * 0.0021,
          -1.1,
          1.1
        );
      } else if (draggingRef.current && lastDragRef.current) {
        const dx = e.clientX - lastDragRef.current.x;
        const dy = e.clientY - lastDragRef.current.y;
        lastDragRef.current = { x: e.clientX, y: e.clientY };
        yawRef.current += dx * 0.0045;
        pitchRef.current = THREE.MathUtils.clamp(
          pitchRef.current + dy * 0.0035,
          -1.1,
          1.1
        );
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (phase !== "room" || modalOpen) return;
      draggingRef.current = true;
      lastDragRef.current = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = () => {
      draggingRef.current = false;
      lastDragRef.current = null;
    };

    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === dom;
      if (pointerLockedRef.current && !locked && phase === "room") {
        pointerLockedRef.current = false;
        if (suppressLockExitRef.current) {
          suppressLockExitRef.current = false;
          return;
        }
        if (!modalOpen) {
          onExitWorld();
        }
        return;
      }
      pointerLockedRef.current = locked;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pointermove", onPointerMove);
    dom.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointerup", onPointerUp);
    document.addEventListener("pointerlockchange", onPointerLockChange);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pointermove", onPointerMove);
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("pointerlockchange", onPointerLockChange);
    };
  }, [gl, phase, modalOpen, onExitWorld, onSelectEntry, keysRef]);

  useFrame((state, rawDelta) => {
    const cam = state.camera;
    const delta = Math.min(rawDelta, 0.05);

    if (needsGateResetRef.current && phase === "gate") {
      needsGateResetRef.current = false;
      cam.rotation.order = "YXZ";
      cam.position.copy(posRef.current);
      cam.rotation.set(pitchRef.current, yawRef.current, 0, "YXZ");
    }

    if (phase === "gate") {
      // Gentle idle breathing outside the closed golden gates
      const t = performance.now() * 0.0007;
      posRef.current.set(
        Math.sin(t) * 0.25,
        1.78 + Math.cos(t * 1.4) * 0.04,
        gateZ + 6.2
      );
      cam.position.copy(posRef.current);
      cam.rotation.set(0.04, Math.sin(t) * -0.02, 0, "YXZ");
      return;
    }

    if (phase === "opening") {
      // Smoothly walk through the opening 3D double gates into the center hall
      openingProgressRef.current = Math.min(
        1,
        openingProgressRef.current + delta * 0.52
      );
      const ease = 1 - Math.pow(1 - openingProgressRef.current, 3);
      const startZ = gateZ + 6.2;
      const targetZ = Math.max(2.5, gateZ - 3.6);
      posRef.current.set(
        THREE.MathUtils.lerp(posRef.current.x, 0, delta * 4),
        1.74 + Math.sin(ease * Math.PI * 5) * 0.03,
        THREE.MathUtils.lerp(startZ, targetZ, ease)
      );
      yawRef.current = THREE.MathUtils.lerp(yawRef.current, 0, delta * 4);
      pitchRef.current = THREE.MathUtils.lerp(pitchRef.current, 0.03, delta * 4);
      cam.position.copy(posRef.current);
      cam.rotation.set(pitchRef.current, yawRef.current, 0, "YXZ");

      if (openingProgressRef.current >= 1 && !openedNotifiedRef.current) {
        openedNotifiedRef.current = true;
        onGateOpened();
      }
      return;
    }

    // ROOM EXPLORATION (WASD + 360 rotation)
    const keys = keysRef.current;

    if (!modalOpen) {
      const turnSpeed = 1.95;
      if (keys.has("arrowleft") || keys.has("q")) yawRef.current += turnSpeed * delta;
      if (keys.has("arrowright") || keys.has("e")) yawRef.current -= turnSpeed * delta;
      if (keys.has("arrowup")) {
        pitchRef.current = THREE.MathUtils.clamp(
          pitchRef.current + 1.2 * delta,
          -1.1,
          1.1
        );
      }
      if (keys.has("arrowdown")) {
        pitchRef.current = THREE.MathUtils.clamp(
          pitchRef.current - 1.2 * delta,
          -1.1,
          1.1
        );
      }

      const yaw = yawRef.current;
      const forwardX = -Math.sin(yaw);
      const forwardZ = -Math.cos(yaw);
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);

      let moveX = 0;
      let moveZ = 0;
      if (keys.has("w")) {
        moveX += forwardX;
        moveZ += forwardZ;
      }
      if (keys.has("s")) {
        moveX -= forwardX;
        moveZ -= forwardZ;
      }
      if (keys.has("a")) {
        moveX -= rightX;
        moveZ -= rightZ;
      }
      if (keys.has("d")) {
        moveX += rightX;
        moveZ += rightZ;
      }

      const moveLen = Math.hypot(moveX, moveZ);
      const walkSpeed = 6.2;
      const targetVx = moveLen > 0 ? (moveX / moveLen) * walkSpeed : 0;
      const targetVz = moveLen > 0 ? (moveZ / moveLen) * walkSpeed : 0;

      velocityRef.current.x = THREE.MathUtils.lerp(
        velocityRef.current.x,
        targetVx,
        Math.min(1, delta * 10)
      );
      velocityRef.current.z = THREE.MathUtils.lerp(
        velocityRef.current.z,
        targetVz,
        Math.min(1, delta * 10)
      );

      posRef.current.x += velocityRef.current.x * delta;
      posRef.current.z += velocityRef.current.z * delta;

      // Room wall collision bounds
      const maxX = roomWidth / 2 - 1.45;
      const minZ = -roomDepth / 2 + 1.45;
      const maxZ = roomDepth / 2 - 1.0;
      posRef.current.x = THREE.MathUtils.clamp(posRef.current.x, -maxX, maxX);
      posRef.current.z = THREE.MathUtils.clamp(posRef.current.z, minZ, maxZ);

      const speedMag = Math.hypot(velocityRef.current.x, velocityRef.current.z);
      if (speedMag > 0.35) {
        bobPhaseRef.current += delta * 9.5;
      }
      const bobOffset = speedMag > 0.35 ? Math.sin(bobPhaseRef.current) * 0.032 : 0;
      posRef.current.y = THREE.MathUtils.lerp(
        posRef.current.y,
        1.74 + bobOffset,
        Math.min(1, delta * 12)
      );
    }

    cam.position.copy(posRef.current);
    cam.rotation.set(pitchRef.current, yawRef.current, 0, "YXZ");

    // Proximity & gaze detection for exhibit plaque HUD
    const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(cam.rotation);
    let bestExhibit: HallOfFameEntry | null = null;
    let bestScore = -Infinity;

    for (const ex of exhibits) {
      const toEx = new THREE.Vector3(
        ex.position[0] - posRef.current.x,
        ex.position[1] - posRef.current.y,
        ex.position[2] - posRef.current.z
      );
      const dist = toEx.length();
      if (dist > 7.5) continue;
      toEx.normalize();
      const align = lookDir.dot(toEx);
      if (align < 0.62) continue;
      const score = align * 4 - dist * 0.35;
      if (score > bestScore) {
        bestScore = score;
        bestExhibit = ex.entry;
      }
    }

    const nextId = bestExhibit?.id ?? null;
    if (nextId !== focusedIdRef.current) {
      focusedIdRef.current = nextId;
      focusedExhibitRef.current = bestExhibit;
      onFocusedChange(bestExhibit);
    }
  });

  return null;
}

export default function HallOfFame3DWorld({
  entries,
  phase,
  onGateOpened,
  onExitWorld,
  onSelectEntry,
  modalOpen,
}: HallOfFame3DWorldProps) {
  const [focusedEntry, setFocusedEntry] = useState<HallOfFameEntry | null>(
    null
  );
  const [pointerLocked, setPointerLocked] = useState(false);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const movementKeysRef = useRef(new Set<string>());

  useEffect(() => {
    const syncLock = () => {
      setPointerLocked(Boolean(document.pointerLockElement));
    };
    document.addEventListener("pointerlockchange", syncLock);
    return () => document.removeEventListener("pointerlockchange", syncLock);
  }, []);

  // Distribute entries cleanly across the 3 walls: Front (0), Left (1), Right (2)
  const { exhibits, roomWidth, roomDepth, sideRunnerPositions } = useMemo(() => {
    const front = entries.filter((_, i) => i % 3 === 0);
    const left = entries.filter((_, i) => i % 3 === 1);
    const right = entries.filter((_, i) => i % 3 === 2);

    const spacing = 4.3;
    const width = Math.max(18, front.length * spacing + 5.2);
    const maxSide = Math.max(left.length, right.length, 2);
    const depth = Math.max(20, maxSide * spacing + 6.5);
    const sideRunnerPositions = Array.from(
      new Set([
        ...left.map((_, idx) => (idx - (left.length - 1) / 2) * spacing - 0.8),
        ...right.map((_, idx) => (idx - (right.length - 1) / 2) * spacing - 0.8),
      ])
    );

    const placed: PlacedExhibit[] = [];
    const halfW = width / 2;
    const halfD = depth / 2;

    front.forEach((entry, idx) => {
      const offset = (idx - (front.length - 1) / 2) * spacing;
      placed.push({
        entry,
        position: [offset, 3.35, -halfD + 0.4],
        rotationY: 0,
        wallName: "Main Stage Wall",
      });
    });

    left.forEach((entry, idx) => {
      const offset = (idx - (left.length - 1) / 2) * spacing;
      placed.push({
        entry,
        position: [-halfW + 0.4, 3.35, offset - 0.8],
        rotationY: Math.PI / 2,
        wallName: "Left Wing Wall",
      });
    });

    right.forEach((entry, idx) => {
      const offset = (idx - (right.length - 1) / 2) * spacing;
      placed.push({
        entry,
        position: [halfW - 0.4, 3.35, offset - 0.8],
        rotationY: -Math.PI / 2,
        wallName: "Right Wing Wall",
      });
    });

    return {
      exhibits: placed,
      roomWidth: width,
      roomDepth: depth,
      sideRunnerPositions,
    };
  }, [entries]);

  function activateMouseLook() {
    if (phase !== "room" || modalOpen) return;
    const canvas = canvasWrapRef.current?.querySelector("canvas");
    if (canvas && !document.pointerLockElement) {
      canvas.requestPointerLock?.();
    }
  }

  return (
    <div
      ref={canvasWrapRef}
      className="relative h-full w-full select-none overflow-hidden rounded-2xl border border-[#C59A60]/35 bg-[#09080c] shadow-[0_25px_90px_rgba(0,0,0,0.75)]"
    >
      <Canvas
        shadows
        dpr={[1, 1.25]}
        camera={{ fov: 62, near: 0.1, far: 90, position: [0, 1.75, 16] }}
        style={{ touchAction: "none" }}
      >
        <color attach="background" args={["#09080d"]} />
        <fog attach="fog" args={["#09080d", 16, 52]} />

        <ambientLight intensity={0.42} color="#ffebd2" />
        <hemisphereLight args={["#f7d99c", "#3a1017", 0.55]} />

        {phase !== "opening" && (
          <Sparkles
            count={140}
            scale={[roomWidth, 6.5, roomDepth + 6]}
            position={[0, 3.2, 0]}
            size={2.4}
            speed={0.22}
            color="#ffd58a"
          />
        )}

        <MuseumArchitecture
          roomWidth={roomWidth}
          roomDepth={roomDepth}
          sideRunnerPositions={sideRunnerPositions}
        />
        <TheatreGates3D phase={phase} gateZ={roomDepth / 2} />

        {/* Wall Header Plaques */}
        <WallBanner
          kicker="ENTERACT · NIT DURGAPUR"
          heading="Main Stage Hall of Fame"
          position={[0, 6.05, -roomDepth / 2 + 0.4]}
          width={7.4}
        />
        <WallBanner
          kicker="LEFT GALLERY WING"
          heading="Street & Stage Legacy"
          position={[-roomWidth / 2 + 0.4, 6.05, -0.8]}
          rotationY={Math.PI / 2}
          width={6.4}
        />
        <WallBanner
          kicker="RIGHT GALLERY WING"
          heading="Honors & Productions"
          position={[roomWidth / 2 - 0.4, 6.05, -0.8]}
          rotationY={-Math.PI / 2}
          width={6.4}
        />

        {/* Framed 3D Exhibits Across Front, Left, and Right Walls */}
        {exhibits.map((ex) => (
          <GalleryFrame3D
            key={ex.entry.id}
            exhibit={ex}
            highlighted={focusedEntry?.id === ex.entry.id}
            onSelect={onSelectEntry}
          />
        ))}

        <PlayerRig
          phase={phase}
          modalOpen={modalOpen}
          keysRef={movementKeysRef}
          roomWidth={roomWidth}
          roomDepth={roomDepth}
          exhibits={exhibits}
          onGateOpened={onGateOpened}
          onExitWorld={onExitWorld}
          onFocusedChange={setFocusedEntry}
          onSelectEntry={onSelectEntry}
        />
      </Canvas>

      {phase === "room" && !modalOpen && (
        <div
          aria-label="Touch movement controls"
          className="pointer-events-none absolute bottom-5 left-5 z-10 grid grid-cols-3 gap-1 sm:hidden"
        >
          {["", "w", "", "a", "", "d", "", "s", ""].map(
            (key, index) =>
              key ? (
                <button
                  key={key}
                  type="button"
                  aria-label={
                    key === "w"
                      ? "Move forward"
                      : key === "s"
                        ? "Move backward"
                        : key === "a"
                          ? "Move left"
                          : "Move right"
                  }
                  className="pointer-events-auto h-11 w-11 touch-none rounded-lg border border-[#C59A60]/55 bg-black/75 text-xl font-bold text-[#F1E7D8] shadow-md backdrop-blur"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    event.currentTarget.setPointerCapture(event.pointerId);
                    movementKeysRef.current.add(key);
                  }}
                  onPointerUp={() => movementKeysRef.current.delete(key)}
                  onPointerCancel={() => movementKeysRef.current.delete(key)}
                  onLostPointerCapture={() => movementKeysRef.current.delete(key)}
                >
                  {{ w: "↑", a: "←", s: "↓", d: "→" }[key]}
                </button>
              ) : (
                <span key={`empty-${index}`} className="h-11 w-11" />
              )
          )}
        </div>
      )}

      {/* Center Crosshair When Inside Room */}
      {phase === "room" && !modalOpen && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
        >
          <div
            className={`h-2.5 w-2.5 rounded-full border transition-all duration-150 ${
              focusedEntry
                ? "scale-150 border-[#ffd58a] bg-[#ffd58a]/70 shadow-[0_0_14px_rgba(255,213,138,0.9)]"
                : "border-[#F1E7D8]/60 bg-white/25"
            }`}
          />
        </div>
      )}

      {/* Top Exploration HUD */}
      {phase === "room" && (
        <div className="pointer-events-none absolute top-0 right-0 left-0 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-b from-black/80 via-black/40 to-transparent px-5 py-4">
          <div>
            <p className="font-display text-lg font-bold uppercase tracking-[0.12em] text-[#F1E7D8]">
              ENTERACT Hall of Fame
            </p>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 text-[11px]">
            <span className="rounded-lg border border-[#C59A60]/30 bg-black/70 px-3 py-1.5 text-[#F1E7D8]/90">
              <strong className="text-[#C59A60]">W A S D</strong> Walk
            </span>
            <span className="rounded-lg border border-[#C59A60]/30 bg-black/70 px-3 py-1.5 text-[#F1E7D8]/90">
              <strong className="text-[#C59A60]">Arrows / Q E / Drag</strong> Turn
            </span>
            {!pointerLocked && (
              <button
                type="button"
                onClick={activateMouseLook}
                className="rounded-lg border border-[#C59A60]/60 bg-[#72252B]/85 px-3 py-1.5 font-semibold text-[#F1E7D8] transition hover:bg-[#8c2c34]"
              >
                🎯 Enable 360° Mouse Look
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (document.pointerLockElement) {
                  document.exitPointerLock();
                }
                onExitWorld();
              }}
              className="rounded-lg border border-rose-400/40 bg-black/80 px-3.5 py-1.5 font-bold uppercase tracking-wider text-rose-200 transition hover:bg-rose-950/60"
            >
              ESC · Exit 3D
            </button>
          </div>
        </div>
      )}

      {/* Focused Exhibit Floating Plaque Bar */}
      {phase === "room" && focusedEntry && !modalOpen && (
        <div className="pointer-events-auto absolute right-5 bottom-36 left-5 mx-auto flex max-w-2xl flex-col justify-between gap-3 rounded-2xl border border-[#C59A60]/50 bg-[#130e14]/92 p-4 shadow-2xl backdrop-blur-md sm:bottom-5 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#C59A60]">
              {focusedEntry.year} · {focusedEntry.position} ·{" "}
              {focusedEntry.place}
            </p>
            <h3 className="mt-1 truncate font-display text-xl font-bold text-[#F1E7D8]">
              {focusedEntry.title}
            </h3>
            {focusedEntry.description && (
              <p className="mt-1 line-clamp-1 text-xs text-[#A7A09A]">
                {focusedEntry.description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              if (document.pointerLockElement) {
                document.exitPointerLock();
              }
              onSelectEntry(focusedEntry);
            }}
            className="shrink-0 rounded-full bg-[#72252B] px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#F1E7D8] ring-1 ring-[#C59A60]/50 hover:bg-[#8a2d34]"
          >
            Inspect (Space)
          </button>
        </div>
      )}
    </div>
  );
}
