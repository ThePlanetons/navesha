"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  IndianRupee,
  Package,
  PackageCheck,
  RefreshCw,
  Search,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { runAction } from "@/lib/actions/run-action";
import { cn } from "@/lib/utils";

import { bulkUpdateStatus, getOrders, updateOrderStatus } from "../actions";
import { ACTION_LABEL, canMove, NEXT_STEP, ORDER_VIEWS, statusMeta, type OrderStatus, type OrderView } from "../statuses";
import type { OrderListItem, ShippingDetails } from "../types";
import { formatDate, fullName, inr, timeAgo } from "./format";
import { StatusBadge } from "./status-badge";
import { StatusDialog } from "./status-dialog";

const ALL = "all";
const PAGE_SIZE = 20;

const DATE_RANGES = {
  all: { label: "All time", days: null },
  today: { label: "Today", days: 0 },
  "7d": { label: "Last 7 days", days: 7 },
  "30d": { label: "Last 30 days", days: 30 },
  "90d": { label: "Last 90 days", days: 90 },
} as const;
type DateRange = keyof typeof DATE_RANGES;

const SORTS = {
  newest: { label: "Newest first", compare: (a: OrderListItem, b: OrderListItem) => b.created_at.localeCompare(a.created_at) },
  oldest: { label: "Oldest first", compare: (a: OrderListItem, b: OrderListItem) => a.created_at.localeCompare(b.created_at) },
  highest: { label: "Highest total", compare: (a: OrderListItem, b: OrderListItem) => b.total - a.total },
  lowest: { label: "Lowest total", compare: (a: OrderListItem, b: OrderListItem) => a.total - b.total },
} as const;
type Sort = keyof typeof SORTS;

/** Bulk moves offered on each page. */
const BULK: Record<OrderView, OrderStatus[]> = {
  all: ["processing", "shipped", "delivered", "cancelled"],
  pending: ["processing", "shipped", "delivered", "cancelled"],
  completed: ["refunded"],
};

const isPaidOrder = (order: OrderListItem) => !!order.paid_at && !["cancelled", "refunded", "failed"].includes(order.status);

function startOf(range: DateRange) {
  const days = DATE_RANGES[range].days;
  if (days === null) return null;
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return date.getTime();
}

function downloadCsv(orders: OrderListItem[], view: OrderView) {
  const header = ["Order number", "Date", "Customer", "Phone", "Email", "City", "Posters", "Sizes", "Total", "Status", "Payment"];
  const rows = orders.map((o) => [
    o.order_number,
    formatDate(o.created_at),
    fullName(o),
    o.phone,
    o.email ?? "",
    o.city ?? "",
    o.posters,
    o.sizes.join(" "),
    o.total,
    statusMeta(o.status).label,
    o.paid_at ? o.payment_method ?? "Paid" : "Unpaid",
  ]);
  const csv = [header, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\r\n");

  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `navesha-${view}-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function OrdersList({ view }: { view: OrderView }) {
  const config = ORDER_VIEWS[view];
  const router = useRouter();

  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>(ALL);
  const [range, setRange] = useState<DateRange>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [page, setPage] = useState(0);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [move, setMove] = useState<{ to: OrderStatus; ids: string[]; subject: string } | null>(null);

  const load = useCallback(async () => {
    const result = await runAction(() => getOrders(view));
    if (result.ok) {
      setOrders(result.data);
      // Drop selections that are no longer on this page.
      setSelected((prev) => new Set([...prev].filter((id) => result.data.some((o) => o.id === id))));
    }
    setLoading(false);
    setRefreshing(false);
  }, [view]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = () => {
    setRefreshing(true);
    load();
  };

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const order of orders) counts[order.status] = (counts[order.status] ?? 0) + 1;
    return counts;
  }, [orders]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    const digits = query.replace(/\D/g, "");
    const from = startOf(range);

    return orders
      .filter((order) => {
        if (status !== ALL && order.status !== status) return false;
        if (from !== null && new Date(order.created_at).getTime() < from) return false;
        if (!query) return true;

        return (
          [order.order_number, fullName(order), order.email, order.city]
            .filter(Boolean)
            .some((value) => value!.toLowerCase().includes(query)) ||
          (digits.length >= 3 && order.phone.replace(/\D/g, "").includes(digits))
        );
      })
      .sort(SORTS[sort].compare);
  }, [orders, search, status, range, sort]);

  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const pageRows = visible.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);

  const filtered = search.trim() !== "" || status !== ALL || range !== "all";
  const clearFilters = () => {
    setSearch("");
    setStatus(ALL);
    setRange("all");
    setPage(0);
  };

  // Filters change the list, so start from its first page.
  const filter = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setPage(0);
  };

  const stats = useMemo(() => {
    const paid = visible.filter(isPaidOrder);
    const revenue = paid.reduce((sum, o) => sum + o.total, 0);
    const posters = paid.reduce((sum, o) => sum + o.posters, 0);
    const count = (s: OrderStatus) => visible.filter((o) => o.status === s).length;

    if (view === "pending") {
      return [
        { label: "To pack", value: count("paid"), icon: Package, accent: "text-sky-600 bg-sky-50" },
        { label: "Packing", value: count("processing"), icon: PackageCheck, accent: "text-violet-600 bg-violet-50" },
        { label: "Shipped", value: count("shipped"), icon: Truck, accent: "text-indigo-600 bg-indigo-50" },
        { label: "Order value", value: inr(revenue), icon: IndianRupee, accent: "text-emerald-600 bg-emerald-50" },
      ];
    }
    if (view === "completed") {
      return [
        { label: "Delivered", value: visible.length, icon: PackageCheck, accent: "text-emerald-600 bg-emerald-50" },
        { label: "Revenue", value: inr(revenue), icon: IndianRupee, accent: "text-red-600 bg-red-50" },
        { label: "Posters sold", value: posters, icon: ShoppingBag, accent: "text-sky-600 bg-sky-50" },
        { label: "Average order", value: inr(paid.length ? Math.round(revenue / paid.length) : 0), icon: IndianRupee, accent: "text-violet-600 bg-violet-50" },
      ];
    }
    return [
      { label: "Orders", value: visible.length, icon: ShoppingBag, accent: "text-sky-600 bg-sky-50" },
      { label: "Revenue", value: inr(revenue), icon: IndianRupee, accent: "text-red-600 bg-red-50" },
      { label: "To fulfil", value: visible.filter((o) => ["paid", "processing", "shipped"].includes(o.status)).length, icon: Truck, accent: "text-violet-600 bg-violet-50" },
      { label: "Awaiting payment", value: count("pending"), icon: Package, accent: "text-amber-600 bg-amber-50" },
    ];
  }, [visible, view]);

  // Selection covers the rows on the current page.
  const pageIds = pageRows.map((o) => o.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const someOnPage = pageIds.some((id) => selected.has(id));

  const toggleAll = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of pageIds) {
        if (allOnPage) next.delete(id);
        else next.add(id);
      }
      return next;
    });

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const selectedOrders = orders.filter((o) => selected.has(o.id));

  const confirmMove = async (shipping?: ShippingDetails) => {
    if (!move) return false;

    const result =
      move.ids.length === 1
        ? await runAction(() => updateOrderStatus(move.ids[0], move.to, shipping), { loading: "Updating order…" })
        : await runAction(() => bulkUpdateStatus(move.ids, move.to), { loading: "Updating orders…" });

    if (result.ok) {
      setSelected(new Set());
      load();
    }
    return result.ok;
  };

  const startBulk = (to: OrderStatus) => {
    const movable = selectedOrders.filter((o) => canMove(o.status, to));
    if (movable.length === 0) {
      toast.error(`None of the selected orders can be moved to "${statusMeta(to).label}".`);
      return;
    }
    setMove({
      to,
      ids: movable.map((o) => o.id),
      subject: `${movable.length} order${movable.length === 1 ? "" : "s"}`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold">
            {config.title}
            {!loading && (
              <Badge variant="secondary" className="rounded-full text-sm">
                {orders.length}
              </Badge>
            )}
          </h1>
          <p className="mt-1 text-muted-foreground">{config.description}</p>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" className="rounded-xl" onClick={refresh} disabled={loading || refreshing}>
            <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
            Refresh
          </Button>
          <Button
            variant="outline"
            className="rounded-xl"
            disabled={visible.length === 0}
            onClick={() => downloadCsv(visible, view)}
            title="Download the orders shown below as a spreadsheet"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, accent }) => (
          <div key={label} className="rounded-3xl border bg-background p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{label}</p>
              <span className={cn("grid h-9 w-9 place-items-center rounded-full", accent)}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            {loading ? (
              <Skeleton className="mt-3 h-8 w-20" />
            ) : (
              <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{value}</p>
            )}
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => filter(setSearch)(e.target.value)}
              placeholder="Search by order number, name, phone, email or city"
              className="pl-9"
            />
          </div>

          <Select value={range} onValueChange={(value) => filter(setRange)(value as DateRange)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(DATE_RANGES).map(([key, { label }]) => (
                <SelectItem key={key} value={key}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sort} onValueChange={(value) => setSort(value as Sort)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(SORTS).map(([key, { label }]) => (
                <SelectItem key={key} value={key}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Status chips: only on pages that hold more than one status */}
        {config.statuses.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {[ALL, ...config.statuses].map((value) => {
              const count = value === ALL ? orders.length : statusCounts[value] ?? 0;
              if (value !== ALL && count === 0 && status !== value) return null;
              const active = status === value;

              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => filter(setStatus)(value)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
                    active ? "border-red-500 bg-red-500 text-white shadow-sm shadow-red-500/25" : "bg-background hover:bg-muted"
                  )}
                >
                  {value === ALL ? "All" : statusMeta(value).label}
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-xs tabular-nums",
                      active ? "bg-white/20" : "bg-muted text-muted-foreground"
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bulk actions */}
      {selected.size > 0 && (
        <div className="sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded-2xl border bg-foreground px-4 py-2.5 text-background shadow-lg animate-in fade-in slide-in-from-top-2">
          <span className="mr-2 text-sm font-semibold">{selected.size} selected</span>
          {BULK[view].map((to) => {
            const movable = selectedOrders.filter((o) => canMove(o.status, to)).length;
            return (
              <Button
                key={to}
                size="sm"
                variant="secondary"
                className={cn("rounded-full", to === "cancelled" && "text-red-600")}
                disabled={movable === 0}
                onClick={() => startBulk(to)}
              >
                {ACTION_LABEL[to]}
                {movable > 0 && movable < selected.size && <span className="text-muted-foreground">({movable})</span>}
              </Button>
            );
          })}
          <Button
            size="icon-sm"
            variant="ghost"
            className="ml-auto rounded-full text-background hover:bg-white/10 hover:text-background"
            onClick={() => setSelected(new Set())}
            aria-label="Clear selection"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-3xl border bg-background shadow-sm">
        {loading ? (
          <div className="divide-y">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4">
                <Skeleton className="h-4 w-4 rounded" />
                <Skeleton className="h-10 w-32" />
                <Skeleton className="h-10 flex-1" />
                <Skeleton className="h-6 w-20 rounded-full" />
                <Skeleton className="h-8 w-28 rounded-full" />
              </div>
            ))}
          </div>
        ) : visible.length === 0 ? (
          <EmptyState view={view} filtered={filtered} onClear={clearFilters} />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-12 pl-5">
                    <Checkbox
                      checked={allOnPage ? true : someOnPage ? "indeterminate" : false}
                      onCheckedChange={toggleAll}
                      aria-label="Select all on this page"
                    />
                  </TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Posters</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-5 text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.map((order) => {
                  const next = NEXT_STEP[order.status];
                  const href = `/admin/orders/${order.id}`;

                  return (
                    <TableRow
                      key={order.id}
                      data-state={selected.has(order.id) ? "selected" : undefined}
                      className="cursor-pointer"
                      onClick={() => router.push(href)}
                    >
                      <TableCell className="pl-5" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={selected.has(order.id)}
                          onCheckedChange={() => toggle(order.id)}
                          aria-label={`Select order ${order.order_number}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Link href={href} className="font-semibold hover:text-red-500" onClick={(e) => e.stopPropagation()}>
                          #{order.order_number}
                        </Link>
                        <p className="text-xs text-muted-foreground" title={formatDate(order.created_at)}>
                          {timeAgo(order.created_at)}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium">{fullName(order)}</p>
                        <p className="text-xs text-muted-foreground">
                          {order.phone}
                          {order.city && ` · ${order.city}`}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium tabular-nums">{order.posters}</p>
                        <p className="text-xs text-muted-foreground">{order.sizes.join(" · ")}</p>
                      </TableCell>
                      <TableCell className="text-right">
                        <p className="font-semibold tabular-nums">{inr(order.total)}</p>
                        <p className="text-xs capitalize text-muted-foreground">
                          {order.paid_at ? order.payment_method ?? "paid" : "unpaid"}
                        </p>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={order.status} />
                      </TableCell>
                      <TableCell className="pr-5 text-right" onClick={(e) => e.stopPropagation()}>
                        {next ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="rounded-full"
                            onClick={() => setMove({ to: next.to, ids: [order.id], subject: `#${order.order_number}` })}
                          >
                            {next.label}
                          </Button>
                        ) : (
                          <Button size="icon-sm" variant="ghost" className="rounded-full" asChild>
                            <Link href={href} aria-label={`Open order ${order.order_number}`}>
                              <ArrowRight className="h-4 w-4" />
                            </Link>
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 text-sm text-muted-foreground">
              <span>
                Showing {current * PAGE_SIZE + 1}–{Math.min(visible.length, (current + 1) * PAGE_SIZE)} of {visible.length}
                {filtered && ` (filtered from ${orders.length})`}
              </span>
              {pages > 1 && (
                <div className="flex items-center gap-2">
                  <Button size="icon-sm" variant="outline" className="rounded-full" disabled={current === 0} onClick={() => setPage(current - 1)} aria-label="Previous page">
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="tabular-nums">
                    Page {current + 1} of {pages}
                  </span>
                  <Button size="icon-sm" variant="outline" className="rounded-full" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} aria-label="Next page">
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <StatusDialog
        key={move ? `${move.to}-${move.ids.join()}` : "closed"}
        target={move?.to ?? null}
        subject={move?.subject ?? ""}
        askShipping={move?.ids.length === 1}
        onClose={() => setMove(null)}
        onConfirm={confirmMove}
      />
    </div>
  );
}

function EmptyState({ view, filtered, onClear }: { view: OrderView; filtered: boolean; onClear: () => void }) {
  const copy = filtered
    ? { title: "No orders match", text: "Try a different search, status or date range." }
    : {
        all: { title: "No orders yet", text: "Orders appear here as soon as a customer starts checkout." },
        pending: { title: "All caught up", text: "There are no paid orders waiting to be packed, shipped or delivered." },
        completed: { title: "No completed orders yet", text: "Orders move here once you mark them as delivered." },
      }[view];

  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-red-50 text-red-500">
        {view === "pending" && !filtered ? <PackageCheck className="h-6 w-6" /> : <ShoppingBag className="h-6 w-6" />}
      </span>
      <h3 className="mt-4 text-lg font-semibold">{copy.title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{copy.text}</p>
      {filtered && (
        <Button variant="outline" className="mt-5 rounded-xl" onClick={onClear}>
          Clear filters
        </Button>
      )}
    </div>
  );
}
