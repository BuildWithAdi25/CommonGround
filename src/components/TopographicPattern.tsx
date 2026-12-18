import React from "react";

export type TopographicVariant = "vermilion" | "obsidian" | "crimson" | "cream";

export interface TopographicPatternProps {
  variant: TopographicVariant;
  className?: string;
}

const VARIANT_STYLES: Record<
  TopographicVariant,
  { stroke: string; opacity: number }
> = {
  vermilion: { stroke: "#590202", opacity: 0.18 },
  obsidian: { stroke: "#F5ECE0", opacity: 0.13 },
  crimson: { stroke: "#F2542D", opacity: 0.16 },
  cream: { stroke: "#111111", opacity: 0.065 },
};

const CONTOUR_PATHS: string[] = [
  // Primary sweeping topographic terrain lines (flowing vertically with organic ridge deflections)
  "M 40 -40 C 85 160, 12 360, 58 560 C 98 740, 28 890, 62 1040",
  "M 105 -40 C 155 170, 72 350, 126 545 C 172 715, 88 895, 132 1040",
  "M 172 -40 C 228 180, 136 345, 198 530 C 254 695, 152 890, 204 1040",
  "M 244 -40 C 308 185, 208 330, 282 515 C 344 670, 224 880, 276 1040",
  "M 322 -40 C 388 180, 290 315, 378 495 C 446 635, 304 865, 352 1040",
  "M 404 -40 C 468 170, 382 300, 480 475 C 556 610, 392 840, 434 1040",
  "M 490 -40 C 546 155, 474 285, 580 455 C 668 595, 488 820, 522 1040",
  "M 578 -40 C 626 140, 572 275, 674 440 C 760 580, 590 795, 618 1040",
  "M 664 -40 C 708 130, 668 265, 760 428 C 842 570, 686 780, 712 1040",
  "M 748 -40 C 790 130, 756 270, 838 424 C 912 565, 774 785, 804 1040",
  "M 830 -40 C 870 140, 836 285, 912 435 C 976 565, 856 800, 892 1040",
  "M 910 -40 C 950 155, 912 310, 982 460 C 1038 585, 934 815, 976 1040",
  "M 988 -40 C 1028 170, 988 335, 1052 488 C 1102 610, 1012 835, 1056 1040",
  "M 1064 -40 C 1102 185, 1060 360, 1118 518 C 1164 645, 1086 855, 1130 1040",
  "M 1140 -40 C 1176 195, 1132 385, 1184 548 C 1222 675, 1158 875, 1198 1040",
  // Concentric inner elevation saddles (matching ridge loops in reference footage)
  "M 455 310 C 520 260, 610 285, 650 365 C 690 445, 635 555, 555 585 C 475 615, 415 540, 410 455 C 405 385, 418 338, 455 310 Z",
  "M 488 352 C 534 318, 594 338, 618 394 C 642 450, 604 522, 548 540 C 492 558, 454 504, 452 444 C 450 398, 462 370, 488 352 Z",
  "M 518 392 C 546 372, 580 385, 592 418 C 604 452, 582 492, 548 502 C 516 512, 494 480, 494 444 C 494 416, 502 404, 518 392 Z",
];

export function TopographicPattern({
  variant,
  className = "",
}: TopographicPatternProps): React.JSX.Element {
  const { stroke, opacity } = VARIANT_STYLES[variant];

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute inset-0 overflow-hidden ${className}`}
    >
      <svg
        viewBox="0 0 1200 1000"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full"
      >
        <g
          fill="none"
          stroke={stroke}
          strokeOpacity={opacity}
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {CONTOUR_PATHS.map((d, idx) => (
            <path key={idx} d={d} vectorEffect="non-scaling-stroke" />
          ))}
        </g>
      </svg>
    </div>
  );
}
