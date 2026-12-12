"use client";

import { useCallback, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getWorkspaceSocket } from "@/lib/socket-client";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type {
  CategoryType,
  LedgerRecord,
  WorkflowStatus,
} from "@/types/workspace";

interface UpdateRowInput {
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
}

interface CreateRowInput {
  title: string;
  department: string;
  category: CategoryType;
  status: WorkflowStatus;
  risk: LedgerRecord["risk"];
  quantity: number;
  unitCost: number;
  variancePct: number;
  assignee: string;
}

const PREFS_STORAGE_KEY = "rtcg_workspace_prefs_v1";

function loadSavedPrefs(): {
  roomId?: string;
  userName?: string;
  viewMode?: "split" | "grid" | "kanban";
} | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function savePrefs(prefs: {
  roomId: string;
  userName: string;
  viewMode: "split" | "grid" | "kanban";
}) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function useWorkspaceQuery() {
  const queryClient = useQueryClient();

  const roomId = useWorkspaceStore((s) => s.roomId);
  const user = useWorkspaceStore((s) => s.user);
  const viewMode = useWorkspaceStore((s) => s.viewMode);
  const selectedRowId = useWorkspaceStore((s) => s.selectedRowId);
  const searchQuery = useWorkspaceStore((s) => s.searchQuery);
  const statusFilter = useWorkspaceStore((s) => s.statusFilter);
  const categoryFilter = useWorkspaceStore((s) => s.categoryFilter);

  const setConnected = useWorkspaceStore((s) => s.setConnected);
  const setRoomId = useWorkspaceStore((s) => s.setRoomId);
  const setUserName = useWorkspaceStore((s) => s.setUserName);
  const setViewMode = useWorkspaceStore((s) => s.setViewMode);
  const hydrateWorkspace = useWorkspaceStore((s) => s.hydrateWorkspace);
  const mergeRowsPage = useWorkspaceStore((s) => s.mergeRowsPage);
  const setPresenceList = useWorkspaceStore((s) => s.setPresenceList);
  const applyOptimisticRowUpdate = useWorkspaceStore(
    (s) => s.applyOptimisticRowUpdate
  );
  const applyOptimisticRowCreate = useWorkspaceStore(
    (s) => s.applyOptimisticRowCreate
  );
  const confirmMutation = useWorkspaceStore((s) => s.confirmMutation);
  const rollbackMutation = useWorkspaceStore((s) => s.rollbackMutation);
  const applyRemoteRowUpdate = useWorkspaceStore((s) => s.applyRemoteRowUpdate);
  const applyRemoteRowCreate = useWorkspaceStore((s) => s.applyRemoteRowCreate);

  // Restore saved room, name, and viewMode on mount
  useEffect(() => {
    const saved = loadSavedPrefs();
    if (!saved) return;
    if (saved.roomId) setRoomId(saved.roomId);
    if (saved.userName) setUserName(saved.userName);
    if (saved.viewMode) setViewMode(saved.viewMode);
  }, [setRoomId, setUserName, setViewMode]);

  // Persist room, name, and viewMode changes in localStorage
  useEffect(() => {
    savePrefs({
      roomId,
      userName: user.name,
      viewMode,
    });
  }, [roomId, user.name, viewMode]);

  const fetchFromRestApi = useCallback(
    async (offset: number, limit: number) => {
      const params = new URLSearchParams({
        roomId,
        offset: String(offset),
        limit: String(limit),
        search: searchQuery,
        statusFilter,
        categoryFilter,
      });
      const res = await fetch(`/api/records?${params.toString()}`);
      if (!res.ok) {
        throw new Error("Failed to fetch ledger records");
      }
      const data = (await res.json()) as {
        roomId: string;
        totalCount: number;
        offset: number;
        limit: number;
        rows: LedgerRecord[];
      };

      const currentState = useWorkspaceStore.getState();
      if (currentState.orderedIds.length === 0 && offset === 0) {
        hydrateWorkspace({
          roomId: data.roomId,
          totalCount: data.totalCount,
          sampleRows: data.rows,
          presence: [
            {
              clientId: user.clientId,
              name: user.name,
              role: user.role,
              color: user.color,
              roomId: data.roomId,
              activeView: viewMode,
              focusedRowId: selectedRowId,
              lastSeen: Date.now(),
            },
          ],
          recentActivity: [
            {
              id: `act-rest-${Date.now()}`,
              roomId: data.roomId,
              actorName: "Ledger API",
              actorColor: "#38bdf8",
              summary: `Loaded ${data.totalCount.toLocaleString()} records for room "${data.roomId}"`,
              timestamp: Date.now(),
            },
          ],
        });
      } else {
        mergeRowsPage(data.rows, data.totalCount);
      }

      return data;
    },
    [
      roomId,
      searchQuery,
      statusFilter,
      categoryFilter,
      user,
      viewMode,
      selectedRowId,
      hydrateWorkspace,
      mergeRowsPage,
    ]
  );

  const roomQuery = useQuery({
    queryKey: [
      "workspace-room",
      roomId,
      searchQuery,
      statusFilter,
      categoryFilter,
    ],
    queryFn: async () => {
      const socket = getWorkspaceSocket();
      if (socket.connected) {
        socket.emit("workspace:request-page", {
          roomId,
          offset: 0,
          limit: 400,
          search: searchQuery,
          statusFilter,
          categoryFilter,
        });
      }
      return fetchFromRestApi(0, 400);
    },
    staleTime: 1000 * 30,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    const socket = getWorkspaceSocket();

    const handleConnect = () => {
      setConnected(true);
      socket.emit("workspace:join", {
        roomId,
        user: {
          ...user,
          activeView: viewMode,
          focusedRowId: selectedRowId,
        },
      });
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    const handleInit = (payload: {
      roomId: string;
      totalCount: number;
      sampleRows: LedgerRecord[];
      presence: ReturnType<typeof useWorkspaceStore.getState>["presence"];
      recentActivity: ReturnType<
        typeof useWorkspaceStore.getState
      >["activityFeed"];
    }) => {
      if (payload.roomId !== roomId) return;
      hydrateWorkspace(payload);
      queryClient.invalidateQueries({ queryKey: ["workspace-room", roomId] });
    };

    const handlePageResponse = (payload: {
      roomId: string;
      offset: number;
      limit: number;
      totalCount: number;
      rows: LedgerRecord[];
    }) => {
      if (payload.roomId !== roomId) return;
      mergeRowsPage(payload.rows, payload.totalCount);
    };

    const handleRowUpdated = (payload: {
      roomId: string;
      row: LedgerRecord;
      activity: ReturnType<
        typeof useWorkspaceStore.getState
      >["activityFeed"][number];
      originClientId: string;
      clientMutationId: string;
    }) => {
      if (payload.roomId !== roomId) return;
      if (payload.originClientId === user.clientId) {
        confirmMutation(payload.clientMutationId, payload.row, false);
      } else {
        applyRemoteRowUpdate(payload.row, payload.activity);
      }
    };

    const handleRowCreated = (payload: {
      roomId: string;
      row: LedgerRecord;
      activity: ReturnType<
        typeof useWorkspaceStore.getState
      >["activityFeed"][number];
      originClientId: string;
      clientMutationId: string;
    }) => {
      if (payload.roomId !== roomId) return;
      if (payload.originClientId === user.clientId) {
        confirmMutation(payload.clientMutationId, payload.row, true);
      } else {
        applyRemoteRowCreate(payload.row, payload.activity);
      }
    };

    const handlePresenceSync = (payload: {
      roomId: string;
      presence: ReturnType<typeof useWorkspaceStore.getState>["presence"];
    }) => {
      if (payload.roomId !== roomId) return;
      setPresenceList(payload.presence);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("workspace:init", handleInit);
    socket.on("workspace:page-response", handlePageResponse);
    socket.on("workspace:row-updated", handleRowUpdated);
    socket.on("workspace:row-created", handleRowCreated);
    socket.on("workspace:presence-sync", handlePresenceSync);

    if (socket.connected) {
      handleConnect();
    } else {
      void fetchFromRestApi(0, 400);
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("workspace:init", handleInit);
      socket.off("workspace:page-response", handlePageResponse);
      socket.off("workspace:row-updated", handleRowUpdated);
      socket.off("workspace:row-created", handleRowCreated);
      socket.off("workspace:presence-sync", handlePresenceSync);
    };
  }, [
    roomId,
    user,
    viewMode,
    selectedRowId,
    queryClient,
    setConnected,
    hydrateWorkspace,
    mergeRowsPage,
    setPresenceList,
    confirmMutation,
    applyRemoteRowUpdate,
    applyRemoteRowCreate,
    fetchFromRestApi,
  ]);

  useEffect(() => {
    const socket = getWorkspaceSocket();
    if (!socket.connected) return;
    socket.emit("workspace:presence-update", {
      roomId,
      clientId: user.clientId,
      activeView: viewMode,
      focusedRowId: selectedRowId,
    });
  }, [roomId, user.clientId, viewMode, selectedRowId]);

  const requestPage = useCallback(
    (offset: number, limit = 500) => {
      const socket = getWorkspaceSocket();
      if (socket.connected) {
        socket.emit("workspace:request-page", {
          roomId,
          offset,
          limit,
          search: searchQuery,
          statusFilter,
          categoryFilter,
        });
      }
      void fetchFromRestApi(offset, limit);
    },
    [roomId, searchQuery, statusFilter, categoryFilter, fetchFromRestApi]
  );

  const updateRowMutation = useMutation<
    { clientMutationId: string },
    Error,
    UpdateRowInput,
    { clientMutationId: string }
  >({
    mutationFn: async ({ rowId, patch }) => {
      const clientMutationId = `mut-upd-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      const socket = getWorkspaceSocket();
      if (socket.connected) {
        socket.emit("workspace:update-row", {
          roomId,
          rowId,
          patch,
          actor: {
            clientId: user.clientId,
            name: user.name,
            color: user.color,
          },
          clientMutationId,
        });
      } else {
        const updatedRow = useWorkspaceStore.getState().recordsById[rowId];
        if (updatedRow) {
          confirmMutation(clientMutationId, updatedRow, false);
        }
      }
      return { clientMutationId };
    },
    onMutate: ({ rowId, patch }) => {
      const clientMutationId = `mut-upd-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      applyOptimisticRowUpdate(clientMutationId, rowId, patch);
      return { clientMutationId };
    },
    onError: (_error, _variables, context) => {
      if (context?.clientMutationId) {
        rollbackMutation(context.clientMutationId);
      }
    },
  });

  const createRowMutation = useMutation<
    { clientMutationId: string },
    Error,
    CreateRowInput,
    { clientMutationId: string }
  >({
    mutationFn: async (draft) => {
      const clientMutationId = `mut-crt-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      const socket = getWorkspaceSocket();
      if (socket.connected) {
        socket.emit("workspace:create-row", {
          roomId,
          draft,
          actor: {
            clientId: user.clientId,
            name: user.name,
            color: user.color,
          },
          clientMutationId,
        });
      } else {
        const tempId = `temp-${clientMutationId}`;
        const existing = useWorkspaceStore.getState().recordsById[tempId];
        if (existing) {
          confirmMutation(
            clientMutationId,
            { ...existing, id: `rec-${Date.now()}`, code: "FIN-LIVE" },
            true
          );
        }
      }
      return { clientMutationId };
    },
    onMutate: (draft) => {
      const clientMutationId = `mut-crt-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      const tempRow: LedgerRecord = {
        ...draft,
        id: `temp-${clientMutationId}`,
        code: "FIN-NEW",
        totalValue: Math.round(draft.quantity * draft.unitCost * 100) / 100,
        updatedAt: new Date().toISOString(),
        updatedBy: `${user.name} (optimistic)`,
        version: 1,
      };
      applyOptimisticRowCreate(clientMutationId, tempRow);
      return { clientMutationId };
    },
    onError: (_error, _variables, context) => {
      if (context?.clientMutationId) {
        rollbackMutation(context.clientMutationId);
      }
    },
  });

  return {
    isLoading: roomQuery.isLoading,
    requestPage,
    updateRow: (rowId: string, patch: UpdateRowInput["patch"]) =>
      updateRowMutation.mutate({ rowId, patch }),
    createRow: (draft: CreateRowInput) => createRowMutation.mutate(draft),
    isMutating: updateRowMutation.isPending || createRowMutation.isPending,
  };
}