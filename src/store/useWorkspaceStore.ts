"use client";

import { create } from "zustand";
import { computeTotalValue } from "@/lib/dataset";
import type {
  ActivityEvent,
  CategoryType,
  CollaboratorPresence,
  LedgerRecord,
  WorkflowStatus,
} from "@/types/workspace";

export type ViewMode = "split" | "grid" | "kanban";

export interface CurrentUserIdentity {
  clientId: string;
  name: string;
  role: string;
  color: string;
}

interface PendingMutationSnapshot {
  rowId: string;
  previousRow: LedgerRecord | null;
  isCreation: boolean;
}

interface WorkspaceStoreState {
  roomId: string;
  user: CurrentUserIdentity;
  connected: boolean;
  viewMode: ViewMode;
  totalRowsCount: number;
  recordsById: Record<string, LedgerRecord>;
  orderedIds: string[];
  presence: CollaboratorPresence[];
  activityFeed: ActivityEvent[];
  searchQuery: string;
  statusFilter: WorkflowStatus | "ALL";
  categoryFilter: CategoryType | "ALL";
  selectedRowId: string | null;
  pendingMutations: Record<string, PendingMutationSnapshot>;

  setConnected: (connected: boolean) => void;
  setRoomId: (roomId: string) => void;
  setUserName: (name: string) => void;
  setViewMode: (viewMode: ViewMode) => void;
  setSearchQuery: (query: string) => void;
  setStatusFilter: (status: WorkflowStatus | "ALL") => void;
  setCategoryFilter: (category: CategoryType | "ALL") => void;
  setSelectedRowId: (rowId: string | null) => void;

  hydrateWorkspace: (payload: {
    roomId: string;
    totalCount: number;
    sampleRows: LedgerRecord[];
    presence: CollaboratorPresence[];
    recentActivity: ActivityEvent[];
  }) => void;

  mergeRowsPage: (rows: LedgerRecord[], totalCount?: number) => void;
  setPresenceList: (presence: CollaboratorPresence[]) => void;
  pushActivity: (event: ActivityEvent) => void;

  applyOptimisticRowUpdate: (
    clientMutationId: string,
    rowId: string,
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
    >
  ) => void;

  applyOptimisticRowCreate: (
    clientMutationId: string,
    tempRow: LedgerRecord
  ) => void;

  confirmMutation: (
    clientMutationId: string,
    serverRow: LedgerRecord,
    isCreation: boolean
  ) => void;

  rollbackMutation: (clientMutationId: string) => void;

  applyRemoteRowUpdate: (row: LedgerRecord, activity?: ActivityEvent) => void;
  applyRemoteRowCreate: (row: LedgerRecord, activity?: ActivityEvent) => void;
}

const AVATAR_COLORS = [
  "#38bdf8",
  "#34d399",
  "#f472b6",
  "#fbbf24",
  "#a78bfa",
  "#fb7185",
];

function createDefaultUser(): CurrentUserIdentity {
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const color = AVATAR_COLORS[randomSuffix % AVATAR_COLORS.length];
  return {
    clientId: `client-${randomSuffix}-${Date.now().toString(36)}`,
    name: `Analyst #${randomSuffix}`,
    role: "Lead Operations Reviewer",
    color,
  };
}

export const useWorkspaceStore = create<WorkspaceStoreState>((set, get) => ({
  roomId: "ops-ledger-main",
  user: createDefaultUser(),
  connected: false,
  viewMode: "split",
  totalRowsCount: 55000,
  recordsById: {},
  orderedIds: [],
  presence: [],
  activityFeed: [],
  searchQuery: "",
  statusFilter: "ALL",
  categoryFilter: "ALL",
  selectedRowId: null,
  pendingMutations: {},

  setConnected: (connected) => set({ connected }),

  setRoomId: (roomId) =>
    set({
      roomId: roomId.trim() || "ops-ledger-main",
      selectedRowId: null,
    }),

  setUserName: (name) =>
    set((state) => ({
      user: {
        ...state.user,
        name: name.trim() || state.user.name,
      },
    })),

  setViewMode: (viewMode) => set({ viewMode }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setStatusFilter: (statusFilter) => set({ statusFilter }),
  setCategoryFilter: (categoryFilter) => set({ categoryFilter }),
  setSelectedRowId: (selectedRowId) => set({ selectedRowId }),

  hydrateWorkspace: ({
    roomId,
    totalCount,
    sampleRows,
    presence,
    recentActivity,
  }) => {
    const nextById: Record<string, LedgerRecord> = {};
    const nextIds: string[] = [];
    for (const row of sampleRows) {
      nextById[row.id] = row;
      nextIds.push(row.id);
    }

    set({
      roomId,
      totalRowsCount: totalCount,
      recordsById: nextById,
      orderedIds: nextIds,
      presence,
      activityFeed: recentActivity,
    });
  },

  mergeRowsPage: (rows, totalCount) =>
    set((state) => {
      const nextById = { ...state.recordsById };
      const existingSet = new Set(state.orderedIds);
      const nextIds = [...state.orderedIds];

      for (const row of rows) {
        nextById[row.id] = row;
        if (!existingSet.has(row.id)) {
          existingSet.add(row.id);
          nextIds.push(row.id);
        }
      }

      return {
        recordsById: nextById,
        orderedIds: nextIds,
        totalRowsCount:
          totalCount !== undefined ? totalCount : state.totalRowsCount,
      };
    }),

  setPresenceList: (presence) => set({ presence }),

  pushActivity: (event) =>
    set((state) => ({
      activityFeed: [
        event,
        ...state.activityFeed.filter((item) => item.id !== event.id),
      ].slice(0, 40),
    })),

  applyOptimisticRowUpdate: (clientMutationId, rowId, patch) =>
    set((state) => {
      const target = state.recordsById[rowId];
      if (!target) return state;

      const nextQty =
        patch.quantity !== undefined
          ? Math.max(1, Math.round(patch.quantity))
          : target.quantity;
      const nextCost =
        patch.unitCost !== undefined
          ? Math.max(0, Math.round(patch.unitCost * 100) / 100)
          : target.unitCost;

      const optimisticRow: LedgerRecord = {
        ...target,
        ...patch,
        quantity: nextQty,
        unitCost: nextCost,
        totalValue: computeTotalValue(nextQty, nextCost),
        updatedAt: new Date().toISOString(),
        updatedBy: `${state.user.name} (optimistic)`,
        version: target.version + 1,
      };

      return {
        recordsById: {
          ...state.recordsById,
          [rowId]: optimisticRow,
        },
        pendingMutations: {
          ...state.pendingMutations,
          [clientMutationId]: {
            rowId,
            previousRow: { ...target },
            isCreation: false,
          },
        },
      };
    }),

  applyOptimisticRowCreate: (clientMutationId, tempRow) =>
    set((state) => ({
      recordsById: {
        ...state.recordsById,
        [tempRow.id]: tempRow,
      },
      orderedIds: [tempRow.id, ...state.orderedIds],
      totalRowsCount: state.totalRowsCount + 1,
      pendingMutations: {
        ...state.pendingMutations,
        [clientMutationId]: {
          rowId: tempRow.id,
          previousRow: null,
          isCreation: true,
        },
      },
    })),

  confirmMutation: (clientMutationId, serverRow, isCreation) =>
    set((state) => {
      const pending = state.pendingMutations[clientMutationId];
      const nextPending = { ...state.pendingMutations };
      delete nextPending[clientMutationId];

      const nextById = { ...state.recordsById };
      let nextIds = [...state.orderedIds];

      if (isCreation && pending) {
        delete nextById[pending.rowId];
        nextIds = nextIds.filter((id) => id !== pending.rowId);
      }

      nextById[serverRow.id] = serverRow;
      if (!nextIds.includes(serverRow.id)) {
        nextIds = [serverRow.id, ...nextIds];
      }

      return {
        recordsById: nextById,
        orderedIds: nextIds,
        pendingMutations: nextPending,
      };
    }),

  rollbackMutation: (clientMutationId) =>
    set((state) => {
      const pending = state.pendingMutations[clientMutationId];
      if (!pending) return state;

      const nextPending = { ...state.pendingMutations };
      delete nextPending[clientMutationId];

      const nextById = { ...state.recordsById };
      let nextIds = [...state.orderedIds];

      if (pending.isCreation) {
        delete nextById[pending.rowId];
        nextIds = nextIds.filter((id) => id !== pending.rowId);
      } else if (pending.previousRow) {
        nextById[pending.rowId] = pending.previousRow;
      }

      return {
        recordsById: nextById,
        orderedIds: nextIds,
        pendingMutations: nextPending,
      };
    }),

  applyRemoteRowUpdate: (row, activity) => {
    const state = get();
    const exists = Boolean(state.recordsById[row.id]);
    set((prev) => ({
      recordsById: {
        ...prev.recordsById,
        [row.id]: row,
      },
      orderedIds: exists ? prev.orderedIds : [row.id, ...prev.orderedIds],
      activityFeed: activity
        ? [
            activity,
            ...prev.activityFeed.filter((item) => item.id !== activity.id),
          ].slice(0, 40)
        : prev.activityFeed,
    }));
  },

  applyRemoteRowCreate: (row, activity) =>
    set((prev) => {
      const alreadyPresent = Boolean(prev.recordsById[row.id]);
      return {
        recordsById: {
          ...prev.recordsById,
          [row.id]: row,
        },
        orderedIds: alreadyPresent
          ? prev.orderedIds
          : [row.id, ...prev.orderedIds],
        totalRowsCount: alreadyPresent
          ? prev.totalRowsCount
          : prev.totalRowsCount + 1,
        activityFeed: activity
          ? [
              activity,
              ...prev.activityFeed.filter((item) => item.id !== activity.id),
            ].slice(0, 40)
          : prev.activityFeed,
      };
    }),
}));