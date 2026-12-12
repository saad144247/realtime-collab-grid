export type WorkflowStatus =
  | "Backlog"
  | "In Review"
  | "Approved"
  | "Settled"
  | "Flagged";

export type CategoryType =
  | "Cloud Infra"
  | "Supply Ledger"
  | "Treasury Ops"
  | "Vendor Contracts"
  | "Inventory SKU";

export type RiskLevel = "Low" | "Medium" | "High" | "Critical";

export interface LedgerRecord {
  id: string;
  code: string;
  title: string;
  department: string;
  category: CategoryType;
  status: WorkflowStatus;
  risk: RiskLevel;
  quantity: number;
  unitCost: number;
  totalValue: number;
  variancePct: number;
  assignee: string;
  updatedAt: string;
  updatedBy: string;
  version: number;
}

export interface CollaboratorPresence {
  clientId: string;
  name: string;
  role: string;
  color: string;
  roomId: string;
  activeView: "grid" | "kanban" | "split";
  focusedRowId: string | null;
  lastSeen: number;
}

export interface ActivityEvent {
  id: string;
  roomId: string;
  actorName: string;
  actorColor: string;
  summary: string;
  rowId?: string;
  timestamp: number;
}

export interface RowUpdatePayload {
  roomId: string;
  rowId: string;
  patch: Partial<
    Pick<
      LedgerRecord,
      | "title"
      | "department"
      | "category"
      | "status"
      | "risk"
      | "quantity"
      | "unitCost"
      | "assignee"
    >
  >;
  actor: {
    clientId: string;
    name: string;
    color: string;
  };
  clientMutationId: string;
}

export interface ServerToClientEvents {
  "workspace:init": (payload: {
    roomId: string;
    totalCount: number;
    sampleRows: LedgerRecord[];
    presence: CollaboratorPresence[];
    recentActivity: ActivityEvent[];
  }) => void;
  "workspace:page-response": (payload: {
    roomId: string;
    offset: number;
    limit: number;
    totalCount: number;
    rows: LedgerRecord[];
  }) => void;
  "workspace:row-updated": (payload: {
    roomId: string;
    row: LedgerRecord;
    activity: ActivityEvent;
    originClientId: string;
    clientMutationId: string;
  }) => void;
  "workspace:row-created": (payload: {
    roomId: string;
    row: LedgerRecord;
    activity: ActivityEvent;
    originClientId: string;
    clientMutationId: string;
  }) => void;
  "workspace:presence-sync": (payload: {
    roomId: string;
    presence: CollaboratorPresence[];
  }) => void;
  "workspace:activity-append": (payload: {
    roomId: string;
    activity: ActivityEvent;
  }) => void;
}

export interface ClientToServerEvents {
  "workspace:join": (payload: {
    roomId: string;
    user: {
      clientId: string;
      name: string;
      role: string;
      color: string;
      activeView: "grid" | "kanban" | "split";
      focusedRowId?: string | null;
    };
  }) => void;
  "workspace:presence-update": (payload: {
    roomId: string;
    clientId: string;
    activeView?: "grid" | "kanban" | "split";
    focusedRowId?: string | null;
  }) => void;
  "workspace:request-page": (payload: {
    roomId: string;
    offset: number;
    limit: number;
    search?: string;
    statusFilter?: WorkflowStatus | "ALL";
    categoryFilter?: CategoryType | "ALL";
  }) => void;
  "workspace:update-row": (payload: RowUpdatePayload) => void;
  "workspace:create-row": (payload: {
    roomId: string;
    draft: Omit<
      LedgerRecord,
      "id" | "code" | "totalValue" | "updatedAt" | "updatedBy" | "version"
    >;
    actor: {
      clientId: string;
      name: string;
      color: string;
    };
    clientMutationId: string;
  }) => void;
}