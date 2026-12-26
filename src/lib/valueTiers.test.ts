import { describe, expect, it } from 'vitest';
import { valueTier } from './valueTiers';

describe('tier value PC', () => {
  it('mengelompokkan menurut value lalu unit', () => {
    expect(valueTier(160_000_000, 1)).toBe(1);
    expect(valueTier(159_999_999, 40)).toBe(2);
    expect(valueTier(90_000_000, 0)).toBe(3);
    expect(valueTier(70_000_000, 0)).toBe(4);
    expect(valueTier(69_999_999, 15)).toBe(5);
    expect(valueTier(10_000_000, 14)).toBe(6);
    expect(valueTier(10_000_000, 10)).toBe(6);
    expect(valueTier(0, 9)).toBe(7);
  });
});
