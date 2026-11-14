import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { upstreamError } from './upstreamError.ts';

describe('upstreamError', () => {
  it('prefers string detail over error', () => {
    assert.equal(
      upstreamError({ detail: 'Invalid token', error: 'ignored' }, 'fallback'),
      'Invalid token'
    );
  });

  it('uses error when detail missing', () => {
    assert.equal(
      upstreamError({ error: 'Tidak terautentikasi' }, 'fallback'),
      'Tidak terautentikasi'
    );
  });

  it('flattens validation-array detail', () => {
    assert.equal(
      upstreamError(
        {
          detail: [
            { msg: 'Field required', loc: ['body', 'raw_api_key'] },
            { msg: 'too short' },
          ],
        },
        'fallback'
      ),
      'Field required; too short'
    );
  });

  it('returns fallback when empty', () => {
    assert.equal(upstreamError({}, 'Gagal menyimpan API key.'), 'Gagal menyimpan API key.');
  });
});
