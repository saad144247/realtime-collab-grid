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

  // TanStack Query tracks room synchronization metadata & triggers page hydration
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
      socket.emit("workspace:request-page", {
        roomId,
        offset: 0,
        limit: 400,
        search: searchQuery,
        statusFilter,
        categoryFilter,
      });
      return {
        roomId,
        requestedAt: Date.now(),
      };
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
      socket.emit("workspace:request-page", {
        roomId,
        offset,
        limit,
        search: searchQuery,
        statusFilter,
        categoryFilter,
      });
    },
    [roomId, searchQuery, statusFilter, categoryFilter]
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