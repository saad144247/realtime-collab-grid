"use client";

import React, { useCallback, useEffect, useMemo, useRef } from "react";
import {
  AllCommunityModule,
  type CellValueChangedEvent,
  type ColDef,
  ModuleRegistry,
  type RowClickedEvent,
  themeQuartz,
} from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { Download, RefreshCw, Sparkles } from "lucide-react";
import { getCategoryList, getRiskList, getStatusList } from "@/lib/dataset";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type { LedgerRecord } from "@/types/workspace";

ModuleRegistry.registerModules([AllCommunityModule]);

interface LiveDataGridProps {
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
  onRequestPage: (offset: number, limit?: number) => void;
}

export function LiveDataGrid({
  onUpdateRow,
  onRequestPage,
}: LiveDataGridProps) {
  const gridRef = useRef<AgGridReact<LedgerRecord>>(null);
  const lastRequestedOffsetRef = useRef<number>(0);

  const recordsById = useWorkspaceStore((s) => s.recordsById);
  const orderedIds = useWorkspaceStore((s) => s.orderedIds);
  const totalRowsCount = useWorkspaceStore((s) => s.totalRowsCount);
  const searchQuery = useWorkspaceStore((s) => s.searchQuery);
  const statusFilter = useWorkspaceStore((s) => s.statusFilter);
  const categoryFilter = useWorkspaceStore((s) => s.categoryFilter);
  const selectedRowId = useWorkspaceStore((s) => s.selectedRowId);
  const setSelectedRowId = useWorkspaceStore((s) => s.setSelectedRowId);

  const rowData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: LedgerRecord[] = [];
    for (const id of orderedIds) {
      const rec = recordsById[id];
      if (!rec) continue;
      if (statusFilter !== "ALL" && rec.status !== statusFilter) continue;
      if (categoryFilter !== "ALL" && rec.category !== categoryFilter) continue;
      if (q) {
        const hay =
          `${rec.code} ${rec.title} ${rec.department} ${rec.assignee} ${rec.id}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      list.push(rec);
    }
    return list;
  }, [recordsById, orderedIds, searchQuery, statusFilter, categoryFilter]);

  const gridTheme = useMemo(
    () =>
      themeQuartz.withParams({
        backgroundColor: "#0b1120",
        foregroundColor: "#e2e8f0",
        headerBackgroundColor: "#0f172a",
        headerTextColor: "#cbd5e1",
        borderColor: "#1e293b",
        rowHoverColor: "#1e293b80",
        selectedRowBackgroundColor: "#0284c733",
        fontSize: 13,
      }),
    []
  );

  const columnDefs = useMemo<ColDef<LedgerRecord>[]>(
    () => [
      {
        field: "code",
        headerName: "Code",
        width: 125,
        pinned: "left",
        sortable: true,
        filter: "agTextColumnFilter",
      },
      {
        field: "title",
        headerName: "Operational / Financial Item",
        minWidth: 240,
        flex: 1.5,
        editable: true,
        sortable: true,
        filter: "agTextColumnFilter",
      },
      {
        field: "status",
        headerName: "Status",
        width: 140,
        editable: true,
        sortable: true,
        filter: "agTextColumnFilter",
        cellEditor: "agSelectCellEditor",
        cellEditorParams: {
          values: getStatusList(),
        },
      },
      {
        field: "risk",
        headerName: "Risk",
        width: 125,
        editable: true,
        sortable: true,
        filter: "agTextColumnFilter",
        cellEditor: "agSelectCellEditor",
        cellEditorParams: {
          values: getRiskList(),
        },
      },
      {
        field: "category",
        headerName: "Category",
        width: 155,
        editable: true,
        sortable: true,
        filter: "agTextColumnFilter",
        cellEditor: "agSelectCellEditor",
        cellEditorParams: {
          values: getCategoryList(),
        },
      },
      {
        field: "department",
        headerName: "Department",
        width: 165,
        editable: true,
        sortable: true,
        filter: "agTextColumnFilter",
      },
      {
        field: "quantity",
        headerName: "Qty",
        width: 105,
        editable: true,
        sortable: true,
        filter: "agNumberColumnFilter",
        valueParser: (params) => {
          const parsed = Number(params.newValue);
          return Number.isFinite(parsed) && parsed > 0
            ? Math.round(parsed)
            : params.oldValue;
        },
      },
      {
        field: "unitCost",
        headerName: "Unit Cost ($)",
        width: 135,
        editable: true,
        sortable: true,
        filter: "agNumberColumnFilter",
        valueFormatter: (params) =>
          typeof params.value === "number"
            ? `$${params.value.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`
            : "$0.00",
        valueParser: (params) => {
          const parsed = Number(params.newValue);
          return Number.isFinite(parsed) && parsed >= 0
            ? Math.round(parsed * 100) / 100
            : params.oldValue;
        },
      },
      {
        field: "totalValue",
        headerName: "Total Value ($)",
        width: 150,
        sortable: true,
        filter: "agNumberColumnFilter",
        valueFormatter: (params) =>
          typeof params.value === "number"
            ? `$${params.value.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`
            : "$0.00",
      },
      {
        field: "assignee",
        headerName: "Owner",
        width: 155,
        editable: true,
        sortable: true,
        filter: "agTextColumnFilter",
      },
      {
        field: "updatedBy",
        headerName: "Last Editor",
        width: 165,
        sortable: true,
        filter: "agTextColumnFilter",
      },
    ],
    []
  );

  const defaultColDef = useMemo<ColDef<LedgerRecord>>(
    () => ({
      resizable: true,
      sortable: true,
      filter: true,
    }),
    []
  );

  const handleCellValueChanged = useCallback(
    (event: CellValueChangedEvent<LedgerRecord>) => {
      if (!event.data || event.newValue === event.oldValue) return;
      const field = event.colDef.field as keyof LedgerRecord | undefined;
      if (!field) return;

      onUpdateRow(event.data.id, {
        [field]: event.newValue,
      });
    },
    [onUpdateRow]
  );

  const handleRowClicked = useCallback(
    (event: RowClickedEvent<LedgerRecord>) => {
      if (event.data) {
        setSelectedRowId(event.data.id);
      }
    },
    [setSelectedRowId]
  );

  const handleExportCsv = useCallback(() => {
    gridRef.current?.api?.exportDataAsCsv({
      fileName: `ledger-export-${new Date().toISOString().slice(0, 10)}.csv`,
      onlySelectedAllPages: false,
    });
  }, []);

  const handleLoadMoreRows = useCallback(() => {
    const nextOffset = orderedIds.length;
    if (nextOffset >= totalRowsCount) return;
    lastRequestedOffsetRef.current = nextOffset;
    onRequestPage(nextOffset, 1500);
  }, [orderedIds.length, totalRowsCount, onRequestPage]);

  // Prefetch next server page automatically as the user scrolls near the bottom of loaded rows
  const handleBodyScroll = useCallback(() => {
    const api = gridRef.current?.api;
    if (!api) return;
    const lastDisplayed = api.getLastDisplayedRowIndex();
    if (
      lastDisplayed > 0 &&
      lastDisplayed >= rowData.length - 40 &&
      orderedIds.length < totalRowsCount &&
      lastRequestedOffsetRef.current < orderedIds.length
    ) {
      lastRequestedOffsetRef.current = orderedIds.length;
      onRequestPage(orderedIds.length, 1500);
    }
  }, [rowData.length, orderedIds.length, totalRowsCount, onRequestPage]);

  useEffect(() => {
    if (!selectedRowId || !gridRef.current?.api) return;
    gridRef.current.api.forEachNode((node) => {
      if (node.data?.id === selectedRowId && !node.isSelected()) {
        node.setSelected(true, false);
      }
    });
  }, [selectedRowId]);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-semibold text-sky-300">
            <Sparkles className="h-4 w-4" />
            AG Grid Virtualized Ledger
          </span>
          <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
            {rowData.length.toLocaleString()} hydrated /{" "}
            {totalRowsCount.toLocaleString()} total dataset rows
          </span>
          <span className="text-slate-400 hidden sm:inline">
            Double-click any editable cell to mutate &amp; broadcast
          </span>
        </div>

        <div className="flex items-center gap-2">
          {orderedIds.length < totalRowsCount && (
            <button
              type="button"
              onClick={handleLoadMoreRows}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/25 transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Hydrate +1,500 Rows
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 transition"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="h-[520px] w-full overflow-hidden rounded-lg border border-slate-800">
        <AgGridReact<LedgerRecord>
          ref={gridRef}
          theme={gridTheme}
          rowData={rowData}
          columnDefs={columnDefs}
          defaultColDef={defaultColDef}
          getRowId={(params) => params.data.id}
          rowSelection={{ mode: "singleRow", checkboxes: false }}
          animateRows={true}
          onCellValueChanged={handleCellValueChanged}
          onRowClicked={handleRowClicked}
          onBodyScroll={handleBodyScroll}
        />
      </div>
    </div>
  );
}