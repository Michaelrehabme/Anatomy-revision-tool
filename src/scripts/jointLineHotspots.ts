/**
 * Derives joint-line hotspots from the per-bone masks renderJointMasks.py emits.
 *
 *   npx tsx src/scripts/jointLineHotspots.ts --masks renders/joint-lines \
 *       --out joint-lines.hotspots.json --overlays renders/joint-lines-overlays
 *
 * THE RULE THIS IMPLEMENTS. A joint's hotspot is the joint line plus a few
 * pixels above, below and either side — the space between the two articulating
 * bones, not the ligament or capsule over it. Highlighting the ligament teaches
 * the ligament; a student asked to locate the distal tibiofibular joint has to
 * click the tibia/fibula gap.
 *
 * HOW. renderJointMasks.py renders the two bones' facing surfaces as a single
 * white mask; this dilates it by `--pad` pixels and traces the result. `--pad`
 * is literally the "few pixels above, below and either side": it is the only
 * knob, and it means the same thing in the output as it does in the rule.
 *
 * An earlier version derived the band in 2D instead, by dilating each bone's
 * silhouette and intersecting them. That works head-on and fails badly at an
 * angle: flattened silhouettes cannot distinguish "these bones are adjacent"
 * from "one is in front of the other", so a lateral ankle view put the band
 * over the whole distal fibula. The contact surfaces are found in 3D, where
 * that distinction is real, and projected — so every view is consistent.
 *
 * Flags:
 *   --masks DIR     Root written by renderJointMasks.py (default renders/joint-lines).
 *   --out FILE      Hotspot JSON (default joint-lines.hotspots.json).
 *   --overlays DIR  If set, write <joint>-<view>-overlay.png for checking by eye.
 *   --pad N         Dilation in pixels, each side, for the old surface-only path (default 6).
 *   --seam N        Half-width of the seam where the two bones meet (default 5).
 *   --gate N        How far a seam pixel may sit from the contact surface (default 26).
 *   --min-px N      Discard bands smaller than this; a handful of pixels is
 *                   contact noise, not an articulation (default 120).
 *   --max-vertices N  Vertex budget per polygon (default 150).
 *   --v2 FILE       Also write the band set in importHotspots.ts's v2 shape, so
 *                   the seed module is produced by the same path the region
 *                   hotspots already use rather than a second bespoke one.
 *   --views MAP     view-NN=name pairs for the v2 image ids
 *                   (default view-00=anterior,view-06=lateral,view-12=posterior).
 *   --emit-ts FILE  Write the seed module directly.
 *
 * WHY --emit-ts RATHER THAN importHotspots.ts. That script cross-references
 * every image id against the seed before emitting, which is the right thing for
 * region hotspots and impossible here: images.seed.ts cannot compile until this
 * module exists, and this module cannot be produced until images.seed.ts
 * compiles. --v2 still writes the shape importHotspots reads, so the bands can
 * be put through that validation once the seed knows about them.
 */
import { writeFileSync, mkdirSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePng } from './lib/png';
import { encodePng } from './lib/pngEncode';
import { maskToPolygons, type BinaryMask } from './lib/maskToPolygons';
// The seam recipe itself, shared with publishGapPlates.ts.
import { countSet, dilateBy, loadMask, seamBand } from './lib/seamBand';

/**
 * PER-JOINT OVERRIDES, FROM THE SAME SPEC THE MASKS WERE RENDERED FROM.
 *
 * One seam width does not fit every articulation. The humeroradial joint is a
 * broad surface whose seam is a sliver; the pubic symphysis is a gap with a
 * disc in it. `seam` sets how far this joint reaches to find itself and
 * `margin` how much catch area it gets, both in pixels, and both default to
 * the flags.
 */
const SPEC_PATH = 'joint-lines.spec.json';
interface SpecJoint {
  seam?: number;
  margin?: number;
  /**
   * Take the whole articular SURFACE rather than the seam between the two
   * silhouettes. The seam is right for a joint you see edge-on — a line across
   * the foot, a line across the knee — and wrong for one whose articulation is
   * a broad surface facing the camera. The capitulum against the radial head
   * came out as a hairline; the pubic symphysis is a slab of fibrocartilage
   * and reads as a band. For those, what a student should point at IS the
   * surface, which is what this mask has always been.
   */
  useSurface?: boolean;
  /** The views worth deriving, where a joint is unsighted or useless from the rest. */
  views?: number[];
}

const specJoints: Record<string, SpecJoint> = Object.fromEntries(
  (
    JSON.parse(readFileSync(SPEC_PATH, 'utf8')).joints as {
      id: string;
      seam?: number;
      catchMargin?: number;
      useSurface?: boolean;
      views?: number[];
    }[]
  ).map(
    // `catchMargin`, not `margin`: the renderer's own `margin` is camera slack,
    // and one key meaning two things framed the whole spine for one disc.
    (j) => [j.id, { seam: j.seam, margin: j.catchMargin, useSurface: j.useSurface, views: j.views }],
  ),
);

interface Options {
  masksRoot: string;
  outPath: string;
  overlaysDir: string | null;
  pad: number;
  /** Half-width of the seam between the two silhouettes, in pixels. */
  seam: number;
  /** How far from the contact surface a seam pixel may sit and still count. */
  gate: number;
  /** Catch area around the line, in pixels. The line itself stays as targetCore. */
  margin: number;
  minPx: number;
  maxVertices: number;
  only: string | null;
  v2Path: string | null;
  tsPath: string | null;
  viewNames: Record<string, string>;
}

function parseArgs(argv: string[]): Options {
  const get = (flag: string, fallback: string): string => {
    const i = argv.indexOf(`--${flag}`);
    return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
  };
  return {
    masksRoot: get('masks', 'renders/joint-lines'),
    outPath: get('out', 'joint-lines.hotspots.json'),
    overlaysDir: argv.includes('--overlays') ? get('overlays', 'renders/joint-lines-overlays') : null,
    pad: Number(get('pad', '6')),
    seam: Number(get('seam', '5')),
    gate: Number(get('gate', '26')),
    margin: Number(get('margin', '0')),
    minPx: Number(get('min-px', '120')),
    maxVertices: Number(get('max-vertices', '150')),
    only: argv.includes('--only') ? get('only', '') : null,
    v2Path: argv.includes('--v2') ? get('v2', 'joint-lines.hotspots.v2.json') : null,
    tsPath: argv.includes('--emit-ts')
      ? get('emit-ts', 'src/features/anatomy-revision/data/seed/hotspots.joints.generated.ts')
      : null,
    viewNames: Object.fromEntries(
      get('views', 'view-00=anterior,view-06=lateral,view-12=posterior')
        .split(',')
        .map((pair) => pair.split('=') as [string, string]),
    ),
  };
}




/** A pair's pieces smaller than this are flecks, not a stretch of joint line. */
const PAIR_FLECK_PX = 40;

/** The mask without its 4-connected pieces under `floor` pixels. */
function withoutFlecks(mask: BinaryMask, width: number, floor: number): BinaryMask {
  const out = new Uint8Array(mask.length);
  const seen = new Uint8Array(mask.length);
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    const piece: number[] = [];
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const p = stack.pop()!;
      piece.push(p);
      const x = p % width;
      for (const q of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]) {
        if (q >= 0 && q < mask.length && mask[q] && !seen[q]) {
          seen[q] = 1;
          stack.push(q);
        }
      }
    }
    if (piece.length >= floor) for (const p of piece) out[p] = 1;
  }
  return out;
}

/** "view-06" is the sixth 15-degree step, so 90 degrees. */
const angleOfView = (view: string): number => (Number(view.slice(5, 7)) * 15) % 360;
/**
 * A TILTED VIEW is a folder "view-NN-uEEE" or "view-NN-dEEE": the camera EEE
 * degrees above or below the horizontal at that angle (renderJointMasks.py spec
 * `elevation`). It joins the joint's rotation set as "aNNNuEEE" /
 * "aNNNdEEE" (lib/rotationFrames.ts). Looking down is the dorsum, looking up the
 * sole: the MTP joint is asked from those and its two sides (owner, 19 Dec 2026).
 */
const tiltOfView = (view: string): string => /-([ud]\d{3})$/.exec(view)?.[1] ?? '';

/** "a090", the segment that makes a set of frames one picture (lib/rotationFrames.ts). */
const angleSlug = (angle: number): string => `a${String(angle).padStart(3, '0')}`;

/** Bones in bone colour, band in the same blue the panels highlight with. */
function overlay(contextPath: string, band: BinaryMask): Buffer {
  const png = decodePng(contextPath);
  const out = Buffer.from(png.data);
  for (let i = 0; i < band.length; i++) {
    if (band[i] === 0) continue;
    const p = i * 4;
    out[p] = Math.round(out[p] * 0.25 + 0x4a * 0.75);
    out[p + 1] = Math.round(out[p + 1] * 0.25 + 0x9e * 0.75);
    out[p + 2] = Math.round(out[p + 2] * 0.25 + 0xd4 * 0.75);
    out[p + 3] = 255;
  }
  return encodePng(out, png.width, png.height);
}

const opts = parseArgs(process.argv.slice(2));

if (!existsSync(opts.masksRoot)) {
  console.error(`No mask root at ${opts.masksRoot} — run renderJointMasks.py first.`);
  process.exit(1);
}

if (opts.overlaysDir) mkdirSync(opts.overlaysDir, { recursive: true });

const results: Record<string, unknown[]> = {};
interface V2Image {
  width: number;
  height: number;
  hotspots: Record<
    string,
    { polygons: number[][][]; area: number; centroid: [number, number]; targetCore?: number[][][] }
  >;
}
const v2Images: Record<string, V2Image> = {};
let emitted = 0;
let dropped = 0;

const jointIds = readdirSync(opts.masksRoot).filter((d) => !opts.only || d === opts.only);

for (const jointId of jointIds) {
  const jointDir = join(opts.masksRoot, jointId);
  const views = readdirSync(jointDir).filter((v) => v.startsWith('view-'));
  const perView: unknown[] = [];

  for (const view of views) {
    const dir = join(jointDir, view);
    const linePath = join(dir, 'line.png');
    if (!existsSync(linePath)) continue;
    // A joint can rule a view out — unsighted from the front, or a view whose
    // band says nothing worth asking. Masks may exist for it; they are skipped.
    const allowed = specJoints[jointId]?.views;
    if (allowed && !allowed.includes(Number(view.replace('view-', '')))) continue;

    const line = loadMask(linePath);
    const aPath = join(dir, 'a.png');
    const bPath = join(dir, 'b.png');
    const hasSilhouettes = existsSync(aPath) && existsSync(bPath);
    // THE SMALLEST REACH THAT FINDS THE JOINT.
    //
    // The two bones do not touch in the render: there is a cartilage gap, and
    // how wide it looks depends on the joint and the angle. A reach that spans
    // the humeroradial gap is wide enough to fatten a seam elsewhere back into
    // a blob, so each view takes the smallest one that finds anything — thin
    // where thin works, wider only where the gap demands it.
    let band = dilateBy(line.mask, line.width, line.height, specJoints[jointId]?.seam ?? opts.pad);
    let usedSeam = 0;
    const baseSeam = specJoints[jointId]?.seam ?? opts.seam;
    /** The smallest reach at which two silhouettes meet in at least `floor` pixels, and that seam. */
    const smallestSeam = (aMask: BinaryMask, bMask: BinaryMask, contact: BinaryMask, floor: number, reaches = [1, 2, 3, 4, 6, 8]) => {
      let found = contact;
      let reach = 0;
      for (const seam of reaches.map((n) => baseSeam * n)) {
        found = seamBand(aMask, bMask, contact, line.width, line.height, seam, opts.gate);
        reach = seam;
        if (countSet(found) >= floor) break;
      }
      return { found, reach };
    };
    // A JOINT OF SEVERAL ARTICULATIONS (spec `pairs`; renderJointMasks.py
    // writes line.pK / a.pK / b.pK): each pair's own seam, joined. The merged
    // halves found every seam between the two rows, which is not the joint.
    // Each pair is held to the usual minimum on its own, so an articulation
    // all but out of sight from this angle (a 90-pixel talonavicular speck
    // seen from behind) adds nothing, and its flecks are dropped.
    const pairs = [0, 1, 2, 3]
      .map((k) => ['line', 'a', 'b'].map((part) => join(dir, `${part}.p${k}.png`)))
      .filter((paths) => paths.every((p) => existsSync(p)));
    if (pairs.length > 0 && !specJoints[jointId]?.useSurface) {
      band = new Uint8Array(line.mask.length);
      for (const [lp, ap, bp] of pairs) {
        // Twice the seam at most. Reaching further finds two bones that meet
        // somewhere on screen, not this articulation: the talonavicular joint
        // seen from behind turned up as a band on the tip of the fibula.
        const { found, reach } = smallestSeam(loadMask(ap).mask, loadMask(bp).mask, loadMask(lp).mask, opts.minPx, [1, 2]);
        if (countSet(found) < opts.minPx) continue;
        const kept = withoutFlecks(found, line.width, PAIR_FLECK_PX);
        for (let i = 0; i < band.length; i++) band[i] |= kept[i];
        usedSeam = Math.max(usedSeam, reach);
      }
    } else if (hasSilhouettes && !specJoints[jointId]?.useSurface) {
      ({ found: band, reach: usedSeam } = smallestSeam(loadMask(aPath).mask, loadMask(bPath).mask, line.mask, opts.minPx));
    }

    const pixels = countSet(band);
    if (pixels < opts.minPx) {
      console.log(`  ${jointId.padEnd(30)} ${view}  ${pixels}px — below threshold, dropped`);
      dropped++;
      continue;
    }

    // THE LINE IS THE CORE; THE MARGIN AROUND IT IS THE CATCH AREA.
    //
    // A joint line is a few pixels wide, and a few pixels is not a tap on a
    // phone. Drawing a fatter joint would teach a fatter joint, so instead the
    // traced line is kept as `targetCore` — a tap there is full marks — and the
    // hitbox grows around it, where a tap still passes. Landmark regions have
    // scored this way since they were traced (publishLandmarks.ts), and
    // scoreRegion in lib/hotspot/accuracy.ts already reads both shapes.
    const core = maskToPolygons(band, line.width, line.height, { maxVertices: opts.maxVertices });
    const margin = specJoints[jointId]?.margin ?? opts.margin;
    const traced = margin
      ? maskToPolygons(dilateBy(band, line.width, line.height, margin), line.width, line.height, {
          maxVertices: opts.maxVertices,
        })
      : core;
    perView.push({ view, pixels, polygons: traced.polygons, core: core.polygons });

    // One image per joint per VIEW, mirroring the region hotspots: a composited
    // multi-view strip has no single coordinate space a polygon could live in.
    const angle = angleOfView(view);
    // Every angle has a name (lib/viewForAngle.ts); this only ever checked that
    // the frame was one of the twelve.
    if (angle % 30 === 0) {
      v2Images[`joint-${jointId}-${angleSlug(angle)}${tiltOfView(view)}-plate`] = {
        width: line.width,
        height: line.height,
        hotspots: {
          [jointId]: {
            polygons: traced.polygons,
            area: traced.area,
            centroid: traced.centroid,
            ...(margin ? { targetCore: core.polygons } : {}),
          },
        },
      };
    }
    emitted++;
    console.log(`  ${jointId.padEnd(30)} ${view}  ${pixels}px  ${traced.polygons.length} polygon(s)${usedSeam ? `  seam ${usedSeam}` : ''}`);

    const contextPath = join(dir, 'context.png');
    if (opts.overlaysDir && existsSync(contextPath)) {
      writeFileSync(join(opts.overlaysDir, `${jointId}-${view}-overlay.png`), overlay(contextPath, band));
    }
  }

  if (perView.length > 0) results[jointId] = perView;
}

writeFileSync(
  opts.outPath,
  JSON.stringify(
    { schemaVersion: 1, generated: new Date().toISOString(), pad: opts.pad, joints: results },
    null,
    2,
  ),
);

if (opts.v2Path) {
  writeFileSync(
    opts.v2Path,
    JSON.stringify({ schemaVersion: 2, normalised: true, images: v2Images }, null, 2),
  );
}

if (opts.tsPath) {
  const lines: string[] = [
    '/**',
    ' * GENERATED FILE — do not edit by hand.',
    ' *',
    ' * Regenerate with:',
    ' *   blender atlas/Z-Anatomy/Startup.blend --background \\',
    ' *     --python src/scripts/blender/renderJointMasks.py -- \\',
    ' *     --spec joint-lines.spec.json --out renders/joint-lines',
    ' *   npx tsx src/scripts/jointLineHotspots.ts --masks renders/joint-lines --emit-ts',
    ' *',
    ' * Each band is the joint LINE: the space between the two articulating bones,',
    ' * plus a few pixels every side. It is derived from the bones themselves,',
    ' * because the atlas has no geometry for a joint space — see',
    ' * renderJointMasks.py. The rest of the skeleton is held out while the mask',
    ' * renders, so a band the student cannot see is not one they can be asked to',
    ' * click; that is why some joints carry fewer views than others.',
    ' */',
    "import type { HotspotPolygon } from '../../types/image';",
    '',
    'export const JOINT_HOTSPOTS: Record<string, HotspotPolygon[]> = {',
  ];
  for (const id of Object.keys(v2Images).sort()) {
    lines.push(`  '${id}': [`);
    for (const [structureId, entry] of Object.entries(v2Images[id].hotspots)) {
      lines.push('    {');
      lines.push(`      structureId: '${structureId}',`);
      lines.push(`      polygons: ${JSON.stringify(entry.polygons)},`);
      lines.push(`      area: ${entry.area},`);
      lines.push(`      centroid: [${entry.centroid[0]}, ${entry.centroid[1]}],`);
      // The line itself, inside the catch area: a tap here is a bullseye, one
      // in the surround passes (lib/hotspot/accuracy.ts, scoreRegion).
      if (entry.targetCore) lines.push(`      targetCore: ${JSON.stringify(entry.targetCore)},`);
      lines.push('    },');
    }
    lines.push('  ],');
  }
  lines.push('};', '');
  writeFileSync(opts.tsPath, lines.join('\n'));
}

console.log(`\n${emitted} band(s) across ${Object.keys(results).length} joint(s) -> ${opts.outPath}`);
if (dropped > 0) console.log(`${dropped} view(s) dropped below ${opts.minPx}px`);
if (opts.overlaysDir) console.log(`overlays -> ${opts.overlaysDir}`);
if (opts.tsPath) console.log(`seed module -> ${opts.tsPath}`);
