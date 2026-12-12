import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import {
  computeTotalValue,
  generateLedgerDataset,
} from "../lib/dataset";
import type {
  ActivityEvent,
  ClientToServerEvents,
  CollaboratorPresence,
  LedgerRecord,
  ServerToClientEvents,
} from "../types/workspace";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "0.0.0.0";
const port = Number.parseInt(process.env.PORT || "3000", 10);

const nextApp = next({ dev, hostname, port });
const handle = nextApp.getRequestHandler();

interface RoomState {
  roomId: string;
  records: LedgerRecord[];
  recordIndexById: Map<string, number>;
  presenceBySocketId: Map<string, CollaboratorPresence>;
  activity: ActivityEvent[];
  nextSeq: number;
}

const DEFAULT_ROOM_ID = "ops-ledger-main";
const roomStates = new Map<string, RoomState>();

function getOrCreateRoomState(roomId: string): RoomState {
  const normalizedRoom = roomId.trim() || DEFAULT_ROOM_ID;
  const existing = roomStates.get(normalizedRoom);
  if (existing) {
    return existing;
  }

  // Generate 55,000 realistic operational/financial/inventory records per room
  const seedOffset =
    normalizedRoom
      .split("")
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0) * 101;
  const records = generateLedgerDataset(55000, 20261212 + seedOffset);
  const recordIndexById = new Map<string, number>();

  for (let i = 0; i < records.length; i++) {
    recordIndexById.set(records[i].id, i);
  }

  const initialActivity: ActivityEvent[] = [
    {
      id: `act-init-${Date.now()}`,
      roomId: normalizedRoom,
      actorName: "System Engine",
      actorColor: "#38bdf8",
      summary: `Initialized ${records.length.toLocaleString()} live ledger rows in room "${normalizedRoom}"`,
      timestamp: Date.now(),
    },
  ];

  const created: RoomState = {
    roomId: normalizedRoom,
    records,
    recordIndexById,
    presenceBySocketId: new Map<string, CollaboratorPresence>(),
    activity: initialActivity,
    nextSeq: records.length + 1,
  };

  roomStates.set(normalizedRoom, created);
  return created;
}

function broadcastPresence(
  io: Server<ClientToServerEvents, ServerToClientEvents>,
  room: RoomState
): void {
  const presenceList = Array.from(room.presenceBySocketId.values()).sort(
    (a, b) => a.name.localeCompare(b.name)
  );
  io.to(room.roomId).emit("workspace:presence-sync", {
    roomId: room.roomId,
    presence: presenceList,
  });
}

function appendActivity(
  io: Server<ClientToServerEvents, ServerToClientEvents>,
  room: RoomState,
  event: ActivityEvent
): void {
  room.activity = [event, ...room.activity].slice(0, 40);
  io.to(room.roomId).emit("workspace:activity-append", {
    roomId: room.roomId,
    activity: event,
  });
}

nextApp.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    handle(req, res);
  });

  const io = new Server<ClientToServerEvents, ServerToClientEvents>(
    httpServer,
    {
      path: "/api/socket",
      cors: {
        origin: "*",
        methods: ["GET", "POST"],
      },
    }
  );

  // Pre-warm default room dataset so initial connections are instant
  getOrCreateRoomState(DEFAULT_ROOM_ID);

  io.on("connection", (socket) => {
    let joinedRoomId = DEFAULT_ROOM_ID;

    socket.on("workspace:join", ({ roomId, user }) => {
      const targetRoom = roomId.trim() || DEFAULT_ROOM_ID;

      if (joinedRoomId && joinedRoomId !== targetRoom) {
        const previousRoom = roomStates.get(joinedRoomId);
        if (previousRoom) {
          previousRoom.presenceBySocketId.delete(socket.id);
          socket.leave(joinedRoomId);
          broadcastPresence(io, previousRoom);
        }
      }

      joinedRoomId = targetRoom;
      socket.join(targetRoom);

      const room = getOrCreateRoomState(targetRoom);
      const collaborator: CollaboratorPresence = {
        clientId: user.clientId,
        name: user.name,
        role: user.role,
        color: user.color,
        roomId: targetRoom,
        activeView: user.activeView,
        focusedRowId: user.focusedRowId ?? null,
        lastSeen: Date.now(),
      };

      room.presenceBySocketId.set(socket.id, collaborator);

      socket.emit("workspace:init", {
        roomId: targetRoom,
        totalCount: room.records.length,
        sampleRows: room.records.slice(0, 250),
        presence: Array.from(room.presenceBySocketId.values()),
        recentActivity: room.activity,
      });

      broadcastPresence(io, room);

      appendActivity(io, room, {
        id: `act-join-${socket.id}-${Date.now()}`,
        roomId: targetRoom,
        actorName: user.name,
        actorColor: user.color,
        summary: `joined "${targetRoom}" (${user.role})`,
        timestamp: Date.now(),
      });
    });

    socket.on(
      "workspace:presence-update",
      ({ roomId, clientId, activeView, focusedRowId }) => {
        const room = getOrCreateRoomState(roomId);
        const existing = room.presenceBySocketId.get(socket.id);
        if (!existing || existing.clientId !== clientId) return;

        room.presenceBySocketId.set(socket.id, {
          ...existing,
          activeView: activeView ?? existing.activeView,
          focusedRowId:
            focusedRowId !== undefined ? focusedRowId : existing.focusedRowId,
          lastSeen: Date.now(),
        });

        broadcastPresence(io, room);
      }
    );

    socket.on(
      "workspace:request-page",
      ({ roomId, offset, limit, search, statusFilter, categoryFilter }) => {
        const room = getOrCreateRoomState(roomId);
        const safeOffset = Math.max(0, Math.floor(offset));
        const safeLimit = Math.min(2000, Math.max(1, Math.floor(limit)));
        const normalizedSearch = (search || "").trim().toLowerCase();

        const hasSearch = normalizedSearch.length > 0;
        const hasStatus = statusFilter && statusFilter !== "ALL";
        const hasCategory = categoryFilter && categoryFilter !== "ALL";

        if (!hasSearch && !hasStatus && !hasCategory) {
          const rows = room.records.slice(
            safeOffset,
            safeOffset + safeLimit
          );
          socket.emit("workspace:page-response", {
            roomId: room.roomId,
            offset: safeOffset,
            limit: safeLimit,
            totalCount: room.records.length,
            rows,
          });
          return;
        }

        const matched: LedgerRecord[] = [];
        for (let i = 0; i < room.records.length; i++) {
          const item = room.records[i];
          if (hasStatus && item.status !== statusFilter) continue;
          if (hasCategory && item.category !== categoryFilter) continue;
          if (hasSearch) {
            const hay = `${item.code} ${item.title} ${item.department} ${item.assignee} ${item.id}`.toLowerCase();
            if (!hay.includes(normalizedSearch)) continue;
          }
          matched.push(item);
        }

        socket.emit("workspace:page-response", {
          roomId: room.roomId,
          offset: safeOffset,
          limit: safeLimit,
          totalCount: matched.length,
          rows: matched.slice(safeOffset, safeOffset + safeLimit),
        });
      }
    );

    socket.on(
      "workspace:update-row",
      ({ roomId, rowId, patch, actor, clientMutationId }) => {
        const room = getOrCreateRoomState(roomId);
        const idx = room.recordIndexById.get(rowId);
        if (idx === undefined) return;

        const current = room.records[idx];
        const nextQty =
          patch.quantity !== undefined
            ? Math.max(1, Math.round(patch.quantity))
            : current.quantity;
        const nextCost =
          patch.unitCost !== undefined
            ? Math.max(0, Math.round(patch.unitCost * 100) / 100)
            : current.unitCost;

        const updated: LedgerRecord = {
          ...current,
          ...patch,
          quantity: nextQty,
          unitCost: nextCost,
          totalValue: computeTotalValue(nextQty, nextCost),
          updatedAt: new Date().toISOString(),
          updatedBy: actor.name,
          version: current.version + 1,
        };

        room.records[idx] = updated;

        const changes: string[] = [];
        if (patch.status && patch.status !== current.status) {
          changes.push(`status -> ${patch.status}`);
        }
        if (patch.risk && patch.risk !== current.risk) {
          changes.push(`risk -> ${patch.risk}`);
        }
        if (patch.quantity !== undefined && patch.quantity !== current.quantity) {
          changes.push(`qty -> ${nextQty}`);
        }
        if (patch.unitCost !== undefined && patch.unitCost !== current.unitCost) {
          changes.push(`cost -> $${nextCost.toFixed(2)}`);
        }
        if (patch.assignee && patch.assignee !== current.assignee) {
          changes.push(`owner -> ${patch.assignee}`);
        }
        if (patch.title && patch.title !== current.title) {
          changes.push(`title updated`);
        }

        const activity: ActivityEvent = {
          id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          roomId: room.roomId,
          actorName: actor.name,
          actorColor: actor.color,
          summary: `updated ${updated.code}${
            changes.length > 0 ? ` (${changes.join(", ")})` : ""
          }`,
          rowId: updated.id,
          timestamp: Date.now(),
        };

        appendActivity(io, room, activity);

        io.to(room.roomId).emit("workspace:row-updated", {
          roomId: room.roomId,
          row: updated,
          activity,
          originClientId: actor.clientId,
          clientMutationId,
        });
      }
    );

    socket.on(
      "workspace:create-row",
      ({ roomId, draft, actor, clientMutationId }) => {
        const room = getOrCreateRoomState(roomId);
        const seq = room.nextSeq++;
        const nextQty = Math.max(1, Math.round(draft.quantity));
        const nextCost = Math.max(0, Math.round(draft.unitCost * 100) / 100);

        const newRecord: LedgerRecord = {
          ...draft,
          id: `rec-${seq.toString().padStart(6, "0")}`,
          code: `FIN-${(100000 + seq).toString()}`,
          quantity: nextQty,
          unitCost: nextCost,
          totalValue: computeTotalValue(nextQty, nextCost),
          updatedAt: new Date().toISOString(),
          updatedBy: actor.name,
          version: 1,
        };

        room.records.unshift(newRecord);
        room.recordIndexById.clear();
        for (let i = 0; i < room.records.length; i++) {
          room.recordIndexById.set(room.records[i].id, i);
        }

        const activity: ActivityEvent = {
          id: `act-create-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          roomId: room.roomId,
          actorName: actor.name,
          actorColor: actor.color,
          summary: `created ${newRecord.code} ("${newRecord.title}")`,
          rowId: newRecord.id,
          timestamp: Date.now(),
        };

        appendActivity(io, room, activity);

        io.to(room.roomId).emit("workspace:row-created", {
          roomId: room.roomId,
          row: newRecord,
          activity,
          originClientId: actor.clientId,
          clientMutationId,
        });
      }
    );

    socket.on("disconnect", () => {
      const room = roomStates.get(joinedRoomId);
      if (room) {
        const leaving = room.presenceBySocketId.get(socket.id);
        room.presenceBySocketId.delete(socket.id);
        broadcastPresence(io, room);

        if (leaving) {
          appendActivity(io, room, {
            id: `act-leave-${socket.id}-${Date.now()}`,
            roomId: room.roomId,
            actorName: leaving.name,
            actorColor: leaving.color,
            summary: `left "${room.roomId}"`,
            timestamp: Date.now(),
          });
        }
      }
    });
  });

  httpServer.listen(port, hostname, () => {
    console.log(
      `> Real-Time Collaborative Workspace & Live Data Grid running on http://${hostname}:${port}`
    );
  });
});