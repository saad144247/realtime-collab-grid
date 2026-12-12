import {
  CategoryType,
  LedgerRecord,
  RiskLevel,
  WorkflowStatus,
} from "@/types/workspace";

const DEPARTMENTS = [
  "Core Platform",
  "FinOps & Treasury",
  "Global Logistics",
  "Enterprise Security",
  "Data & ML Systems",
  "Revenue Operations",
];

const CATEGORIES: CategoryType[] = [
  "Cloud Infra",
  "Supply Ledger",
  "Treasury Ops",
  "Vendor Contracts",
  "Inventory SKU",
];

const STATUSES: WorkflowStatus[] = [
  "Backlog",
  "In Review",
  "Approved",
  "Settled",
  "Flagged",
];

const RISKS: RiskLevel[] = ["Low", "Medium", "High", "Critical"];

const ASSIGNEES = [
  "Amina Patel",
  "Marcus Vance",
  "Tariq Al-Mansoor",
  "Hannah Lindholm",
  "Devon Brooks",
  "Sofia Chen",
  "Liam O'Connor",
  "Priya Nair",
];

const SUBJECT_PREFIXES = [
  "Multi-Region Kubernetes Cluster",
  "Q4 Settlement Batch",
  "Automated Warehouse Pallet",
  "Zero-Trust Gateway Renewal",
  "Vector Index Compute Pool",
  "FX Hedging Tranche",
  "Cold-Chain Sensor Node",
  "SOC2 Audit Evidence Vault",
  "Edge Cache Pop Allocation",
  "APAC Supplier Rebate Accrual",
];

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

export function computeTotalValue(quantity: number, unitCost: number): number {
  const safeQty = Math.max(0, Number.isFinite(quantity) ? quantity : 0);
  const safeCost = Math.max(0, Number.isFinite(unitCost) ? unitCost : 0);
  return Math.round(safeQty * safeCost * 100) / 100;
}

export function generateLedgerDataset(
  totalRows = 55000,
  seed = 20261212
): LedgerRecord[] {
  const count = Math.max(50000, totalRows);
  const rand = createSeededRandom(seed);
  const records: LedgerRecord[] = new Array<LedgerRecord>(count);
  const baseTimestamp = Date.UTC(2026, 11, 12, 12, 0, 0);

  for (let i = 0; i < count; i++) {
    const indexNumber = i + 1;
    const prefix = SUBJECT_PREFIXES[i % SUBJECT_PREFIXES.length];
    const department = DEPARTMENTS[Math.floor(rand() * DEPARTMENTS.length)];
    const category = CATEGORIES[(i + Math.floor(rand() * 3)) % CATEGORIES.length];

    // Skew initial distribution so Kanban columns have realistic depth while keeping all 5 statuses active
    const statusRoll = rand();
    let status: WorkflowStatus = "Backlog";
    if (statusRoll < 0.26) status = "Backlog";
    else if (statusRoll < 0.5) status = "In Review";
    else if (statusRoll < 0.72) status = "Approved";
    else if (statusRoll < 0.9) status = "Settled";
    else status = "Flagged";

    const riskRoll = rand();
    let risk: RiskLevel = "Low";
    if (riskRoll < 0.45) risk = "Low";
    else if (riskRoll < 0.75) risk = "Medium";
    else if (riskRoll < 0.92) risk = "High";
    else risk = "Critical";

    const quantity = Math.max(1, Math.round(5 + rand() * 495));
    const unitCost = Math.round((12 + rand() * 988) * 100) / 100;
    const totalValue = computeTotalValue(quantity, unitCost);
    const variancePct = Math.round((rand() * 24 - 12) * 10) / 10;
    const assignee = ASSIGNEES[Math.floor(rand() * ASSIGNEES.length)];
    const offsetMinutes = (count - i) * 3;
    const updatedAt = new Date(
      baseTimestamp - offsetMinutes * 60 * 1000
    ).toISOString();

    records[i] = {
      id: `rec-${indexNumber.toString().padStart(6, "0")}`,
      code: `FIN-${(100000 + indexNumber).toString()}`,
      title: `${prefix} #${indexNumber}`,
      department,
      category,
      status,
      risk,
      quantity,
      unitCost,
      totalValue,
      variancePct,
      assignee,
      updatedAt,
      updatedBy: assignee,
      version: 1,
    };
  }

  return records;
}

export function getStatusList(): WorkflowStatus[] {
  return STATUSES;
}

export function getCategoryList(): CategoryType[] {
  return CATEGORIES;
}

export function getRiskList(): RiskLevel[] {
  return RISKS;
}