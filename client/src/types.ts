export type Role = 'user' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  city: string;
  phone: string;
  createdAt: string;
}

export interface Plate {
  id: number;
  brand: string;
  model: string;
  wattage: number;
  pricePkr: number;
  pricePerWatt: number;
  panelType: 'N-Type' | 'Hi-MO 6' | 'TopCon' | 'Vertex' | 'Mono PERC' | 'Bifacial';
  efficiency: number;
  warrantyYears: number;
  sqftPerPlate: number;
  stockQty: number;
  inStock: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SlabBreakdownItem {
  label: string;
  units: number;
  rate: number;
  subtotal: number;
}

export type SlabStatus = 'safe' | 'moderate' | 'overuse' | 'heavy';

export interface MeterReading {
  id: number;
  userId: number;
  userName?: string;
  label: string;
  previousReading: number;
  currentReading: number;
  unitsConsumed: number;
  estimatedBillPkr: number;
  slabStatus: SlabStatus;
  readingMonth: string;
  photoUrl: string | null;
  notes: string;
  slabBreakdown: SlabBreakdownItem[];
  avgRatePkr: number;
  createdAt: string;
  updatedAt: string;
}

export type QuotationStatus = 'pending' | 'reviewed' | 'approved' | 'rejected';

export interface Quotation {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  userCity: string;
  userPhone: string;
  plateId: number;
  plateBrand: string;
  plateModel: string;
  plateWattage: number;
  platePricePkr: number;
  readingId: number | null;
  readingMonth: string | null;
  unitsPerMonth: number;
  systemKw: number;
  platesCount: number;
  estimatedCostPkr: number;
  monthlySavingPkr: number;
  roiYears: number;
  roofSqft: number;
  treesSavedYear: number;
  status: QuotationStatus;
  customerNotes: string;
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: number;
  userId: number;
  type: 'info' | 'warning' | 'success';
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface DashboardSummary {
  stats: {
    totalReadings: number;
    avgMonthlyUnits: number;
    avgMonthlyBill: number;
    overuseCount: number;
    totalQuotations: number;
    pendingQuotations: number;
    approvedQuotations: number;
    bestMonthlySaving: number;
    platesCount: number;
  };
  latestReading: {
    id: number;
    label: string;
    unitsConsumed: number;
    estimatedBillPkr: number;
    slabStatus: SlabStatus;
    readingMonth: string;
  } | null;
  monthlyTrend: Array<{
    month: string;
    units: number;
    billPkr: number;
    estimatedSolarBillPkr: number;
  }>;
}

export interface AdminOverview {
  overview: {
    usersCount: number;
    platesCount: number;
    readingsCount: number;
    inquiriesCount: number;
    quotationsTotal: number;
    pipelinePkr: number;
    totalKw: number;
  };
  quotationsByStatus: Array<{ status: string; count: number }>;
  users: Array<{
    id: number;
    name: string;
    email: string;
    role: string;
    city: string;
    phone: string;
    createdAt: string;
    readingsCount: number;
    quotationsCount: number;
  }>;
  inquiries: Array<{
    id: number;
    name: string;
    phone: string;
    email: string;
    monthlyUnits: number | null;
    message: string;
    createdAt: string;
  }>;
}
