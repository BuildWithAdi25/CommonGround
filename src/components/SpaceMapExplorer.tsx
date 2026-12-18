"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Users,
} from "lucide-react";
import { OpenSpace } from "@/lib/types";
import { formatMoney } from "@/lib/plansData";
import { getSpaceImage } from "@/lib/spaceVisuals";

export interface SpaceMapExplorerProps {
  spaces: OpenSpace[];
  selectedCity: string | null;
  onSelectCity: (city: string | null) => void;
  onCheckIn: (spaceId: string) => void;
  activeSpaceId?: string;
  onSelectSpace?: (id: string) => void;
}

interface CityCluster {
  city: string;
  country: string;
  lat: number;
  lng: number;
  count: number;
  occupancy: number;
  capacity: number;
  spaces: OpenSpace[];
}

interface ProjectedPin {
  space: OpenSpace;
  x: number;
  y: number;
  rawX: number;
  rawY: number;
}

const SVG_W = 900;
const SVG_H = 480;

function geoToWorld(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng + 180) / 360) * SVG_W;
  const y = ((90 - lat) / 180) * SVG_H;
  return { x, y };
}

const CONTINENT_PATHS: string[] = [
  // North America
  "M 78,66 Q 145,48 218,56 L 288,78 Q 308,105 282,135 L 254,158 Q 232,188 212,202 L 185,204 Q 160,178 140,145 L 105,108 Z",
  // South America
  "M 232,226 Q 275,232 308,262 L 328,298 Q 320,342 296,376 L 268,424 Q 248,412 244,368 L 234,296 Z",
  // UK & Ireland
  "M 412,92 L 424,86 L 428,104 L 414,108 Z",
  // Europe
  "M 432,80 Q 478,62 522,74 L 538,102 Q 522,134 488,140 L 444,142 Q 422,128 428,106 Z",
  // Africa
  "M 426,156 Q 478,144 522,162 L 564,208 Q 556,262 536,304 L 496,362 Q 466,342 456,292 L 440,236 Q 408,208 416,178 Z",
  // Asia + Arabian Peninsula + India + SE Asia
  "M 526,74 Q 645,58 758,72 L 826,108 Q 814,148 784,176 L 742,212 Q 710,224 688,224 L 656,264 Q 638,242 624,224 L 584,204 Q 560,210 546,184 L 522,132 Z",
  // Japan arc
  "M 792,128 Q 812,122 818,146 L 796,164 Q 786,146 792,128 Z",
  // Maritime SE Asia / Singapore
  "M 696,236 Q 724,230 748,252 L 704,260 Z",
  // Australia
  "M 744,306 Q 798,292 842,318 L 856,356 Q 832,388 792,392 L 746,376 Q 730,342 744,306 Z",
];

// Organic topographic terrain contour splines for editorial elevation backdrop
const MAP_TOPO_CURVES: string[] = [
  "M -20 95 C 160 40, 290 150, 470 90 C 650 30, 760 135, 930 75",
  "M -20 165 C 180 115, 310 215, 495 160 C 670 105, 780 205, 930 150",
  "M -20 245 C 155 195, 325 295, 510 235 C 685 180, 790 275, 930 220",
  "M -20 330 C 170 280, 340 375, 520 315 C 695 260, 785 355, 930 305",
  "M -20 415 C 185 370, 355 445, 535 395 C 705 350, 800 430, 930 385",
];

const CITY_TOPO_RINGS: string[] = [
  "M 235 120 C 315 55, 525 48, 635 105 C 745 162, 765 290, 675 365 C 585 440, 335 435, 225 360 C 135 298, 155 185, 235 120 Z",
  "M 290 152 C 352 102, 502 98, 592 142 C 678 186, 692 280, 622 336 C 552 392, 368 388, 282 332 C 212 286, 228 202, 290 152 Z",
  "M 345 182 C 392 145, 488 142, 552 175 C 614 208, 622 272, 572 310 C 522 348, 398 345, 338 306 C 288 274, 298 218, 345 182 Z",
  "M 398 210 C 428 188, 482 186, 518 206 C 554 226, 558 262, 528 284 C 498 306, 428 304, 394 282 C 366 264, 368 232, 398 210 Z",
];

function occupancyColor(occupancy: number, capacity: number): string {
  const ratio = capacity > 0 ? occupancy / capacity : 0;
  if (ratio >= 0.85) return "#7A0404";
  if (ratio >= 0.6) return "#F2A341";
  return "#457B8C";
}

function formatLat(lat: number, decimals = 2): string {
  return `${Math.abs(lat).toFixed(decimals)}°${lat >= 0 ? "N" : "S"}`;
}

function formatLng(lng: number, decimals = 2): string {
  return `${Math.abs(lng).toFixed(decimals)}°${lng >= 0 ? "E" : "W"}`;
}

interface PlacedCluster {
  cluster: CityCluster;
  x: number;
  y: number;
  rawX: number;
  rawY: number;
}

function separateCityClusters(clusters: CityCluster[]): PlacedCluster[] {
  const placed: PlacedCluster[] = clusters.map((cluster) => {
    const pt = geoToWorld(cluster.lat, cluster.lng);
    return {
      cluster,
      x: pt.x,
      y: pt.y,
      rawX: pt.x,
      rawY: pt.y,
    };
  });

  const minW = 104;
  const minH = 44;

  for (let iter = 0; iter < 30; iter++) {
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const nx = dx / minW;
        const ny = dy / minH;
        const normDist = Math.hypot(nx, ny);
        if (normDist < 1) {
          if (normDist < 0.001) {
            const angle = ((i * 1.7 + j + 0.5) * 2.39996) % (Math.PI * 2);
            dx = Math.cos(angle) * minW * 0.5;
            dy = Math.sin(angle) * minH * 0.5;
          }
          const pushFactor = (1 - normDist) * 0.55;
          const pushX = (dx === 0 ? 12 : dx) * pushFactor;
          const pushY = (dy === 0 ? 12 : dy) * pushFactor;
          a.x = Math.max(60, Math.min(SVG_W - 60, a.x - pushX));
          a.y = Math.max(36, Math.min(SVG_H - 46, a.y - pushY));
          b.x = Math.max(60, Math.min(SVG_W - 60, b.x + pushX));
          b.y = Math.max(36, Math.min(SVG_H - 46, b.y + pushY));
        }
      }
    }
  }

  return placed;
}

function separateNearbyPins(
  items: { space: OpenSpace; x: number; y: number }[],
  minDist = 42
): ProjectedPin[] {
  const placed: ProjectedPin[] = items.map((item) => ({
    space: item.space,
    x: item.x,
    y: item.y,
    rawX: item.x,
    rawY: item.y,
  }));

  for (let iter = 0; iter < 18; iter++) {
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist < minDist) {
          if (dist < 0.001) {
            const angle = ((i + j + 1) * 2.39996) % (Math.PI * 2);
            dx = Math.cos(angle);
            dy = Math.sin(angle);
          } else {
            dx /= dist;
            dy /= dist;
          }
          const push = (minDist - dist) * 0.52;
          a.x = Math.max(54, Math.min(SVG_W - 54, a.x - dx * push));
          a.y = Math.max(48, Math.min(SVG_H - 48, a.y - dy * push));
          b.x = Math.max(54, Math.min(SVG_W - 54, b.x + dx * push));
          b.y = Math.max(48, Math.min(SVG_H - 48, b.y + dy * push));
        }
      }
    }
  }

  return placed;
}

export function SpaceMapExplorer({
  spaces,
  selectedCity,
  onSelectCity,
  onCheckIn,
  activeSpaceId,
  onSelectSpace,
}: SpaceMapExplorerProps) {
  const [internalActiveId, setInternalActiveId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{
    x: number;
    y: number;
    panX: number;
    panY: number;
  } | null>(null);

  const cityClusters = useMemo<CityCluster[]>(() => {
    const map = new Map<string, OpenSpace[]>();
    for (const s of spaces) {
      const list = map.get(s.city) ?? [];
      list.push(s);
      map.set(s.city, list);
    }

    const clusters: CityCluster[] = [];
    for (const [city, list] of map.entries()) {
      const count = list.length;
      const lat =
        list.reduce((acc, s) => acc + (s.coordinates?.lat ?? 0), 0) / count;
      const lng =
        list.reduce((acc, s) => acc + (s.coordinates?.lng ?? 0), 0) / count;
      const occupancy = list.reduce(
        (acc, s) => acc + (s.currentOccupancy ?? 0),
        0
      );
      const capacity = list.reduce((acc, s) => acc + (s.capacity ?? 100), 0);
      clusters.push({
        city,
        country: list[0]?.country ?? "",
        lat,
        lng,
        count,
        occupancy,
        capacity,
        spaces: list,
      });
    }
    return clusters.sort((a, b) => b.count - a.count);
  }, [spaces]);

  const placedClusters = useMemo(
    () => separateCityClusters(cityClusters),
    [cityClusters]
  );

  const citySpaces = useMemo(
    () => (selectedCity ? spaces.filter((s) => s.city === selectedCity) : []),
    [spaces, selectedCity]
  );

  const cityBounds = useMemo(() => {
    if (citySpaces.length === 0) {
      return { minLat: 0, maxLat: 1, minLng: 0, maxLng: 1, avgLat: 0 };
    }
    const lats = citySpaces.map((s) => s.coordinates?.lat ?? 0);
    const lngs = citySpaces.map((s) => s.coordinates?.lng ?? 0);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latSpan = Math.max(0.035, maxLat - minLat);
    const lngSpan = Math.max(0.045, maxLng - minLng);
    const padLat = latSpan * 0.28;
    const padLng = lngSpan * 0.28;
    return {
      minLat: minLat - padLat,
      maxLat: maxLat + padLat,
      minLng: minLng - padLng,
      maxLng: maxLng + padLng,
      avgLat: (minLat + maxLat) / 2,
    };
  }, [citySpaces]);

  const projectedPins = useMemo<ProjectedPin[]>(() => {
    if (!selectedCity || citySpaces.length === 0) return [];
    const latRange = Math.max(0.001, cityBounds.maxLat - cityBounds.minLat);
    const lngRange = Math.max(0.001, cityBounds.maxLng - cityBounds.minLng);
    const marginX = 90;
    const marginY = 70;
    const usableW = SVG_W - marginX * 2;
    const usableH = SVG_H - marginY * 2;

    const raw = citySpaces.map((space) => {
      const lat = space.coordinates?.lat ?? cityBounds.avgLat;
      const lng = space.coordinates?.lng ?? cityBounds.minLng;
      const nx = (lng - cityBounds.minLng) / lngRange;
      const ny = 1 - (lat - cityBounds.minLat) / latRange;
      return {
        space,
        x: marginX + nx * usableW,
        y: marginY + ny * usableH,
      };
    });

    return separateNearbyPins(raw, 44);
  }, [selectedCity, citySpaces, cityBounds]);

  const resolvedActiveSpace = useMemo(() => {
    if (!selectedCity || citySpaces.length === 0) return null;
    const targetId = activeSpaceId ?? internalActiveId;
    return (
      citySpaces.find((s) => s.id === targetId) ?? citySpaces[0] ?? null
    );
  }, [selectedCity, citySpaces, activeSpaceId, internalActiveId]);

  const handleSelectCity = (city: string | null) => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setInternalActiveId(null);
    onSelectCity(city);
  };

  const handleSelectSpace = (id: string) => {
    setInternalActiveId(id);
    onSelectSpace?.(id);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!selectedCity) return;
    if ((e.target as HTMLElement).closest("[data-map-pin='true']")) return;
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: Math.max(-240, Math.min(240, dragStartRef.current.panX + dx)),
      y: Math.max(-160, Math.min(160, dragStartRef.current.panY + dy)),
    });
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  const activeImageSrc = resolvedActiveSpace
    ? getSpaceImage(resolvedActiveSpace)
    : null;

  return (
    <div className="bg-[var(--cg-surface)] border-2 border-[var(--cg-ink)] overflow-hidden min-w-0">
      {/* Map Header Bar */}
      <div className="bg-[var(--cg-ink)] text-[var(--cg-cream)] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--cg-coral)]/50">
        <div className="flex items-center gap-3 flex-wrap min-w-0">
          {selectedCity ? (
            <button
              type="button"
              onClick={() => handleSelectCity(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--cg-coral)] text-[var(--cg-ink)] text-xs font-mono font-semibold uppercase cursor-pointer hover:bg-[var(--cg-cream)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> All Cities
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[var(--cg-crimson)] text-[var(--cg-cream)] text-xs font-mono uppercase border border-white/15">
              <Compass className="w-3.5 h-3.5 text-[var(--cg-coral)]" /> Global
              Atlas
            </span>
          )}

          <div className="min-w-0">
            <h3 className="font-display text-xl sm:text-2xl leading-none tracking-tight">
              {selectedCity
                ? `${selectedCity.toUpperCase()} LIVE MAP`
                : "GLOBAL CITY CLUSTERS"}
            </h3>
            <p className="text-[11px] font-mono text-[var(--cg-cream)]/75 mt-0.5">
              {selectedCity
                ? `${citySpaces.length} verified spaces · Drag to pan or select any pin`
                : `${cityClusters.length} cities · ${spaces.length} spaces · Click a city cluster to inspect`}
            </p>
          </div>
        </div>

        {/* Pan/Zoom Controls for City Detail View */}
        {selectedCity && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))
              }
              aria-label="Zoom out"
              className="p-1.5 bg-white/10 hover:bg-white/20 text-[var(--cg-cream)] cursor-pointer border border-white/15"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-mono">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() =>
                setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))
              }
              aria-label="Zoom in"
              className="p-1.5 bg-white/10 hover:bg-white/20 text-[var(--cg-cream)] cursor-pointer border border-white/15"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="Reset map view"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white/10 hover:bg-white/20 text-[11px] font-mono cursor-pointer border border-white/15"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>
        )}
      </div>

      {/* Main Map + Inspector Grid */}
      <div className="grid lg:grid-cols-12 min-w-0">
        {/* Interactive SVG Canvas */}
        <div
          className={`relative bg-[#111111] text-[var(--cg-cream)] min-w-0 ${
            selectedCity ? "lg:col-span-8" : "lg:col-span-12"
          }`}
        >
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            role="img"
            aria-label={
              selectedCity
                ? `Interactive coordinate map of ${selectedCity} open spaces`
                : "Global map of CommonGround city clusters"
            }
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className={`w-full h-[300px] sm:h-[440px] lg:h-[460px] select-none block ${
              selectedCity
                ? dragging
                  ? "cursor-grabbing"
                  : "cursor-grab"
                : "cursor-default"
            }`}
          >
            <defs>
              <pattern
                id="cg-map-grid"
                width="45"
                height="45"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 45 0 L 0 0 0 45"
                  fill="none"
                  stroke="rgba(245, 236, 224, 0.06)"
                  strokeWidth="1"
                />
              </pattern>
            </defs>

            {/* Editorial Obsidian + Topographic Backdrop */}
            <rect width={SVG_W} height={SVG_H} fill="#111111" />
            <rect width={SVG_W} height={SVG_H} fill="url(#cg-map-grid)" />

            {/* Flowing Organic Topographic Contour Splines */}
            <g
              fill="none"
              stroke="rgba(245, 236, 224, 0.09)"
              strokeWidth="1.15"
            >
              {MAP_TOPO_CURVES.map((d, idx) => (
                <path key={`topo-curve-${idx}`} d={d} />
              ))}
            </g>

            {!selectedCity ? (
              /* ── GLOBAL CITY CLUSTERS VIEW ── */
              <g>
                {/* Equator & Prime Meridian Reference Lines */}
                <line
                  x1={0}
                  y1={SVG_H / 2}
                  x2={SVG_W}
                  y2={SVG_H / 2}
                  stroke="rgba(242, 84, 45, 0.24)"
                  strokeDasharray="4 4"
                />
                <line
                  x1={SVG_W / 2}
                  y1={0}
                  x2={SVG_W / 2}
                  y2={SVG_H}
                  stroke="rgba(242, 84, 45, 0.24)"
                  strokeDasharray="4 4"
                />

                {/* Stylized Landmasses */}
                {CONTINENT_PATHS.map((d, idx) => (
                  <path
                    key={idx}
                    d={d}
                    fill="#211917"
                    stroke="rgba(245, 236, 224, 0.18)"
                    strokeWidth="1"
                  />
                ))}

                {/* Cluster anchor tethers when separated */}
                {placedClusters.map(({ cluster, x, y, rawX, rawY }) => {
                  const shifted = Math.hypot(x - rawX, y - rawY) > 3;
                  if (!shifted) return null;
                  return (
                    <g key={`cluster-tether-${cluster.city}`}>
                      <circle
                        cx={rawX}
                        cy={rawY}
                        r="2.5"
                        fill="#F2A341"
                        fillOpacity="0.85"
                      />
                      <line
                        x1={rawX}
                        y1={rawY}
                        x2={x}
                        y2={y}
                        stroke="rgba(242, 163, 65, 0.55)"
                        strokeDasharray="2 2"
                      />
                    </g>
                  );
                })}

                {/* City Cluster Pins */}
                {placedClusters.map(({ cluster, x, y }) => {
                  const ratio =
                    cluster.capacity > 0
                      ? Math.round((cluster.occupancy / cluster.capacity) * 100)
                      : 0;
                  const fill = occupancyColor(
                    cluster.occupancy,
                    cluster.capacity
                  );
                  const labelText = `${cluster.city} · ${ratio}%`;
                  const pillWidth = Math.max(84, labelText.length * 6.2 + 12);
                  return (
                    <g
                      key={cluster.city}
                      data-map-pin="true"
                      transform={`translate(${x}, ${y})`}
                      onClick={() => handleSelectCity(cluster.city)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelectCity(cluster.city);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      aria-label={`Explore ${cluster.city}: ${cluster.count} spaces, ${cluster.occupancy} active visitors`}
                      className="cursor-pointer group"
                    >
                      <circle
                        r="22"
                        fill={fill}
                        fillOpacity="0.24"
                        className="animate-pulse"
                      />
                      <circle
                        r="14"
                        fill={fill}
                        stroke="#F5ECE0"
                        strokeWidth="1.75"
                      />
                      <text
                        textAnchor="middle"
                        dy="4"
                        fill="#FAF4EC"
                        fontSize="11"
                        fontWeight="700"
                        fontFamily="monospace"
                      >
                        {cluster.count}
                      </text>
                      <g transform="translate(0, 24)">
                        <rect
                          x={-pillWidth / 2}
                          y="-9"
                          width={pillWidth}
                          height="18"
                          fill="#111111"
                          fillOpacity="0.92"
                          stroke="rgba(245,236,224,0.3)"
                          strokeWidth="0.85"
                        />
                        <text
                          textAnchor="middle"
                          dy="3.5"
                          fill="#F5ECE0"
                          fontSize="9.5"
                          fontFamily="monospace"
                        >
                          {labelText}
                        </text>
                      </g>
                    </g>
                  );
                })}
              </g>
            ) : (
              /* ── CITY DETAIL BOUNDED PROJECTION VIEW ── */
              <g
                transform={`translate(${SVG_W / 2 + pan.x}, ${SVG_H / 2 + pan.y}) scale(${zoom}) translate(${-SVG_W / 2}, ${-SVG_H / 2})`}
              >
                {/* Organic Topographic Elevation Contour Rings */}
                <g fill="none">
                  {CITY_TOPO_RINGS.map((d, idx) => (
                    <path
                      key={`city-topo-${idx}`}
                      d={d}
                      stroke={
                        idx % 2 === 0
                          ? "rgba(245, 236, 224, 0.13)"
                          : "rgba(242, 84, 45, 0.22)"
                      }
                      strokeWidth={idx === 0 ? "1.1" : "1.25"}
                      strokeDasharray={idx === 0 ? "6 4" : undefined}
                    />
                  ))}
                </g>

                {/* Crosshair Axis */}
                <line
                  x1={60}
                  y1={SVG_H / 2}
                  x2={SVG_W - 60}
                  y2={SVG_H / 2}
                  stroke="rgba(245, 236, 224, 0.1)"
                />
                <line
                  x1={SVG_W / 2}
                  y1={40}
                  x2={SVG_W / 2}
                  y2={SVG_H - 40}
                  stroke="rgba(245, 236, 224, 0.1)"
                />

                {/* Tether lines if pin was collision-shifted */}
                {projectedPins.map((pin) => {
                  const shifted =
                    Math.hypot(pin.x - pin.rawX, pin.y - pin.rawY) > 2;
                  if (!shifted) return null;
                  return (
                    <line
                      key={`tether-${pin.space.id}`}
                      x1={pin.rawX}
                      y1={pin.rawY}
                      x2={pin.x}
                      y2={pin.y}
                      stroke="rgba(242, 163, 65, 0.45)"
                      strokeDasharray="2 2"
                    />
                  );
                })}

                {/* Space Markers */}
                {projectedPins.map((pin, idx) => {
                  const { space, x, y } = pin;
                  const isActive = resolvedActiveSpace?.id === space.id;
                  const fill = occupancyColor(
                    space.currentOccupancy,
                    space.capacity
                  );
                  const pct = Math.min(
                    100,
                    Math.round(
                      (space.currentOccupancy / Math.max(1, space.capacity)) *
                        100
                    )
                  );
                  return (
                    <g
                      key={space.id}
                      data-map-pin="true"
                      transform={`translate(${x}, ${y})`}
                      onClick={() => handleSelectSpace(space.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelectSpace(space.id);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      aria-label={`${space.name}: ${space.currentOccupancy} of ${space.capacity} visitors`}
                      className="cursor-pointer"
                    >
                      <circle
                        r={isActive ? 26 : 19}
                        fill={isActive ? "#F2542D" : fill}
                        fillOpacity={isActive ? 0.35 : 0.24}
                        className="animate-pulse"
                      />
                      <circle
                        r={isActive ? 15 : 12}
                        fill={isActive ? "#F2542D" : fill}
                        stroke={isActive ? "#FAF4EC" : "#111111"}
                        strokeWidth={isActive ? 2.5 : 1.5}
                      />
                      <text
                        textAnchor="middle"
                        dy="4"
                        fill={isActive ? "#111111" : "#FAF4EC"}
                        fontSize="10"
                        fontWeight="700"
                        fontFamily="monospace"
                      >
                        {idx + 1}
                      </text>

                      <g transform="translate(0, 24)">
                        <rect
                          x="-74"
                          y="-9"
                          width="148"
                          height="19"
                          fill={isActive ? "#F2542D" : "#111111"}
                          fillOpacity="0.94"
                          stroke={
                            isActive ? "#FAF4EC" : "rgba(245,236,224,0.32)"
                          }
                          strokeWidth="0.9"
                        />
                        <text
                          textAnchor="middle"
                          dy="3.5"
                          fill={isActive ? "#111111" : "#F5ECE0"}
                          fontSize="9.5"
                          fontWeight={isActive ? "700" : "500"}
                          fontFamily="monospace"
                        >
                          {space.name.length > 18
                            ? `${space.name.slice(0, 17)}…`
                            : space.name}{" "}
                          · {pct}%
                        </text>
                      </g>
                    </g>
                  );
                })}
              </g>
            )}
          </svg>

          {/* Editorial Legend Strip */}
          <div className="px-4 py-2.5 bg-[#191412] border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--cg-cream)]/85">
            <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#457B8C] border border-white/30" />{" "}
                Calm (&lt;60%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F2A341] border border-white/30" />{" "}
                Moderate (60–84%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#7A0404] border border-white/30" />{" "}
                Busy (85%+)
              </span>
            </div>
            {selectedCity && (
              <span className="text-[10px] sm:text-[11px] text-[var(--cg-cream)]/70">
                Bounds: {formatLat(cityBounds.minLat)}–
                {formatLat(cityBounds.maxLat)},{" "}
                {formatLng(cityBounds.minLng)}–{formatLng(cityBounds.maxLng)}
              </span>
            )}
          </div>
        </div>

        {/* City Detail Inspector Drawer */}
        {selectedCity && (
          <aside className="lg:col-span-4 bg-[var(--cg-cream)] border-t-2 lg:border-t-0 lg:border-l-2 border-[var(--cg-ink)] p-5 flex flex-col justify-between gap-5 min-w-0">
            {resolvedActiveSpace ? (
              <div className="space-y-4 min-w-0">
                {/* Crisp Visual Strip */}
                {activeImageSrc && (
                  <div className="relative h-28 w-full border-[1.5px] border-[var(--cg-ink)] overflow-hidden bg-[var(--cg-ink)]">
                    <Image
                      src={activeImageSrc}
                      alt={resolvedActiveSpace.name}
                      fill
                      loading="eager"
                      unoptimized={
                        activeImageSrc.startsWith("data:") ||
                        activeImageSrc.startsWith("blob:")
                      }
                      sizes="(max-width: 1024px) 100vw, 33vw"
                      className="object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#111111]/80 via-transparent to-transparent"
                    />
                    <span className="absolute bottom-2 left-2.5 z-10 px-2 py-0.5 bg-[#111111]/85 text-[var(--cg-coral)] text-[10px] font-mono uppercase">
                      {resolvedActiveSpace.category} ·{" "}
                      {resolvedActiveSpace.accessType}
                    </span>
                  </div>
                )}

                <div className="flex items-start justify-between gap-2 border-b border-[var(--cg-border)] pb-3">
                  <div className="min-w-0">
                    <h4 className="font-display text-2xl text-[var(--cg-ink)] leading-tight break-words">
                      {resolvedActiveSpace.name}
                    </h4>
                    <p className="text-xs text-[var(--cg-muted)] flex items-center gap-1 mt-1">
                      <MapPin className="w-3 h-3 shrink-0 text-[var(--cg-crimson)]" />
                      <span className="truncate">
                        {resolvedActiveSpace.locality},{" "}
                        {resolvedActiveSpace.city}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Live Occupancy Readout */}
                <div className="bg-[var(--cg-surface)] border-[1.5px] border-[var(--cg-ink)] p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--cg-ink)]">
                      <Users className="w-3.5 h-3.5 text-[var(--cg-teal)]" />
                      {resolvedActiveSpace.currentOccupancy} /{" "}
                      {resolvedActiveSpace.capacity} visitors
                    </span>
                    <span className="text-[var(--cg-muted)]">
                      {Math.min(
                        100,
                        Math.round(
                          (resolvedActiveSpace.currentOccupancy /
                            Math.max(1, resolvedActiveSpace.capacity)) *
                            100
                        )
                      )}
                      %
                    </span>
                  </div>
                  <div className="h-2 w-full bg-black/10">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (resolvedActiveSpace.currentOccupancy /
                              Math.max(1, resolvedActiveSpace.capacity)) *
                              100
                          )
                        )}%`,
                        backgroundColor: occupancyColor(
                          resolvedActiveSpace.currentOccupancy,
                          resolvedActiveSpace.capacity
                        ),
                      }}
                    />
                  </div>
                  <p className="text-[10px] font-mono text-[var(--cg-muted)]">
                    Coords:{" "}
                    {formatLat(resolvedActiveSpace.coordinates.lat, 4)},{" "}
                    {formatLng(resolvedActiveSpace.coordinates.lng, 4)}
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs border-y border-[var(--cg-border)] py-2.5">
                  <span className="text-[var(--cg-muted)]">
                    Access &amp; Fee
                  </span>
                  <span className="font-mono font-semibold text-[var(--cg-ink)]">
                    {resolvedActiveSpace.pricing?.isFreeEntry
                      ? "Free Entry"
                      : resolvedActiveSpace.pricing?.dayPassPrice > 0
                        ? `${formatMoney(
                            resolvedActiveSpace.pricing.dayPassPrice,
                            resolvedActiveSpace.pricing.currency
                          )} pass`
                        : `${formatMoney(
                            resolvedActiveSpace.pricing.baseSlotPrice,
                            resolvedActiveSpace.pricing.currency
                          )} slot`}
                  </span>
                </div>

                <p className="text-xs text-[var(--cg-muted)] leading-relaxed line-clamp-3">
                  {resolvedActiveSpace.description}
                </p>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onCheckIn(resolvedActiveSpace.id)}
                    className="py-2.5 px-3 bg-[var(--cg-teal)] text-[var(--cg-cream)] border-[1.5px] border-[var(--cg-ink)] text-xs font-mono font-semibold uppercase hover:brightness-95 transition-[filter] cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Check In
                    (+1)
                  </button>
                  <Link
                    href={`/spaces/${resolvedActiveSpace.id}`}
                    className="group py-2.5 px-3 bg-[var(--cg-crimson)] text-[var(--cg-cream)] border-[1.5px] border-[var(--cg-ink)] font-display text-base tracking-wide text-center hover:bg-[var(--cg-coral)] hover:text-[var(--cg-ink)] transition-colors inline-flex items-center justify-center gap-1"
                  >
                    <span>VIEW SPACE</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>

                {/* Quick Space Switcher within City */}
                {citySpaces.length > 1 && (
                  <div className="pt-3 border-t border-[var(--cg-border)] space-y-1.5">
                    <span className="block text-[10px] font-mono uppercase text-[var(--cg-muted)]">
                      Venues in {selectedCity}
                    </span>
                    <div className="max-h-36 overflow-y-auto space-y-1">
                      {citySpaces.map((s, idx) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => handleSelectSpace(s.id)}
                          className={`w-full text-left px-2.5 py-1.5 text-xs flex items-center justify-between border cursor-pointer transition-colors ${
                            s.id === resolvedActiveSpace.id
                              ? "bg-[var(--cg-ink)] text-[var(--cg-cream)] border-[var(--cg-ink)]"
                              : "bg-[var(--cg-surface)] text-[var(--cg-ink)] border-[var(--cg-border)] hover:border-[var(--cg-ink)]"
                          }`}
                        >
                          <span className="truncate">
                            {idx + 1}. {s.name}
                          </span>
                          <span className="font-mono text-[10px] opacity-80 shrink-0 ml-2">
                            {s.currentOccupancy}/{s.capacity}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-[var(--cg-muted)]">
                No spaces match the active filters in {selectedCity}.
              </p>
            )}
          </aside>
        )}
      </div>

      {/* Quick Global City Strip when in Global Atlas view */}
      {!selectedCity && cityClusters.length > 0 && (
        <div className="bg-[var(--cg-cream)] px-4 sm:px-6 py-3 border-t-[1.5px] border-[var(--cg-ink)] flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono uppercase text-[var(--cg-muted)] mr-1">
            Jump to city:
          </span>
          {cityClusters.map((c) => (
            <button
              key={c.city}
              type="button"
              onClick={() => handleSelectCity(c.city)}
              className="px-2.5 py-1 text-xs font-mono bg-[var(--cg-surface)] border border-[var(--cg-ink)]/30 hover:border-[var(--cg-crimson)] hover:bg-[var(--cg-crimson)] hover:text-[var(--cg-cream)] transition-colors cursor-pointer"
            >
              {c.city} ({c.count})
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
