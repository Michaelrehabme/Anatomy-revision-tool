import { describe, it, expect } from 'vitest';
import { ALL_IMAGES, ALL_STRUCTURES } from '../../data/seed';
import { buildLocateQuestions, isTappableIn } from '../questionGenerators/locate';
import { polygonsWidth } from '../hotspot/polygonGeometry';
import { isOnTarget, TAP_SLACK } from '../hotspot/pointInPolygon';
import { promptHighlightHotspots } from '../promptHighlight';

const imagesById = new Map(ALL_IMAGES.map((i) => [i.id, i]));

describe('polygonsWidth', () => {
  it('reads a long ribbon as its width', () => {
    const ribbon = [[[0, 0], [0.01, 0], [0.01, 0.5], [0, 0.5]]];
    expect(polygonsWidth(ribbon)).toBeCloseTo(0.01, 3);
  });

  it('separates a sliver from a compact shape', () => {
    const blob = [[[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]];
    const sliver = [[[0, 0], [0.01, 0], [0.01, 1], [0, 1]]];
    expect(polygonsWidth(sliver)).toBeLessThan(polygonsWidth(blob));
  });
});

describe('buildLocateQuestions', () => {
  it('never asks for a target too thin to point at', () => {
    for (const q of buildLocateQuestions(ALL_STRUCTURES, ALL_IMAGES)) {
      for (const id of q.frameImageIds ?? [q.imageId]) {
        expect(isTappableIn(imagesById.get(id)!, q.targetStructureId)).toBe(true);
      }
    }
  });

  it('asks flexor carpi radialis once, on the plate framed for it', () => {
    // It used to be asked on region-forearm-hand-anterior, the whole forearm
    // seen from one side, because that was the only picture it was tappable in;
    // the sliver angle on the lateral plate was dropped. Now it has a turntable
    // of its own, so the question is one question on its own plate, and the
    // region plate is somebody else's picture (locate.ts).
    const fcr = buildLocateQuestions(ALL_STRUCTURES, ALL_IMAGES).filter(
      (q) => q.targetStructureId === 'flexor-carpi-radialis',
    );
    expect(fcr).toHaveLength(1);
    expect(fcr[0].imageId).toMatch(/^muscle-flexor-carpi-radialis-a\d{3}-context$/);
  });

  it('asks a structure on the picture that turns, not a flat one where it traces larger', () => {
    // The toe bones trace larger on the flat bone plate than on the forefoot
    // turntable, and were asked there on one picture (owner, 4 Dec 2026). The
    // ten one-picture landmarks now have turntables of their own and open there,
    // even where an older single view is kept for a fixed diagnostic paper.
    const qs = buildLocateQuestions(ALL_STRUCTURES, ALL_IMAGES);
    const of = (id: string) => qs.filter((q) => q.targetStructureId === id);
    for (const toes of ['phalanges-distal-foot', 'phalanges-proximal-foot']) {
      expect(of(toes)).toHaveLength(1);
      expect(of(toes)[0].imageId).toMatch(/^sub-forefoot-a\d{3}(?:[ud]\d{3})?-plate$/);
      expect(of(toes)[0].frameImageIds).toEqual(expect.arrayContaining(['sub-forefoot-a000d090-plate']));
    }
    for (const id of ['coronoid-process-ulna', 'pedicle', 'sustentaculum-tali', 'superior-angle-scapula']) {
      expect(of(id)).toHaveLength(1);
      expect(of(id)[0].imageId).toMatch(new RegExp(`^landmark-${id}-a\\d{3}-panel$`));
      expect((of(id)[0].frameImageIds ?? []).length).toBeGreaterThan(1);
    }
    expect(of('axis-c2')[0].imageId).toMatch(/^sub-cervical-a\d{3}-plate$/);
  });

  it('keeps the styloids askable on the whole-forearm pictures, with their small fitted hitboxes', () => {
    // Reframed on the whole forearm (14 Dec 2026) with the hitbox fitted as before
    // (landmark-hitbox-trim.json `fit`): small on the picture, so they must still
    // clear the tap-width floor on every view and be asked, from every view.
    const qs = buildLocateQuestions(ALL_STRUCTURES, ALL_IMAGES);
    const views = { 'radial-styloid-process': ['anterior', 'lateral', 'posterior'], 'ulnar-styloid-process': ['anterior', 'posterior'] };
    for (const [id, sides] of Object.entries(views)) {
      for (const side of sides) expect(isTappableIn(imagesById.get(`landmark-${id}-${side}`)!, id), `${id} ${side}`).toBe(true);
      const q = qs.filter((x) => x.targetStructureId === id);
      expect(q).toHaveLength(1);
      expect(new Set([q[0].imageId, ...(q[0].frameImageIds ?? [])])).toEqual(new Set(sides.map((s) => `landmark-${id}-${s}`)));
    }
  });

  it('asks the 15 Dec pictures once each, on the angles that show them', () => {
    // Owner-approved previews (16 Dec 2026): the glenohumeral joint is dropped where
    // its joint line is hidden, the acromioclavicular joint keeps every angle, and
    // flexor hallucis longus gains the view from below, where its tendon runs the sole.
    const qs = buildLocateQuestions(ALL_STRUCTURES, ALL_IMAGES);
    const frames = (id: string) => {
      const q = qs.filter((x) => x.targetStructureId === id);
      expect(q, id).toHaveLength(1);
      return new Set([q[0].imageId, ...(q[0].frameImageIds ?? [])]);
    };
    const gh = frames('glenohumeral-joint');
    for (const a of ['090', '120', '300']) expect(gh.has(`joint-glenohumeral-joint-a${a}-plate`)).toBe(false);
    expect(gh.has('joint-glenohumeral-joint-a060-plate')).toBe(true);
    expect(frames('acromioclavicular-joint').size).toBe(12);
    expect(frames('flexor-hallucis-longus').has('muscle-flexor-hallucis-longus-a000d090-context')).toBe(true);
  });

  it('asks the MTP joint once, from above, below and its two sides only', () => {
    // Owner, 19 Dec 2026: the oblique angles overlapped all five joints, and "a
    // dorsal/ medial/ lateral or plantar view is needed".
    const qs = buildLocateQuestions(ALL_STRUCTURES, ALL_IMAGES).filter((q) => q.targetStructureId === 'metatarsophalangeal-joint');
    expect(qs).toHaveLength(1);
    const ids = ['a000u090', 'a000d090', 'a090', 'a270'].map((s) => `joint-metatarsophalangeal-joint-${s}-plate`);
    expect(new Set([qs[0].imageId, ...(qs[0].frameImageIds ?? [])])).toEqual(new Set(ids));
    // It opens on the frame where the joints trace largest.
    const areaIn = (id: string) => (imagesById.get(id)!.hotspots ?? []).find((h) => h.structureId === 'metatarsophalangeal-joint')!.area;
    expect(areaIn(qs[0].imageId)).toBe(Math.max(...ids.map(areaIn)));
  });

  it('still builds a locate question for most of the dataset', () => {
    const q = buildLocateQuestions(ALL_STRUCTURES, ALL_IMAGES);
    // HOW MANY STRUCTURES, not how many questions. The raw count was a fair
    // guard while a question meant a picture, but a ligament plate draws its
    // neighbours, so each ligament was asked once per plate it turned up on —
    // 181 questions over 30 ligaments, 151 of them the same fact on someone
    // else's picture. Collapsing those to one apiece took the total from 737
    // to 586 while losing no structure, which is exactly the shape a count
    // threshold cannot tell apart from a real loss of coverage.
    expect(new Set(q.map((x) => x.targetStructureId)).size).toBeGreaterThan(280);
    // 444 since 17 Oct 2026, when ligaments stopped being asked from a
    // picture at all (data/clinicalLigaments.ts): 151 questions, on purpose.
    // One question per structure since 28 Nov 2026 (owner: "a different angle
    // doesnt make it a different question"): the landmark and bone sides are
    // one set, and a structure on two pictures is asked on the better one.
    expect(q.length).toBe(new Set(q.map((x) => x.targetStructureId)).size);
  });
});

describe('isOnTarget', () => {
  const strip = [[[0.4, 0.2], [0.42, 0.2], [0.42, 0.8], [0.4, 0.8]]];

  it('accepts a tap inside', () => {
    expect(isOnTarget([0.41, 0.5], strip)).toBe(true);
  });

  it('accepts a tap a few pixels outside a narrow target', () => {
    expect(isOnTarget([0.42 + TAP_SLACK / 2, 0.5], strip)).toBe(true);
  });

  it('rejects a tap well clear of it', () => {
    expect(isOnTarget([0.6, 0.5], strip)).toBe(false);
  });
});

describe('promptHighlightHotspots', () => {
  it('marks the landmark on its own panel, which is not pre-highlighted', () => {
    const panel = imagesById.get('landmark-ulnar-styloid-process-anterior')!;
    expect(panel.mode).toBe('single-structure');
    expect(promptHighlightHotspots(panel, 'ulnar-styloid-process').length).toBeGreaterThan(0);
  });

  it('leaves a pre-highlighted muscle panel alone', () => {
    const panel = imagesById.get('panel-flexor-carpi-radialis')!;
    expect(promptHighlightHotspots(panel, 'flexor-carpi-radialis')).toEqual([]);
  });

  it('still highlights on an atlas slide', () => {
    const plate = imagesById.get('sub-forearm-a000-plate')!;
    expect(plate.mode).toBe('atlas-slide');
    expect(promptHighlightHotspots(plate, 'extensor-carpi-radialis-brevis').length).toBeGreaterThan(0);
  });
});
