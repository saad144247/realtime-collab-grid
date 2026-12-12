"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ArrowRight, DollarSign, Layers, ShieldAlert } from "lucide-react";
import { KanbanCardMotion } from "@/components/motion/WorkspaceMotion";
import { getStatusList } from "@/lib/dataset";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type { LedgerRecord, WorkflowStatus } from "@/types/workspace";

interface KanbanBoardProps {
  onUpdateRow: (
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
}

const STATUS_STYLES: Record<WorkflowStatus, string> = {
  Backlog: "border-slate-700 bg-slate-900/70",
  "In Review": "border-sky-500/40 bg-sky-950/20",
  Approved: "border-emerald-500/40 bg-emerald-950/20",
  Settled: "border-indigo-500/40 bg-indigo-950/20",
  Flagged: "border-rose-500/40 bg-rose-950/20",
};

const RISK_BADGE: Record<LedgerRecord["risk"], string> = {
  Low: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Medium: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  High: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  Critical: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

export function KanbanBoard({ onUpdateRow }: KanbanBoardProps) {
  const recordsById = useWorkspaceStore((s) => s.recordsById);
  const orderedIds = useWorkspaceStore((s) => s.orderedIds);
  const searchQuery = useWorkspaceStore((s) => s.searchQuery);
  const categoryFilter = useWorkspaceStore((s) => s.categoryFilter);
  const selectedRowId = useWorkspaceStore((s) => s.selectedRowId);
  const setSelectedRowId = useWorkspaceStore((s) => s.setSelectedRowId);
  const presence = useWorkspaceStore((s) => s.presence);

  const [draggedRowId, setDraggedRowId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<WorkflowStatus | null>(
    null
  );

  const statuses = useMemo(() => getStatusList(), []);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: LedgerRecord[] = [];
    for (const id of orderedIds) {
      const rec = recordsById[id];
      if (!rec) continue;
      if (categoryFilter !== "ALL" && rec.category !== categoryFilter) continue;
      if (q) {
        const hay =
          `${rec.code} ${rec.title} ${rec.department} ${rec.assignee}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      list.push(rec);
    }
    return list;
  }, [recordsById, orderedIds, searchQuery, categoryFilter]);

  const groupedByStatus = useMemo(() => {
    const map: Record<WorkflowStatus, LedgerRecord[]> = {
      Backlog: [],
      "In Review": [],
      Approved: [],
      Settled: [],
      Flagged: [],
    };
    for (const rec of filteredRecords) {
      map[rec.status].push(rec);
    }
    return map;
  }, [filteredRecords]);

  const handleDropOnColumn = (targetStatus: WorkflowStatus) => {
    setDragOverStatus(null);
    if (!draggedRowId) return;
    const current = recordsById[draggedRowId];
    setDraggedRowId(null);
    if (!current || current.status === targetStatus) return;
    onUpdateRow(current.id, { status: targetStatus });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <Layers className="h-4 w-4 text-sky-400" />
          Live Kanban State Board — drag cards across columns or click to advance
          stage
        </span>
        <span>Showing top 18 cards per column for instant spring motion</span>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
        {statuses.map((status) => {
          const columnCards = groupedByStatus[status] || [];
          const columnTotal = columnCards.reduce(
            (sum, item) => sum + item.totalValue,
            0
          );
          const isDropTarget = dragOverStatus === status;
          const nextStatus =
            statuses[(statuses.indexOf(status) + 1) % statuses.length];

          return (
            <div
              key={status}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverStatus !== status) setDragOverStatus(status);
              }}
              onDragLeave={() => {
                if (dragOverStatus === status) setDragOverStatus(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDropOnColumn(status);
              }}
              className={`flex flex-col rounded-xl border p-3 transition-colors min-h-[420px] ${
                STATUS_STYLES[status]
              } ${
                isDropTarget
                  ? "ring-2 ring-sky-400 border-sky-400 bg-sky-950/30"
                  : ""
              }`}
            >
              <div className="mb-3 flex items-center justify-between border-b border-slate-800/80 pb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-100">
                      {status}
                    </h3>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                      {columnCards.length}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                    ${columnTotal.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 flex-1">
                <AnimatePresence mode="popLayout">
                  {columnCards.slice(0, 18).map((card) => {
                    const isSelected = selectedRowId === card.id;
                    const viewers = presence.filter(
                      (p) => p.focusedRowId === card.id
                    );

                    return (
                      <KanbanCardMotion
                        key={card.id}
                        cardKey={card.id}
                        onClick={() => setSelectedRowId(card.id)}
                        className={`group rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? "border-sky-400 bg-slate-800/95"
                            : "border-slate-800 bg-slate-900/95 hover:border-slate-700"
                        }`}
                      >
                        <div
                          draggable
                          onDragStart={() => setDraggedRowId(card.id)}
                          onDragEnd={() => {
                            setDraggedRowId(null);
                            setDragOverStatus(null);
                          }}
                          className="flex flex-col gap-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-sky-300">
                              {card.code}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                                RISK_BADGE[card.risk]
                              }`}
                            >
                              <ShieldAlert className="h-2.5 w-2.5" />
                              {card.risk}
                            </span>
                          </div>

                          <p className="text-xs font-medium text-slate-100 line-clamp-2">
                            {card.title}
                          </p>

                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span>{card.department}</span>
                            <span className="inline-flex items-center font-mono text-emerald-300 font-semibold">
                              <DollarSign className="h-3 w-3" />
                              {card.totalValue.toLocaleString(undefined, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                          </div>

                          <div className="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[11px]">
                            <span className="text-slate-400 truncate">
                              {card.assignee}
                            </span>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onUpdateRow(card.id, { status: nextStatus });
                              }}
                              className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-sky-300 hover:bg-sky-500/20"
                              title={`Move to ${nextStatus}`}
                            >
                              {nextStatus}
                              <ArrowRight className="h-2.5 w-2.5" />
                            </button>
                          </div>

                          {viewers.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {viewers.map((v) => (
                                <span
                                  key={v.clientId}
                                  className="inline-flex items-center gap-1 rounded bg-slate-950 px-1.5 py-0.5 text-[10px] text-slate-200 border border-slate-700"
                                >
                                  <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{ backgroundColor: v.color }}
                                  />
                                  {v.name}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </KanbanCardMotion>
                    );
                  })}
                </AnimatePresence>

                {columnCards.length === 0 && (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
                    Drop records into {status}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}