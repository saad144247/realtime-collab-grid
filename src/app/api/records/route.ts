import { NextRequest, NextResponse } from "next/server";
import { generateLedgerDataset } from "@/lib/dataset";
import type { CategoryType, LedgerRecord, WorkflowStatus } from "@/types/workspace";

const roomDatasetCache = new Map<string, LedgerRecord[]>();

function getRoomRecords(roomId: string): LedgerRecord[] {
  const normalized = roomId.trim() || "ops-ledger-main";
  const cached = roomDatasetCache.get(normalized);
  if (cached) return cached;

  const seedOffset =
    normalized.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0) * 101;
  const generated = generateLedgerDataset(55000, 20261212 + seedOffset);
  roomDatasetCache.set(normalized, generated);
  return generated;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const roomId = searchParams.get("roomId") || "ops-ledger-main";
  const offset = Math.max(0, Number.parseInt(searchParams.get("offset") || "0", 10) || 0);
  const limit = Math.min(2000, Math.max(1, Number.parseInt(searchParams.get("limit") || "400", 10) || 400));
  const search = (searchParams.get("search") || "").trim().toLowerCase();
  const statusFilter = (searchParams.get("statusFilter") || "ALL") as WorkflowStatus | "ALL";
  const categoryFilter = (searchParams.get("categoryFilter") || "ALL") as CategoryType | "ALL";

  const records = getRoomRecords(roomId);
  const hasSearch = search.length > 0;
  const hasStatus = statusFilter !== "ALL";
  const hasCategory = categoryFilter !== "ALL";

  if (!hasSearch && !hasStatus && !hasCategory) {
    return NextResponse.json({
      roomId,
      totalCount: records.length,
      offset,
      limit,
      rows: records.slice(offset, offset + limit),
    });
  }

  const filtered: LedgerRecord[] = [];
  for (let i = 0; i < records.length; i++) {
    const item = records[i];
    if (hasStatus && item.status !== statusFilter) continue;
    if (hasCategory && item.category !== categoryFilter) continue;
    if (hasSearch) {
      const hay = `${item.code} ${item.title} ${item.department} ${item.assignee} ${item.id}`.toLowerCase();
      if (!hay.includes(search)) continue;
    }
    filtered.push(item);
  }

  return NextResponse.json({
    roomId,
    totalCount: filtered.length,
    offset,
    limit,
    rows: filtered.slice(offset, offset + limit),
  });
}