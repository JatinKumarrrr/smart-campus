import { describe, expect, test } from '@jest/globals';
import { assetCodeBase, suggestAssetCode } from '../../src/services/assetCode.js';

describe('asset code suggestion', () => {
  test('base is <prefix>-<block>-<room> in upper case', () => {
    expect(assetCodeBase('ac', '32', '204')).toBe('AC-32-204');
  });

  test('first code is -01', () => {
    expect(suggestAssetCode('AC-32-204', [])).toBe('AC-32-204-01');
  });

  test('one more than the highest number in use, even with gaps', () => {
    expect(suggestAssetCode('AC-32-204', ['AC-32-204-01', 'AC-32-204-04'])).toBe('AC-32-204-05');
  });

  test('ignores other bases and codes that do not end in a number', () => {
    const codes = ['AC-32-2041-07', 'AC-32-204-SPARE', 'FAN-32-204-03', 'AC-32-204-02'];
    expect(suggestAssetCode('AC-32-204', codes)).toBe('AC-32-204-03');
  });

  test('goes past 99 without breaking', () => {
    expect(suggestAssetCode('AC-32-204', ['AC-32-204-99'])).toBe('AC-32-204-100');
  });
});
