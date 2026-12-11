import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { TRANSLATION_BUNDLES } from '../src/i18n';
import { computeAdaptiveZoom } from '../src/systems/cameraMath';
import { instantiateEquipment, previewFusionResult } from '../src/data/equipment';

function collectKeys(obj: unknown, prefix = ''): string[] {
  if (typeof obj !== 'object' || obj === null) return [prefix];
  if (Array.isArray(obj)) return [prefix];
  const out: string[] = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      out.push(...collectKeys(v, next));
    } else {
      out.push(next);
    }
  }
  return out.sort();
}

test('all 6 languages maintain exact translation key parity and RTL/LTR direction metadata', () => {
  const enKeys = collectKeys(TRANSLATION_BUNDLES.en);
  assert.ok(enKeys.length > 450, `Expected >450 translation keys, got ${enKeys.length}`);

  for (const [lang, bundle] of Object.entries(TRANSLATION_BUNDLES)) {
    const keys = collectKeys(bundle);
    assert.deepEqual(keys, enKeys, `Locale '${lang}' keys diverged from en`);
    if (lang === 'fa' || lang === 'ar') {
      assert.equal(bundle.meta.dir, 'rtl');
    } else {
      assert.equal(bundle.meta.dir, 'ltr');
    }
  }
});

test('MobileControls effect depends strictly on [mode] and uses stable callback refs', () => {
  const src = fs.readFileSync(path.resolve('src/components/MobileControls.tsx'), 'utf8');
  assert.match(src, /const onMoveVectorRef = useRef\(onMoveVector\)/);
  assert.match(src, /const onFireHeldRef = useRef\(onFireHeld\)/);
  assert.match(src, /useEffect\(\(\) => \{[\s\S]*?\}, \[mode\]\);/);
  assert.match(src, /document\.visibilityState !== 'visible'/);
  assert.match(src, /releasePointerCapture/);
});

test('App passes memoized useCallback handlers to MobileControls', () => {
  const src = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.match(src, /const handleMobileMove = useCallback\(/);
  assert.match(src, /const handleTouchFire = useCallback\(/);
});

test('adaptive camera zoom scales cleanly across landscape aspect ratios and clamp bounds', () => {
  const wideDesktop = computeAdaptiveZoom(1920, 1080, 1.0);
  const mobilePhone = computeAdaptiveZoom(844, 390, 1.0);
  const ultrawide = computeAdaptiveZoom(2560, 1080, 1.0);

  assert.ok(wideDesktop >= 0.56 && wideDesktop <= 1.18);
  assert.ok(mobilePhone >= 0.56 && mobilePhone <= 1.18);
  assert.ok(ultrawide >= 0.56 && ultrawide <= 1.18);
  assert.ok(mobilePhone < wideDesktop);
  assert.equal(computeAdaptiveZoom(1920, 1080, 0.1), Number((1.18 * 0.75).toFixed(3)));
  assert.equal(computeAdaptiveZoom(1920, 1080, 5.0), Number((1.18 * 1.3).toFixed(3)));
});

test('equipment fusion upgrades 3 matching-rarity items into next tier', () => {
  const a = instantiateEquipment('assault_vest', 'Common', 1);
  const b = instantiateEquipment('assault_vest', 'Common', 1);
  const c = instantiateEquipment('assault_vest', 'Common', 2);
  const fused = previewFusionResult([a, b, c]);
  assert.ok(fused);
  assert.equal(fused.rarity, 'Uncommon');
  assert.equal(fused.level, 2);
});
