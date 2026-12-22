import { describe, expect, it } from 'vitest';
import { calculateSolarSystem, calculateWapdaBill, getSlabStatus } from '../src/utils/solar.js';

describe('WAPDA slab & solar sizing calculations', () => {
  it('computes exact bill for 100 units (safe slab)', () => {
    const res = calculateWapdaBill(100);
    expect(res.billPkr).toBe(2200);
    expect(res.slabStatus).toBe('safe');
    expect(res.breakdown).toHaveLength(1);
  });

  it('computes progressive slabs across 600 units (overuse slab)', () => {
    // 100*22 + 100*32 + 100*37 + 300*48 = 2200 + 3200 + 3700 + 14400 = 23500
    const res = calculateWapdaBill(600);
    expect(res.billPkr).toBe(23500);
    expect(res.slabStatus).toBe('overuse');
    expect(res.breakdown).toHaveLength(4);
  });

  it('marks readings over 700 units as heavy slab', () => {
    expect(getSlabStatus(701)).toBe('heavy');
    const res = calculateWapdaBill(750);
    expect(res.billPkr).toBe(2200 + 3200 + 3700 + 400 * 48 + 50 * 55);
  });

  it('sizes a 600-unit home into a 5.0 kW solar system', () => {
    const solar = calculateSolarSystem({
      unitsPerMonth: 600,
      plateWattage: 585,
      platePricePkr: 32000,
      sqftPerPlate: 20,
    });
    expect(solar.systemKw).toBe(5);
    expect(solar.platesCount).toBe(9);
    expect(solar.roofSqft).toBe(180);
    expect(solar.monthlySavingPkr).toBe(Math.round(23500 * 0.85));
    expect(solar.treesSavedYear).toBe(60);
    expect(solar.paybackSchedule).toHaveLength(6);
  });
});
