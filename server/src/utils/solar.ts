export interface SlabTier {
  label: string;
  min: number;
  max: number | null;
  limit: number;
  rate: number;
}

export const WAPDA_SLABS: SlabTier[] = [
  { label: '0 – 100 units', min: 1, max: 100, limit: 100, rate: 22 },
  { label: '101 – 200 units', min: 101, max: 200, limit: 100, rate: 32 },
  { label: '201 – 300 units', min: 201, max: 300, limit: 100, rate: 37 },
  { label: '301 – 700 units', min: 301, max: 700, limit: 400, rate: 48 },
  { label: '701+ units', min: 701, max: null, limit: Infinity, rate: 55 },
];

export interface SlabBreakdownItem {
  label: string;
  units: number;
  rate: number;
  subtotal: number;
}

export type SlabStatus = 'safe' | 'moderate' | 'overuse' | 'heavy';

export interface BillResult {
  units: number;
  billPkr: number;
  avgRatePkr: number;
  slabStatus: SlabStatus;
  breakdown: SlabBreakdownItem[];
}

export function getSlabStatus(units: number): SlabStatus {
  if (units <= 200) return 'safe';
  if (units <= 300) return 'moderate';
  if (units <= 700) return 'overuse';
  return 'heavy';
}

export function calculateWapdaBill(rawUnits: number): BillResult {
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
  const avgRatePkr = units > 0 ? Number((billPkr / units).toFixed(2)) : 0;

  return {
    units,
    billPkr,
    avgRatePkr,
    slabStatus: getSlabStatus(units),
    breakdown,
  };
}

export interface SolarCalculationInput {
  unitsPerMonth: number;
  plateWattage?: number;
  platePricePkr?: number;
  sqftPerPlate?: number;
  unitsPerKwMonth?: number; // Gujranwala default: 120 units/kW/month (5.5 peak sun hours)
  costPerKwPkr?: number;    // Default Rs 180,000/kW turnkey estimate
  netMeteringRatio?: number; // Default 0.85 (85% bill reduction)
}

export interface SolarCalculationResult {
  unitsPerMonth: number;
  systemKw: number;
  platesCount: number;
  plateCostPkr: number;
  estimatedCostPkr: number;
  currentBillPkr: number;
  monthlySavingPkr: number;
  annualSavingPkr: number;
  roiYears: number;
  roofSqft: number;
  treesSavedYear: number;
  co2SavedKgYear: number;
  paybackSchedule: Array<{ year: number; cumulativeSavings: number; netPosition: number }>;
}

export function calculateSolarSystem(input: SolarCalculationInput): SolarCalculationResult {
  const unitsPerMonth = Math.max(1, Number(input.unitsPerMonth));
  const plateWattage = input.plateWattage ?? 585;
  const sqftPerPlate = input.sqftPerPlate ?? 20;
  const unitsPerKwMonth = input.unitsPerKwMonth ?? 120;
  const costPerKwPkr = input.costPerKwPkr ?? 180_000;
  const netMeteringRatio = input.netMeteringRatio ?? 0.85;

  const rawKw = unitsPerMonth / unitsPerKwMonth;
  const systemKw = Number(Math.max(1, rawKw).toFixed(1));
  const platesCount = Math.ceil((systemKw * 1000) / plateWattage);

  const plateCostPkr = input.platePricePkr
    ? Math.round(platesCount * input.platePricePkr)
    : Math.round(systemKw * 95_000);

  // If a real plate price is supplied, blend plate hardware cost + installation/inverter overhead (Rs 115k/kW)
  const estimatedCostPkr = input.platePricePkr
    ? Math.round(plateCostPkr + systemKw * 115_000)
    : Math.round(systemKw * costPerKwPkr);

  const bill = calculateWapdaBill(unitsPerMonth);
  const monthlySavingPkr = Math.round(bill.billPkr * netMeteringRatio);
  const annualSavingPkr = monthlySavingPkr * 12;
  const roiYears = annualSavingPkr > 0 ? Number((estimatedCostPkr / annualSavingPkr).toFixed(1)) : 0;
  const roofSqft = platesCount * sqftPerPlate;
  const treesSavedYear = Math.round(systemKw * 12);
  const co2SavedKgYear = Math.round(systemKw * 1440 * 0.58);

  const paybackSchedule = Array.from({ length: 6 }, (_, year) => {
    const cumulativeSavings = Math.round(annualSavingPkr * year);
    return {
      year,
      cumulativeSavings,
      netPosition: cumulativeSavings - estimatedCostPkr,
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
  };
}
