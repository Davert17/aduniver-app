"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { DndContext, type DragEndEvent, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { REQUEST_AD_TYPE_LABELS, REQUEST_STATUSES, REQUEST_STATUS_LABELS, type RequestStatus } from "@/lib/ad-requests";
import type { UserRole } from "@/lib/constants/roles";
import type { RequestRow } from "@/components/requests/requests-table";

type Props = {
  rows: RequestRow[];
  currentUser: {
    id: string;
    role: UserRole;
  };
};

const STATUS_COLORS: Record<RequestStatus, { bg: string; border: string; chip: string }> = {
  pending_review: { bg: "#E3F2FD", border: "#90CAF9", chip: "#1976D2" },
  design_in_progress: { bg: "#FFF8E1", border: "#FFE082", chip: "#ED6C02" },
  design_review: { bg: "#F3E5F5", border: "#CE93D8", chip: "#8E24AA" },
  ad_development: { bg: "#E8F5E9", border: "#81C784", chip: "#2E7D32" },
  review: { bg: "#FFF3E0", border: "#FFB74D", chip: "#F57C00" },
  ready: { bg: "#E0F2F1", border: "#80CBC4", chip: "#00796B" },
};

export default function RequestsBoard({ rows, currentUser }: Props) {
  const [boardRows, setBoardRows] = useState<RequestRow[]>(rows);
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [savingRequestId, setSavingRequestId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const groupedRows = useMemo(() => {
    return REQUEST_STATUSES.reduce(
      (acc, status) => {
        acc[status] = boardRows.filter((row) => row.status === status);
        return acc;
      },
      {} as Record<RequestStatus, RequestRow[]>
    );
  }, [boardRows]);

  const activeRow = activeRequestId ? boardRows.find((row) => row.id === activeRequestId) || null : null;

  function canMoveRequest(row: RequestRow) {
    if (currentUser.role === "admin" || currentUser.role === "manager") {
      return true;
    }
    if (currentUser.role === "developer" || currentUser.role === "designer") {
      return row.assigneeUserId === currentUser.id;
    }
    return false;
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveRequestId(null);
    const overId = event.over?.id;
    if (typeof overId !== "string" || !REQUEST_STATUSES.includes(overId as RequestStatus)) {
      return;
    }

    const requestId = String(event.active.id);
    const row = boardRows.find((item) => item.id === requestId);
    if (!row || row.status === overId) {
      return;
    }
    if (!canMoveRequest(row)) {
      setError("Ви можете перетягувати лише свої призначені заявки.");
      return;
    }

    setError("");
    const previousStatus = row.status;
    const updatedAt = new Date().toLocaleString("uk-UA");

    setBoardRows((prev) =>
      prev.map((item) => (item.id === requestId ? { ...item, status: overId as RequestStatus, updatedAt } : item))
    );
    setSavingRequestId(requestId);

    const response = await fetch("/api/ad-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: requestId,
        changes: { status: overId },
      }),
    });

    if (!response.ok) {
      const message = await readError(response, "Не вдалося оновити статус.");
      setError(message);
      setBoardRows((prev) =>
        prev.map((item) => (item.id === requestId ? { ...item, status: previousStatus, updatedAt: row.updatedAt } : item))
      );
      setSavingRequestId(null);
      return;
    }

    const payload = (await response.json()) as { request?: { status?: RequestStatus; updatedAt?: string } };
    setBoardRows((prev) =>
      prev.map((item) =>
        item.id === requestId
          ? {
              ...item,
              status: payload.request?.status || (overId as RequestStatus),
              updatedAt: payload.request?.updatedAt ? new Date(payload.request.updatedAt).toLocaleString("uk-UA") : updatedAt,
            }
          : item
      )
    );
    setSavingRequestId(null);
  }

  return (
    <Stack spacing={2}>
      {error ? <Alert severity="error">{error}</Alert> : null}
      <DndContext
        sensors={sensors}
        onDragStart={(event) => {
          setActiveRequestId(String(event.active.id));
        }}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveRequestId(null)}
      >
        <Box
          sx={{
            display: "grid",
            gap: 1.5,
            gridTemplateColumns: {
              xs: "repeat(1, minmax(0, 1fr))",
              sm: "repeat(2, minmax(0, 1fr))",
              lg: "repeat(3, minmax(0, 1fr))",
              xl: "repeat(6, minmax(220px, 1fr))",
            },
            alignItems: "start",
          }}
        >
          {REQUEST_STATUSES.map((status) => (
            <StatusColumn
              key={status}
              status={status}
              rows={groupedRows[status]}
              savingRequestId={savingRequestId}
              canMoveRequest={canMoveRequest}
            />
          ))}
        </Box>
        <DragOverlay>
          {activeRow ? (
            <RequestCard row={activeRow} disabled>
              <Chip size="small" label={REQUEST_STATUS_LABELS[activeRow.status]} />
            </RequestCard>
          ) : null}
        </DragOverlay>
      </DndContext>
    </Stack>
  );
}

type StatusColumnProps = {
  status: RequestStatus;
  rows: RequestRow[];
  savingRequestId: string | null;
  canMoveRequest: (row: RequestRow) => boolean;
};

function StatusColumn({ status, rows, savingRequestId, canMoveRequest }: StatusColumnProps) {
  const { isOver, setNodeRef } = useDroppable({ id: status });
  const color = STATUS_COLORS[status];

  return (
    <Paper
      ref={setNodeRef}
      sx={{
        p: 1.25,
        minHeight: 280,
        border: "1px solid",
        borderColor: isOver ? color.chip : color.border,
        bgcolor: color.bg,
      }}
    >
      <Stack spacing={1}>
        <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
          <Typography variant="subtitle2" sx={{ color: color.chip }}>
            {REQUEST_STATUS_LABELS[status]}
          </Typography>
          <Chip size="small" label={rows.length} sx={{ bgcolor: "#fff" }} />
        </Stack>

        <Stack spacing={0.9}>
          {rows.map((row) => (
            <DraggableRequestCard key={row.id} row={row} canMove={canMoveRequest(row)} isSaving={savingRequestId === row.id} />
          ))}
          {rows.length === 0 ? (
            <Typography variant="caption" color="text.secondary">
              Немає заявок
            </Typography>
          ) : null}
        </Stack>
      </Stack>
    </Paper>
  );
}

type DraggableRequestCardProps = {
  row: RequestRow;
  canMove: boolean;
  isSaving: boolean;
};

function DraggableRequestCard({ row, canMove, isSaving }: DraggableRequestCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: row.id,
    disabled: !canMove || isSaving,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.4 : 1,
    cursor: canMove ? "grab" : "not-allowed",
  };

  return (
    <Box ref={setNodeRef} style={style} {...listeners} {...attributes}>
      <RequestCard row={row} disabled={!canMove || isSaving}>
        <Chip size="small" label={REQUEST_AD_TYPE_LABELS[row.adType]} />
      </RequestCard>
    </Box>
  );
}

function RequestCard({ row, disabled, children }: { row: RequestRow; disabled?: boolean; children: ReactNode }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1.25,
        bgcolor: disabled ? "rgba(255,255,255,0.75)" : "#fff",
      }}
    >
      <Stack spacing={1}>
        <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", gap: 1 }}>
          {children}
          {row.createdAdId ? <Chip size="small" color="success" label="Створено" /> : null}
        </Stack>

        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {row.title}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Замовник: {row.ownerEmail}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Виконавець: {row.assigneeEmail}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Оновлено: {row.updatedAt}
        </Typography>

        <Button component={Link} href={`/requests/${row.id}`} size="small" variant="text">
          Відкрити
        </Button>
      </Stack>
    </Paper>
  );
}

async function readError(response: Response, fallback: string) {
  try {
    const payload = (await response.json()) as { message?: string };
    return payload.message || fallback;
  } catch {
    return fallback;
  }
}
