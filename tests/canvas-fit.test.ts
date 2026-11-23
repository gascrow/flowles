import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitViewbox, CANVAS_PADDING } from '../lib/bpmn/fit';

test('canvas fit: the diagram stays clear of the palette and zoom controls', () => {
  const inner = { x: 100, y: 50, width: 1400, height: 300 };
  const outer = { width: 700, height: 500 };
  const vb = fitViewbox(inner, outer)!;
  const scale = outer.width / vb.width;
  // Screen position of the diagram's left/top/right edges.
  const left = (inner.x - vb.x) * scale;
  const top = (inner.y - vb.y) * scale;
  const right = (inner.x + inner.width - vb.x) * scale;
  assert.ok(left >= CANVAS_PADDING.left - 0.01, 'start event is not under the palette');
  assert.ok(top >= CANVAS_PADDING.top - 0.01, 'top is not under the zoom controls');
  assert.ok(right <= outer.width - CANVAS_PADDING.right + 0.01, 'right edge is visible');
});

test('canvas fit: small diagrams are centred at 100%, never zoomed in; empty canvas is left alone', () => {
  const vb = fitViewbox({ x: 0, y: 0, width: 200, height: 100 }, { width: 1000, height: 600 })!;
  assert.equal(1000 / vb.width, 1);
  assert.equal(fitViewbox({ x: 0, y: 0, width: 0, height: 0 }, { width: 1000, height: 600 }), null);
  assert.equal(fitViewbox({ x: 0, y: 0, width: 200, height: 100 }, { width: 0, height: 0 }), null);
});
