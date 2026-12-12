"use client";

import React from "react";
import { AnimatePresence } from "framer-motion";
import { Activity, Eye, Radio, Users, Wifi, WifiOff } from "lucide-react";
import { PresencePillMotion } from "@/components/motion/WorkspaceMotion";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

export function PresenceBar() {
  const connected = useWorkspaceStore((s) => s.connected);
  const roomId = useWorkspaceStore((s) => s.roomId);
  const presence = useWorkspaceStore((s) => s.presence);
  const activityFeed = useWorkspaceStore((s) => s.activityFeed);
  const user = useWorkspaceStore((s) => s.user);
  const totalRowsCount = useWorkspaceStore((s) => s.totalRowsCount);
  const pendingCount = useWorkspaceStore(
    (s) => Object.keys(s.pendingMutations).length
  );

  const latestActivity = activityFeed[0];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/85 px-4 py-2.5 text-xs text-slate-200">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium ${
            connected
              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
              : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
          }`}
        >
          {connected ? (
            <Wifi className="h-3.5 w-3.5" />
          ) : (
            <WifiOff className="h-3.5 w-3.5" />
          )}
          {connected ? "Socket.IO Live" : "Reconnecting"}
        </span>

        <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-800/90 px-2.5 py-1 font-mono text-sky-300">
          <Radio className="h-3.5 w-3.5" />
          room:{roomId}
        </span>

        <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-800/90 px-2.5 py-1 text-slate-300">
          <Activity className="h-3.5 w-3.5 text-indigo-400" />
          {totalRowsCount.toLocaleString()} virtual rows
        </span>

        {pendingCount > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 text-amber-300">
            Syncing {pendingCount} optimistic mutation(s)
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-slate-400 mr-1">
          <Users className="h-3.5 w-3.5" />
          {presence.length} online
        </span>

        <AnimatePresence mode="popLayout">
          {presence.map((member) => {
            const isSelf = member.clientId === user.clientId;
            return (
              <PresencePillMotion
                key={`${member.clientId}-${member.roomId}`}
                presenceKey={`${member.clientId}-${member.roomId}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-800/90 px-2.5 py-1"
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: member.color }}
                />
                <span className="font-medium text-slate-100">
                  {member.name}
                  {isSelf ? " (You)" : ""}
                </span>
                <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-slate-400">
                  {member.activeView}
                </span>
                {member.focusedRowId && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[10px] font-mono text-sky-300"
                    title={`Editing row ${member.focusedRowId}`}
                  >
                    <Eye className="h-2.5 w-2.5" />
                    {member.focusedRowId}
                  </span>
                )}
              </PresencePillMotion>
            );
          })}
        </AnimatePresence>
      </div>

      {latestActivity && (
        <div className="w-full border-t border-slate-800/80 pt-2 flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center gap-2 truncate">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: latestActivity.actorColor }}
            />
            <span className="font-semibold text-slate-200">
              {latestActivity.actorName}
            </span>
            <span className="truncate">{latestActivity.summary}</span>
          </div>
          <span className="font-mono text-[10px] text-slate-500 shrink-0 ml-2">
            {new Date(latestActivity.timestamp).toLocaleTimeString()}
          </span>
        </div>
      )}
    </div>
  );
}