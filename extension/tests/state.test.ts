import { describe, expect, it } from 'vitest';
import { defaultState, loadState } from '../core/storage/state';

describe('loadState', () => {
  it('fills defaults for nothing stored', () => expect(loadState(undefined)).toEqual(defaultState()));
  it('corrupt settings fall back to "nothing allowed", never "everything allowed"', () => {
    const s = loadState({ schemaVersion: 1, settings: { enabled: true, allowedHosts: ['*'], maxGrade: 9, rules: [] } });
    expect(s.settings.allowedHosts).toEqual([]);
    expect(s.settings.maxGrade).toBe(1);
  });
  it('a document from a newer version is not guessed at', () => {
    expect(loadState({ schemaVersion: 99, settings: { enabled: false } })).toEqual(defaultState());
  });
  it('keeps valid data', () => {
    const s = loadState({ ...defaultState(), settings: { enabled: false, allowedHosts: ['www.reddit.com'], maxGrade: 0, rules: [] } });
    expect(s.settings).toEqual({ enabled: false, allowedHosts: ['www.reddit.com'], maxGrade: 0, rules: [] });
  });
});
