import type { SlabBreakdownItem, SlabStatus } from '../types';

export const WAPDA_SLABS = [
  { label: '0 – 100 units', limit: 100, rate: 22 },
  { label: '101 – 200 units', limit: 100, rate: 32 },
  { label: '201 – 300 units', limit: 100, rate: 37 },
  { label: '301 – 700 units', limit: 400, rate: 48 },
  { label: '701+ units', limit: Infinity, rate: 55 },
];

export function getSlabStatus(units: number): SlabStatus {
  if (units <= 200) return 'safe';
  if (units <= 300) return 'moderate';
  if (units <= 700) return 'overuse';
  return 'heavy';
}

export function calculateWapdaBill(rawUnits: number) {
  const units = Math.max(0, Math.round(rawUnits));
  let remaining = units;
  let total = 0;
  const breakdown: SlabBreakdownItem[] = [];

  for (const slab of WAPDA_SLABS) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, slab.limit);
    const subtotal = take * slab.rate;
    total += subtotal;
    remaining -= take;
    breakdown.push({
      label: slab.label,
      units: take,
      rate: slab.rate,
      subtotal: Math.round(subtotal),
    });
  }

  const billPkr = Math.round(total);
  return {
    units,
    billPkr,
    avgRatePkr: units > 0 ? Number((billPkr / units).toFixed(2)) : 0,
    slabStatus: getSlabStatus(units),
    breakdown,
  };
}

export function calculateSolarSystem(params: {
  unitsPerMonth: number;
  plateWattage?: number;
  platePricePkr?: number;
  sqftPerPlate?: number;
}) {
  const unitsPerMonth = Math.max(1, Number(params.unitsPerMonth) || 0);
  const plateWattage = params.plateWattage ?? 585;
  const sqftPerPlate = params.sqftPerPlate ?? 20;

  const systemKw = Number(Math.max(1, unitsPerMonth / 120).toFixed(1));
  const platesCount = Math.ceil((systemKw * 1000) / plateWattage);

  const plateCostPkr = params.platePricePkr
    ? Math.round(platesCount * params.platePricePkr)
    : Math.round(systemKw * 95_000);

  const estimatedCostPkr = params.platePricePkr
    ? Math.round(plateCostPkr + systemKw * 115_000)
    : Math.round(systemKw * 180_000);

  const bill = calculateWapdaBill(unitsPerMonth);
  const monthlySavingPkr = Math.round(bill.billPkr * 0.85);
  const annualSavingPkr = monthlySavingPkr * 12;
  const roiYears = annualSavingPkr > 0 ? Number((estimatedCostPkr / annualSavingPkr).toFixed(1)) : 0;
  const roofSqft = platesCount * sqftPerPlate;
  const treesSavedYear = Math.round(systemKw * 12);
  const co2SavedKgYear = Math.round(systemKw * 1440 * 0.58);

  const paybackSchedule = Array.from({ length: 6 }, (_, year) => {
    const cumulativeSavings = Math.round(annualSavingPkr * year);
    return {
      year: `Year ${year}`,
      savings: cumulativeSavings,
      investment: estimatedCostPkr,
      net: cumulativeSavings - estimatedCostPkr,
    };
  });

  return {
    unitsPerMonth,
    systemKw,
    platesCount,
    plateCostPkr,
    estimatedCostPkr,
    currentBillPkr: bill.billPkr,
    monthlySavingPkr,
    annualSavingPkr,
    roiYears,
    roofSqft,
    treesSavedYear,
    co2SavedKgYear,
    paybackSchedule,
    slabBreakdown: bill.breakdown,
    slabStatus: bill.slabStatus,
  };
}

export function formatPkr(amount: number): string {
  return `Rs ${Math.round(amount).toLocaleString('en-PK')}`;
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/923001234567?text=${encodeURIComponent(message)}`;
}

export function currentYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}
