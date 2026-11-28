import React from "react";

// Technical drawings of the light blueprint design: grey line work with
// dimension lines in millimetres. Each comes in a "full" form with dimensions
// for large panels and a "thumb" form, bolder and without dimensions, for
// cards and pickers.

// Colours come from the tokens in globals.css. They are set through style,
// because CSS variables are not reliable in SVG presentation attributes such
// as stroke="…".
const LINE: React.CSSProperties = { stroke: "var(--bp-drawing)" };
const TEXT: React.CSSProperties = { fill: "var(--bp-drawing)" };
const MONO = "IBM Plex Mono, monospace";

interface BlueprintProps {
  variant?: "full" | "thumb";
  className?: string;
  // Given, the drawing is announced as an image; otherwise it is decoration.
  title?: string;
}

const a11y = (title?: string) =>
  title ? { role: "img" as const, "aria-label": title } : { "aria-hidden": true as const };

const CAR_BODY =
  "M60 170 L60 148 Q62 132 80 128 L170 118 Q195 114 225 108 L270 82 Q282 74 302 72 L410 72 Q430 73 445 82 L500 112 L565 118 Q580 120 582 135 L582 160 Q580 170 568 170 L510 170 A42 42 0 0 0 426 170 L216 170 A42 42 0 0 0 132 170 Z";
const CAR_WINDOWS =
  "M282 84 L302 78 L350 78 L350 112 L256 112 Z M358 78 L408 78 Q422 79 432 86 L456 112 L358 112 Z";

/** A saloon from the side: length, wheelbase and height. */
export const CarSide: React.FC<BlueprintProps> = ({ variant = "full", className, title }) => {
  if (variant === "thumb") {
    return (
      <svg viewBox="40 60 560 160" className={className} {...a11y(title)}>
        <g fill="none" style={LINE} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round">
          <path d={CAR_BODY} />
          <circle cx={174} cy={170} r={34} />
          <circle cx={468} cy={170} r={34} />
          <path d={CAR_WINDOWS} />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 640 260" className={className} {...a11y(title)}>
      <g fill="none" style={LINE} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round">
        <path d={CAR_BODY} />
        <circle cx={174} cy={170} r={34} />
        <circle cx={174} cy={170} r={21} />
        <circle cx={174} cy={170} r={6} />
        <circle cx={468} cy={170} r={34} />
        <circle cx={468} cy={170} r={21} />
        <circle cx={468} cy={170} r={6} />
        <path d={CAR_WINDOWS} />
        <path d="M252 116 L252 160 M355 116 L355 162 M300 128 L318 128 M392 128 L410 128 M68 136 L92 132 M570 128 L580 128 M226 112 L500 114" />
      </g>
      <path d="M174 64 L174 216 M468 64 L468 216" fill="none" style={LINE} strokeWidth={1} strokeDasharray="6 5" />
      <path d="M24 204 L616 204" fill="none" style={LINE} strokeWidth={1} />
      <g fill="none" style={LINE} strokeWidth={1} strokeLinecap="round">
        <path d="M60 36 L582 36 M60 26 L60 64 M582 26 L582 64 M60 36 L70 32 M60 36 L70 40 M582 36 L572 32 M582 36 L572 40" />
        <path d="M174 228 L468 228 M468 228 L458 224 M468 228 L458 232 M174 228 L184 224 M174 228 L184 232" />
        <path d="M612 72 L612 204 M602 72 L622 72 M602 204 L622 204 M612 72 L608 82 M612 72 L616 82 M612 204 L608 194 M612 204 L616 194" />
      </g>
      <g style={TEXT} fontFamily={MONO} fontSize={13} fontWeight={500} textAnchor="middle">
        <text x={321} y={28}>4 690</text>
        <text x={321} y={250}>2 790</text>
        <text x={630} y={142} transform="rotate(-90 630 138)">1 450</text>
      </g>
    </svg>
  );
};

/** A saloon from above: length and width. */
export const CarTop: React.FC<BlueprintProps> = ({ className, title }) => (
  <svg viewBox="0 0 640 300" className={className} {...a11y(title)}>
    <g fill="none" style={LINE} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round">
      <path d="M80 110 Q80 72 128 68 L500 68 Q566 72 580 120 L580 200 Q566 248 500 252 L128 252 Q80 248 80 210 Z" />
      <rect x={220} y={86} width={250} height={148} rx={44} />
      <path d="M440 92 Q462 160 440 228 M252 94 Q236 160 252 226" />
      <rect x={282} y={102} width={130} height={116} rx={16} />
      <path d="M480 86 Q540 92 556 120 M480 234 Q540 228 556 200 M100 100 Q130 92 180 90 M100 220 Q130 228 180 230" />
      <path d="M430 68 L446 54 L462 54 L456 68 M430 252 L446 266 L462 266 L456 252" />
      <rect x={130} y={50} width={74} height={22} rx={6} />
      <rect x={130} y={248} width={74} height={22} rx={6} />
      <rect x={452} y={50} width={74} height={22} rx={6} />
      <rect x={452} y={248} width={74} height={22} rx={6} />
    </g>
    <path d="M40 160 L620 160" fill="none" style={LINE} strokeWidth={1} strokeDasharray="10 6" />
    <g fill="none" style={LINE} strokeWidth={1} strokeLinecap="round">
      <path d="M80 28 L580 28 M80 18 L80 60 M580 18 L580 60 M80 28 L90 24 M80 28 L90 32 M580 28 L570 24 M580 28 L570 32" />
      <path d="M604 68 L604 252 M594 68 L614 68 M594 252 L614 252 M604 68 L600 78 M604 68 L608 78 M604 252 L600 242 M604 252 L608 242" />
    </g>
    <g style={TEXT} fontFamily={MONO} fontSize={13} fontWeight={500} textAnchor="middle">
      <text x={330} y={20}>4 690</text>
      <text x={626} y={164} transform="rotate(-90 626 160)">1 820</text>
    </g>
  </svg>
);

/** A saloon from the front: width and height. */
export const CarFront: React.FC<BlueprintProps> = ({ className, title }) => (
  <svg viewBox="0 0 400 300" className={className} {...a11y(title)}>
    <g fill="none" style={LINE} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round">
      <path d="M60 220 L60 168 Q62 138 92 130 L118 84 Q128 66 154 64 L246 64 Q272 66 282 84 L308 130 Q338 138 340 168 L340 220 Z" />
      <path d="M128 126 L150 80 L250 80 L272 126 Z" />
      <rect x={78} y={146} width={60} height={22} rx={6} />
      <rect x={262} y={146} width={60} height={22} rx={6} />
      <rect x={152} y={152} width={96} height={34} rx={6} />
      <path d="M160 162 L240 162 M160 170 L240 170 M160 178 L240 178 M60 196 L340 196" />
      <path d="M96 118 L70 112 L70 128 L94 128 M304 118 L330 112 L330 128 L306 128" />
      <rect x={72} y={216} width={50} height={40} rx={8} />
      <rect x={278} y={216} width={50} height={40} rx={8} />
      <rect x={176} y={202} width={48} height={12} rx={3} />
    </g>
    <path d="M200 40 L200 274" fill="none" style={LINE} strokeWidth={1} strokeDasharray="8 6" />
    <path d="M24 256 L376 256" fill="none" style={LINE} strokeWidth={1} />
    <g fill="none" style={LINE} strokeWidth={1} strokeLinecap="round">
      <path d="M60 278 L340 278 M60 268 L60 288 M340 268 L340 288 M60 278 L70 274 M60 278 L70 282 M340 278 L330 274 M340 278 L330 282" />
      <path d="M370 64 L370 256 M360 64 L380 64 M360 256 L380 256 M370 64 L366 74 M370 64 L374 74 M370 256 L366 246 M370 256 L374 246" />
    </g>
    <g style={TEXT} fontFamily={MONO} fontSize={13} fontWeight={500} textAnchor="middle">
      <text x={200} y={298}>1 820</text>
      <text x={390} y={164} transform="rotate(-90 390 160)">1 450</text>
    </g>
  </svg>
);

// Spokes and tread of a wheel centred at (200, 160) with a 120 px tyre.
const SPOKES =
  "M214.1 140.6 L241.1 103.4 M222.8 167.4 L266.6 181.6 M200 184 L200 230 M177.2 167.4 L133.4 181.6 M185.9 140.6 L158.9 103.4";
const TREAD =
  "M320 160 L308 160 M303.9 220 L293.5 214 M260 263.9 L254 253.5 M200 280 L200 268 M140 263.9 L146 253.5 M96.1 220 L106.5 214 M80 160 L92 160 M96.1 100 L106.5 106 M140 56.1 L146 66.5 M200 40 L200 52 M260 56.1 L254 66.5 M303.9 100 L293.5 106";

/** A 205/55 R16 wheel: the tyre's outer diameter is 632 mm. */
export const Wheel: React.FC<BlueprintProps> = ({ variant = "full", className, title }) => {
  if (variant === "thumb") {
    return (
      <svg viewBox="75 35 250 250" className={className} {...a11y(title)}>
        <g fill="none" style={LINE} strokeWidth={7}>
          <circle cx={200} cy={160} r={120} />
          <circle cx={200} cy={160} r={76} />
          <circle cx={200} cy={160} r={24} />
          <path d={SPOKES} />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 400 320" className={className} {...a11y(title)}>
      <g fill="none" style={LINE} strokeWidth={1.75} strokeLinecap="round">
        <circle cx={200} cy={160} r={120} />
        <circle cx={200} cy={160} r={108} />
        <circle cx={200} cy={160} r={80} />
        <circle cx={200} cy={160} r={70} />
        <circle cx={200} cy={160} r={24} />
        <circle cx={200} cy={120} r={5} />
        <circle cx={238} cy={147.6} r={5} />
        <circle cx={223.5} cy={192.4} r={5} />
        <circle cx={176.5} cy={192.4} r={5} />
        <circle cx={162} cy={147.6} r={5} />
        <path d={SPOKES} />
        <path d={TREAD} />
      </g>
      <path d="M60 160 L340 160 M200 20 L200 300" fill="none" style={LINE} strokeWidth={1} strokeDasharray="8 6" />
      <g fill="none" style={LINE} strokeWidth={1} strokeLinecap="round">
        <path d="M80 306 L320 306 M80 296 L80 316 M320 296 L320 316 M80 306 L90 302 M80 306 L90 310 M320 306 L310 302 M320 306 L310 310" />
        <path d="M256 108 L310 54 L360 54" />
      </g>
      <g style={TEXT} fontFamily={MONO} fontSize={13} fontWeight={500}>
        <text x={200} y={300} textAnchor="middle">Ø 632</text>
        <text x={314} y={48}>R16</text>
      </g>
    </svg>
  );
};

/** The 404 drawing: the rear wheel is missing, drawn dashed in orange. */
export const CarMissingWheel: React.FC<BlueprintProps> = ({ className, title }) => (
  <svg viewBox="0 0 640 270" className={className} {...a11y(title)}>
    <g fill="none" style={LINE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">
      <path d={CAR_BODY} />
      <circle cx={174} cy={170} r={34} />
      <circle cx={174} cy={170} r={21} />
      <circle cx={174} cy={170} r={6} />
      <path d={`${CAR_WINDOWS} M252 116 L252 160 M355 116 L355 162`} />
    </g>
    <circle cx={468} cy={170} r={34} fill="none" style={{ stroke: "var(--orange)" }} strokeWidth={2.5} strokeDasharray="8 7" />
    <path d="M24 204 L616 204" fill="none" style={LINE} strokeWidth={1} />
    <path
      d="M174 236 L468 236 M174 226 L174 246 M468 226 L468 246 M174 236 L184 232 M174 236 L184 240 M468 236 L458 232 M468 236 L458 240"
      fill="none"
      style={LINE}
      strokeWidth={1.25}
      strokeLinecap="round"
    />
    <path d="M496 146 L560 60 L610 60" fill="none" style={{ stroke: "var(--orange-deep)" }} strokeWidth={1.5} />
    <text x={560} y={52} style={{ fill: "var(--orange-deep)" }} fontFamily={MONO} fontSize={14} fontWeight={600}>
      НЕМАЄ
    </text>
    <rect x={276} y={224} width={88} height={26} rx={6} style={{ fill: "var(--bp-bg)" }} />
    <text x={320} y={244} style={TEXT} fontFamily={MONO} fontSize={19} fontWeight={600} textAnchor="middle">
      404
    </text>
  </svg>
);
