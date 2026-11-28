import { useId, type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, G, Path, Pattern, Rect, Text as SvgText } from 'react-native-svg';

import { colors, fonts, radius, type } from '@/constants/design';

// The technical drawings of the light blueprint design, ported from
// frontend_ssr/src/components/blueprints/Blueprints.tsx: grey line work with
// dimension lines in millimetres. Each has a "full" form with dimensions for
// large panels and a "thumb" form, bolder and without them, for cards.

const LINE = colors.bpDrawing;

interface DrawingProps {
  variant?: 'full' | 'thumb';
  // Without a height of its own, the drawing takes the full width at the
  // viewBox's proportions.
  style?: StyleProp<ViewStyle>;
  // Given, the drawing is announced as an image; otherwise it is decoration.
  title?: string;
}

const a11y = (title?: string) =>
  title
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: title }
    : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

// The viewBox's width over its height, so the Svg can size itself by width.
const ratio = (viewBox: string): number => {
  const [, , width, height] = viewBox.split(' ').map(Number);
  return width / height;
};

const frame = (viewBox: string, style?: StyleProp<ViewStyle>) => [
  { width: '100%' as const, aspectRatio: ratio(viewBox) },
  style,
];

const dimensionText = {
  fill: LINE,
  fontFamily: fonts.mono,
  fontSize: 13,
  textAnchor: 'middle' as const,
};

const CAR_BODY =
  'M60 170 L60 148 Q62 132 80 128 L170 118 Q195 114 225 108 L270 82 Q282 74 302 72 L410 72 Q430 73 445 82 L500 112 L565 118 Q580 120 582 135 L582 160 Q580 170 568 170 L510 170 A42 42 0 0 0 426 170 L216 170 A42 42 0 0 0 132 170 Z';
const CAR_WINDOWS =
  'M282 84 L302 78 L350 78 L350 112 L256 112 Z M358 78 L408 78 Q422 79 432 86 L456 112 L358 112 Z';

/** A saloon from the side: length, wheelbase and height. */
export function CarSide({ variant = 'full', style, title }: DrawingProps) {
  if (variant === 'thumb') {
    const viewBox = '40 60 560 160';
    return (
      <Svg viewBox={viewBox} style={frame(viewBox, style)} {...a11y(title)}>
        <G fill="none" stroke={LINE} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round">
          <Path d={CAR_BODY} />
          <Circle cx={174} cy={170} r={34} />
          <Circle cx={468} cy={170} r={34} />
          <Path d={CAR_WINDOWS} />
        </G>
      </Svg>
    );
  }
  const viewBox = '0 0 640 260';
  return (
    <Svg viewBox={viewBox} style={frame(viewBox, style)} {...a11y(title)}>
      <G fill="none" stroke={LINE} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round">
        <Path d={CAR_BODY} />
        <Circle cx={174} cy={170} r={34} />
        <Circle cx={174} cy={170} r={21} />
        <Circle cx={174} cy={170} r={6} />
        <Circle cx={468} cy={170} r={34} />
        <Circle cx={468} cy={170} r={21} />
        <Circle cx={468} cy={170} r={6} />
        <Path d={CAR_WINDOWS} />
        <Path d="M252 116 L252 160 M355 116 L355 162 M300 128 L318 128 M392 128 L410 128 M68 136 L92 132 M570 128 L580 128 M226 112 L500 114" />
      </G>
      <Path d="M174 64 L174 216 M468 64 L468 216" fill="none" stroke={LINE} strokeWidth={1} strokeDasharray="6 5" />
      <Path d="M24 204 L616 204" fill="none" stroke={LINE} strokeWidth={1} />
      <G fill="none" stroke={LINE} strokeWidth={1} strokeLinecap="round">
        <Path d="M60 36 L582 36 M60 26 L60 64 M582 26 L582 64 M60 36 L70 32 M60 36 L70 40 M582 36 L572 32 M582 36 L572 40" />
        <Path d="M174 228 L468 228 M468 228 L458 224 M468 228 L458 232 M174 228 L184 224 M174 228 L184 232" />
        <Path d="M612 72 L612 204 M602 72 L622 72 M602 204 L622 204 M612 72 L608 82 M612 72 L616 82 M612 204 L608 194 M612 204 L616 194" />
      </G>
      <SvgText x={321} y={28} {...dimensionText}>
        4 690
      </SvgText>
      <SvgText x={321} y={250} {...dimensionText}>
        2 790
      </SvgText>
      <SvgText x={630} y={142} transform="rotate(-90 630 138)" {...dimensionText}>
        1 450
      </SvgText>
    </Svg>
  );
}

/** A saloon from above: length and width. */
export function CarTop({ style, title }: DrawingProps) {
  const viewBox = '0 0 640 300';
  return (
    <Svg viewBox={viewBox} style={frame(viewBox, style)} {...a11y(title)}>
      <G fill="none" stroke={LINE} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round">
        <Path d="M80 110 Q80 72 128 68 L500 68 Q566 72 580 120 L580 200 Q566 248 500 252 L128 252 Q80 248 80 210 Z" />
        <Rect x={220} y={86} width={250} height={148} rx={44} />
        <Path d="M440 92 Q462 160 440 228 M252 94 Q236 160 252 226" />
        <Rect x={282} y={102} width={130} height={116} rx={16} />
        <Path d="M480 86 Q540 92 556 120 M480 234 Q540 228 556 200 M100 100 Q130 92 180 90 M100 220 Q130 228 180 230" />
        <Path d="M430 68 L446 54 L462 54 L456 68 M430 252 L446 266 L462 266 L456 252" />
        <Rect x={130} y={50} width={74} height={22} rx={6} />
        <Rect x={130} y={248} width={74} height={22} rx={6} />
        <Rect x={452} y={50} width={74} height={22} rx={6} />
        <Rect x={452} y={248} width={74} height={22} rx={6} />
      </G>
      <Path d="M40 160 L620 160" fill="none" stroke={LINE} strokeWidth={1} strokeDasharray="10 6" />
      <G fill="none" stroke={LINE} strokeWidth={1} strokeLinecap="round">
        <Path d="M80 28 L580 28 M80 18 L80 60 M580 18 L580 60 M80 28 L90 24 M80 28 L90 32 M580 28 L570 24 M580 28 L570 32" />
        <Path d="M604 68 L604 252 M594 68 L614 68 M594 252 L614 252 M604 68 L600 78 M604 68 L608 78 M604 252 L600 242 M604 252 L608 242" />
      </G>
      <SvgText x={330} y={20} {...dimensionText}>
        4 690
      </SvgText>
      <SvgText x={626} y={164} transform="rotate(-90 626 160)" {...dimensionText}>
        1 820
      </SvgText>
    </Svg>
  );
}

/** A saloon from the front: width and height. */
export function CarFront({ style, title }: DrawingProps) {
  const viewBox = '0 0 400 300';
  return (
    <Svg viewBox={viewBox} style={frame(viewBox, style)} {...a11y(title)}>
      <G fill="none" stroke={LINE} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round">
        <Path d="M60 220 L60 168 Q62 138 92 130 L118 84 Q128 66 154 64 L246 64 Q272 66 282 84 L308 130 Q338 138 340 168 L340 220 Z" />
        <Path d="M128 126 L150 80 L250 80 L272 126 Z" />
        <Rect x={78} y={146} width={60} height={22} rx={6} />
        <Rect x={262} y={146} width={60} height={22} rx={6} />
        <Rect x={152} y={152} width={96} height={34} rx={6} />
        <Path d="M160 162 L240 162 M160 170 L240 170 M160 178 L240 178 M60 196 L340 196" />
        <Path d="M96 118 L70 112 L70 128 L94 128 M304 118 L330 112 L330 128 L306 128" />
        <Rect x={72} y={216} width={50} height={40} rx={8} />
        <Rect x={278} y={216} width={50} height={40} rx={8} />
        <Rect x={176} y={202} width={48} height={12} rx={3} />
      </G>
      <Path d="M200 40 L200 274" fill="none" stroke={LINE} strokeWidth={1} strokeDasharray="8 6" />
      <Path d="M24 256 L376 256" fill="none" stroke={LINE} strokeWidth={1} />
      <G fill="none" stroke={LINE} strokeWidth={1} strokeLinecap="round">
        <Path d="M60 278 L340 278 M60 268 L60 288 M340 268 L340 288 M60 278 L70 274 M60 278 L70 282 M340 278 L330 274 M340 278 L330 282" />
        <Path d="M370 64 L370 256 M360 64 L380 64 M360 256 L380 256 M370 64 L366 74 M370 64 L374 74 M370 256 L366 246 M370 256 L374 246" />
      </G>
      <SvgText x={200} y={298} {...dimensionText}>
        1 820
      </SvgText>
      <SvgText x={390} y={164} transform="rotate(-90 390 160)" {...dimensionText}>
        1 450
      </SvgText>
    </Svg>
  );
}

// Spokes and tread of a wheel centred at (200, 160) with a 120 px tyre.
const SPOKES =
  'M214.1 140.6 L241.1 103.4 M222.8 167.4 L266.6 181.6 M200 184 L200 230 M177.2 167.4 L133.4 181.6 M185.9 140.6 L158.9 103.4';
const TREAD =
  'M320 160 L308 160 M303.9 220 L293.5 214 M260 263.9 L254 253.5 M200 280 L200 268 M140 263.9 L146 253.5 M96.1 220 L106.5 214 M80 160 L92 160 M96.1 100 L106.5 106 M140 56.1 L146 66.5 M200 40 L200 52 M260 56.1 L254 66.5 M303.9 100 L293.5 106';

/** A 205/55 R16 wheel: the tyre's outer diameter is 632 mm. */
export function Wheel({ variant = 'full', style, title }: DrawingProps) {
  if (variant === 'thumb') {
    const viewBox = '75 35 250 250';
    return (
      <Svg viewBox={viewBox} style={frame(viewBox, style)} {...a11y(title)}>
        <G fill="none" stroke={LINE} strokeWidth={7}>
          <Circle cx={200} cy={160} r={120} />
          <Circle cx={200} cy={160} r={76} />
          <Circle cx={200} cy={160} r={24} />
          <Path d={SPOKES} />
        </G>
      </Svg>
    );
  }
  const viewBox = '0 0 400 320';
  return (
    <Svg viewBox={viewBox} style={frame(viewBox, style)} {...a11y(title)}>
      <G fill="none" stroke={LINE} strokeWidth={1.75} strokeLinecap="round">
        <Circle cx={200} cy={160} r={120} />
        <Circle cx={200} cy={160} r={108} />
        <Circle cx={200} cy={160} r={80} />
        <Circle cx={200} cy={160} r={70} />
        <Circle cx={200} cy={160} r={24} />
        <Circle cx={200} cy={120} r={5} />
        <Circle cx={238} cy={147.6} r={5} />
        <Circle cx={223.5} cy={192.4} r={5} />
        <Circle cx={176.5} cy={192.4} r={5} />
        <Circle cx={162} cy={147.6} r={5} />
        <Path d={SPOKES} />
        <Path d={TREAD} />
      </G>
      <Path d="M60 160 L340 160 M200 20 L200 300" fill="none" stroke={LINE} strokeWidth={1} strokeDasharray="8 6" />
      <G fill="none" stroke={LINE} strokeWidth={1} strokeLinecap="round">
        <Path d="M80 306 L320 306 M80 296 L80 316 M320 296 L320 316 M80 306 L90 302 M80 306 L90 310 M320 306 L310 302 M320 306 L310 310" />
        <Path d="M256 108 L310 54 L360 54" />
      </G>
      <SvgText x={200} y={300} {...dimensionText}>
        Ø 632
      </SvgText>
      <SvgText x={314} y={48} {...dimensionText} textAnchor="start">
        R16
      </SvgText>
    </Svg>
  );
}

// An id for an SVG pattern, unique per mounted sheet. useId may hold colons,
// which a url(#…) reference cannot.
const usePatternId = (prefix: string) => `${prefix}${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

/**
 * The drawing-sheet grid behind a blueprint: pale blue with a 100 pt and a
 * 20 pt grid (`fine` gives one grid of that size, for small thumbnails).
 * It fills its parent, which should clip it.
 */
export function BlueprintGrid({ fine }: { fine?: number }) {
  const minorId = usePatternId('minor');
  const majorId = usePatternId('major');
  const minor = fine ?? 20;
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none" {...a11y()}>
      <Defs>
        <Pattern id={minorId} width={minor} height={minor} patternUnits="userSpaceOnUse">
          <Path
            d={`M ${minor} 0 L 0 0 0 ${minor}`}
            fill="none"
            stroke={fine ? colors.bpGrid : colors.bpGridMinor}
            strokeWidth={1}
          />
        </Pattern>
        <Pattern id={majorId} width={100} height={100} patternUnits="userSpaceOnUse">
          <Rect width={100} height={100} fill={`url(#${minorId})`} />
          <Path d="M 100 0 L 0 0 0 100" fill="none" stroke={colors.bpGrid} strokeWidth={1} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={colors.bpBg} />
      <Rect width="100%" height="100%" fill={`url(#${fine ? minorId : majorId})`} />
    </Svg>
  );
}

interface BlueprintSheetProps {
  children: ReactNode;
  // The faint number or letter in the corner: "01", "A"…
  mark?: string;
  // The mono caption under the drawing.
  caption?: [string, string?];
  style?: StyleProp<ViewStyle>;
}

/** A framed drawing sheet: grid, corner mark, drawing and caption. */
export function BlueprintSheet({ children, mark, caption, style }: BlueprintSheetProps) {
  return (
    <View style={[styles.sheet, style]}>
      <BlueprintGrid />
      {!!mark && (
        <Text style={styles.mark} {...a11y()}>
          {mark}
        </Text>
      )}
      {children}
      {caption && <BlueprintCaption left={caption[0]} right={caption[1]} />}
    </View>
  );
}

export function BlueprintCaption({ left, right }: { left: string; right?: string }) {
  return (
    <View style={styles.caption}>
      <Text style={type.caption}>{left}</Text>
      {!!right && <Text style={type.caption}>{right}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    overflow: 'hidden',
    gap: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.bpBorder,
    borderRadius: radius.md,
    backgroundColor: colors.bpBg,
  },
  mark: {
    position: 'absolute',
    top: 2,
    right: 14,
    fontFamily: fonts.display,
    fontSize: 72,
    lineHeight: 80,
    // The web mixes 12% of the drawing colour into transparent.
    color: 'rgba(117, 113, 106, 0.12)',
  },
  caption: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
});
