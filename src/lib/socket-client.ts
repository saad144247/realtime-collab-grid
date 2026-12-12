"use client";

import { io, Socket } from "socket.io-client";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "@/types/workspace";

export type WorkspaceSocket = Socket<
  ServerToClientEvents,
  ClientToServerEvents
>;

let socketInstance: WorkspaceSocket | null = null;

export function getWorkspaceSocket(): WorkspaceSocket {
  if (socketInstance) {
    return socketInstance;
  }

  const url =
    typeof window !== "undefined"
      ? process.env.NEXT_PUBLIC_SOCKET_URL || window.location.origin
      : "http://localhost:3000";

  socketInstance = io(url, {
    path: "/api/socket",
    transports: ["websocket", "polling"],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 15,
    reconnectionDelay: 500,
  });

  return socketInstance;
}