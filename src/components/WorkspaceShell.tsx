"use client";

import React, { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Columns3,
  Filter,
  LayoutGrid,
  Plus,
  Search,
  Table2,
  UserCheck,
} from "lucide-react";
import { KanbanBoard } from "@/components/KanbanBoard";
import { LiveDataGrid } from "@/components/LiveDataGrid";
import { PanelTransition } from "@/components/motion/WorkspaceMotion";
import { PresenceBar } from "@/components/PresenceBar";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { getCategoryList, getRiskList, getStatusList } from "@/lib/dataset";
import { useWorkspaceStore, type ViewMode } from "@/store/useWorkspaceStore";
import type { CategoryType, RiskLevel, WorkflowStatus } from "@/types/workspace";

const queryClient = new QueryClient();

function WorkspaceContent() {
  const roomId = useWorkspaceStore((s) => s.roomId);
  const setRoomId = useWorkspaceStore((s) => s.setRoomId);
  const user = useWorkspaceStore((s) => s.user);
  const setUserName = useWorkspaceStore((s) => s.setUserName);
  const viewMode = useWorkspaceStore((s) => s.viewMode);
  const setViewMode = useWorkspaceStore((s) => s.setViewMode);
  const searchQuery = useWorkspaceStore((s) => s.searchQuery);
  const setSearchQuery = useWorkspaceStore((s) => s.setSearchQuery);
  const statusFilter = useWorkspaceStore((s) => s.statusFilter);
  const setStatusFilter = useWorkspaceStore((s) => s.setStatusFilter);
  const categoryFilter = useWorkspaceStore((s) => s.categoryFilter);
  const setCategoryFilter = useWorkspaceStore((s) => s.setCategoryFilter);
  const selectedRowId = useWorkspaceStore((s) => s.selectedRowId);
  const recordsById = useWorkspaceStore((s) => s.recordsById);

  const { requestPage, updateRow, createRow, isMutating } =
    useWorkspaceQuery();

  const [roomInput, setRoomInput] = useState(roomId);
  const [nameInput, setNameInput] = useState(user.name);
  const [newTitle, setNewTitle] = useState("");
  const [newDepartment, setNewDepartment] = useState("Core Platform");
  const [newCategory, setNewCategory] = useState<CategoryType>("Cloud Infra");
  const [newStatus, setNewStatus] = useState<WorkflowStatus>("In Review");
  const [newRisk, setNewRisk] = useState<RiskLevel>("Medium");
  const [newQty, setNewQty] = useState("25");
  const [newUnitCost, setNewUnitCost] = useState("450");
  const [showCreateForm, setShowCreateForm] = useState(false);

  const selectedRecord = selectedRowId ? recordsById[selectedRowId] : null;

  const handleRoomSwitch = (e: React.FormEvent) => {
    e.preventDefault();
    setRoomId(roomInput);
  };

  const handleNameUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    setUserName(nameInput);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const qty = Math.max(1, Number.parseInt(newQty || "1", 10) || 1);
    const cost = Math.max(0, Number.parseFloat(newUnitCost || "0") || 0);

    createRow({
      title,
      department: newDepartment,
      category: newCategory,
      status: newStatus,
      risk: newRisk,
      quantity: qty,
      unitCost: cost,
      variancePct: 0,
      assignee: user.name,
    });

    setNewTitle("");
    setShowCreateForm(false);
  };

  const viewTabs: { id: ViewMode; label: string; icon: React.ReactNode }[] = [
    { id: "split", label: "Split Workspace", icon: <Columns3 className="h-4 w-4" /> },
    { id: "grid", label: "50k+ Data Grid", icon: <Table2 className="h-4 w-4" /> },
    { id: "kanban", label: "Live Kanban", icon: <LayoutGrid className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-5 sm:px-6">
        {/* Top Workspace Header */}
        <header className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
              <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                Real-Time Collaborative Workspace &amp; Live Data Grid
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Synchronized Socket.IO rooms, optimistic TanStack Query &amp;
              Zustand mutations, Framer Motion transitions, and virtualized AG
              Grid over 55,000+ records.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <form onSubmit={handleNameUpdate} className="flex items-center gap-1.5">
              <UserCheck className="h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                aria-label="Collaborator display name"
                className="w-36 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                Set Name
              </button>
            </form>

            <form onSubmit={handleRoomSwitch} className="flex items-center gap-1.5">
              <input
                type="text"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                placeholder="Room ID..."
                aria-label="Socket room ID"
                className="w-36 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-sky-300 focus:border-sky-400 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                Join Room
              </button>
            </form>

            <button
              type="button"
              onClick={() => setShowCreateForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              New Record
            </button>
          </div>
        </header>

        {/* Live Presence & Room Telemetry */}
        <PresenceBar />

        {/* Optional New Ledger Record Drawer */}
        {showCreateForm && (
          <form
            onSubmit={handleCreateSubmit}
            className="grid grid-cols-1 gap-3 rounded-xl border border-emerald-500/30 bg-slate-900/90 p-4 sm:grid-cols-2 lg:grid-cols-6"
          >
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Record title (e.g., Q1 GPU Reserve)"
              className="lg:col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
            />
            <input
              type="text"
              value={newDepartment}
              onChange={(e) => setNewDepartment(e.target.value)}
              placeholder="Department"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as CategoryType)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              {getCategoryList().map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as WorkflowStatus)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              {getStatusList().map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <select
              value={newRisk}
              onChange={(e) => setNewRisk(e.target.value as RiskLevel)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              {getRiskList().map((rk) => (
                <option key={rk} value={rk}>
                  {rk}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={newQty}
              onChange={(e) => setNewQty(e.target.value)}
              placeholder="Qty"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="number"
              min={0}
              step="0.01"
              value={newUnitCost}
              onChange={(e) => setNewUnitCost(e.target.value)}
              placeholder="Unit Cost ($)"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <div className="lg:col-span-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isMutating}
                className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                Broadcast New Row
              </button>
            </div>
          </form>
        )}

        {/* Filter Toolbar & View Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/65 p-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search code, item, department, owner..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as WorkflowStatus | "ALL")
                }
                aria-label="Filter by workflow status"
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="ALL">All Statuses</option>
                {getStatusList().map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as CategoryType | "ALL")
                }
                aria-label="Filter by category"
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
              >
                <option value="ALL">All Categories</option>
                {getCategoryList().map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center rounded-lg border border-slate-800 bg-slate-950 p-1">
            {viewTabs.map((tab) => {
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-sky-500 text-slate-950 font-semibold"
                      : "text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Focused Record Inspector Bar */}
        {selectedRecord && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/30 bg-sky-950/20 px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-semibold text-sky-300">
                {selectedRecord.code}
              </span>
              <span className="font-semibold text-white">
                {selectedRecord.title}
              </span>
              <span className="text-slate-400">
                ({selectedRecord.department} • v{selectedRecord.version})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="text-slate-400">Quick Status:</label>
              <select
                value={selectedRecord.status}
                onChange={(e) =>
                  updateRow(selectedRecord.id, {
                    status: e.target.value as WorkflowStatus,
                  })
                }
                className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
              >
                {getStatusList().map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <label className="text-slate-400">Quick Risk:</label>
              <select
                value={selectedRecord.risk}
                onChange={(e) =>
                  updateRow(selectedRecord.id, {
                    risk: e.target.value as RiskLevel,
                  })
                }
                className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
              >
                {getRiskList().map((rk) => (
                  <option key={rk} value={rk}>
                    {rk}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Animated Main Workspace Views */}
        <PanelTransition panelKey={viewMode} className="flex flex-col gap-5">
          {viewMode === "split" && (
            <>
              <LiveDataGrid
                onUpdateRow={updateRow}
                onRequestPage={requestPage}
              />
              <KanbanBoard onUpdateRow={updateRow} />
            </>
          )}

          {viewMode === "grid" && (
            <LiveDataGrid
              onUpdateRow={updateRow}
              onRequestPage={requestPage}
            />
          )}

          {viewMode === "kanban" && <KanbanBoard onUpdateRow={updateRow} />}
        </PanelTransition>
      </div>
    </div>
  );
}

export function WorkspaceShell() {
  return (
    <QueryClientProvider client={queryClient}>
      <WorkspaceContent />
    </QueryClientProvider>
  );
}