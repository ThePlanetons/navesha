"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import {
  ArrowLeft,
  Check,
  Copy,
  Hash,
  Link2,
  CreditCard,
  ExternalLink,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Printer,
  StickyNote,
  Truck,
  User,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { runAction } from "@/lib/actions/run-action";
import { offerBySize } from "@/lib/shop";
import { cn } from "@/lib/utils";

import { getOrder, saveOrderNote, saveShipping, updateOrderStatus } from "../../actions";
import { formatDate, fullName, inr, whatsappLink } from "../../_components/format";
import { StatusBadge } from "../../_components/status-badge";
import { COURIERS, StatusDialog } from "../../_components/status-dialog";
import { FLOW, statusMeta, type OrderStatus } from "../../statuses";
import type { Order, ShippingDetails } from "../../types";
import { PackingSlip } from "./packing-slip";
import { StatusDock } from "./status-dock";

const copy = async (text: string, what: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error("Couldn't copy. Select the text and copy it instead.");
  }
};

const addressLines = (order: Order) =>
  order.address
    ? [
        fullName(order),
        order.address.address_line_1,
        order.address.address_line_2,
        [order.address.city, order.address.state].filter(Boolean).join(", "),
        order.address.postal_code,
        `Phone: ${order.phone}`,
      ].filter(Boolean) as string[]
    : [];

/** "No. 12/3A, Gandhi Street" -> "Gandhi Street": door numbers confuse the map search. */
const withoutDoorNumber = (line: string) =>
  line
    .replace(/^\s*(?:(?:door|flat|house|plot|shop|h)\s*\.?\s*no\.?|no\.?|#)?\s*(?!\d+(?:st|nd|rd|th)\b)[\w/-]*\d[\w/-]*\s*[,.\-:]?\s*/i, "")
    .trim();

const mapsQuery = (order: Order) =>
  [
    order.address?.address_line_1 && withoutDoorNumber(order.address.address_line_1),
    order.address?.address_line_2 && withoutDoorNumber(order.address.address_line_2),
    order.address?.city,
    order.address?.state,
    order.address?.postal_code,
  ]
    .filter(Boolean)
    .join(", ");

export default function OrderDetailsPage({ id }: { id: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [move, setMove] = useState<OrderStatus | null>(null);

  const load = useCallback(async () => {
    // The page explains a missing order itself, so no error toast for it.
    const result = await runAction(() => getOrder(id), { quietError: true });
    setOrder(result.ok ? result.data : null);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <DetailSkeleton />;
  if (!order) return <NotFound />;

  const confirmMove = async (shipping?: ShippingDetails) => {
    if (!move) return false;
    const result = await runAction(() => updateOrderStatus(order.id, move, shipping), { loading: "Updating order…" });
    if (result.ok) await load();
    return result.ok;
  };

  return (
    <>
    <PackingSlip order={order} />
    <div className="mx-auto w-full max-w-7xl space-y-6 print:hidden">
      {/* Header */}
      <div className="rounded-3xl border bg-background p-6 shadow-sm print:border-0 print:p-0 print:shadow-none">
        <Link
          href={order.status === "delivered" ? "/admin/orders/completed" : ["paid", "processing", "shipped"].includes(order.status) ? "/admin/orders/pending" : "/admin/orders"}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground print:hidden"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to orders
        </Link>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold tracking-tight">#{order.order_number}</h1>
              <Button
                size="icon-sm"
                variant="ghost"
                className="rounded-full print:hidden"
                onClick={() => copy(order.order_number, "Order number")}
                aria-label="Copy order number"
              >
                <Copy className="h-4 w-4" />
              </Button>
              <StatusBadge status={order.status} className="text-sm" />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Placed {formatDate(order.created_at)} · {order.items.reduce((sum, i) => sum + i.quantity, 0)} posters ·{" "}
              {inr(order.total)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <Button variant="outline" className="rounded-xl" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Packing slip
            </Button>

          </div>
        </div>

        <Tracker order={order} />
      </div>

      {/* What was ordered, the money and the history on one line */}
      <div className="grid items-start gap-6 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Items order={order} />
        <PaymentCard order={order} />
        <div className="lg:col-span-2 xl:col-span-1">
          <Activity order={order} />
        </div>
      </div>

      {/* Who and where, then how it ships: full-width bands, no stretched gaps */}
      <CustomerDeliveryCard order={order} />
      <ShippingCard key={`${order.courier}-${order.tracking_number}-${order.tracking_url}`} order={order} onSaved={load} />

      <NoteCard key={order.admin_note ?? ""} order={order} onSaved={load} />

      <StatusDock status={order.status} paid={!!order.paid_at} onMove={setMove} />

      <StatusDialog
        key={move ?? "closed"}
        target={move}
        subject={`#${order.order_number}`}
        askShipping
        initialShipping={{
          courier: order.courier ?? undefined,
          tracking_number: order.tracking_number ?? undefined,
          tracking_url: order.tracking_url ?? undefined,
        }}
        onClose={() => setMove(null)}
        onConfirm={confirmMove}
      />
    </div>
    </>
  );
}

/* ---------------------------------------------------------------- */

function Card({ title, icon: Icon, action, children, className }: {
  title: string;
  icon: React.ElementType;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-3xl border bg-background p-5 shadow-sm print:break-inside-avoid print:rounded-none print:shadow-none", className)}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-red-50 text-red-500 print:hidden">
            <Icon className="h-4 w-4" />
          </span>
          {title}
        </h2>
        {action && <div className="print:hidden">{action}</div>}
      </div>
      {children}
    </section>
  );
}

function Tracker({ order }: { order: Order }) {
  const stopped = ["pending", "cancelled", "failed", "refunded"].includes(order.status);

  if (stopped) {
    const meta = statusMeta(order.status);
    const when =
      order.status === "cancelled" ? order.cancelled_at : order.status === "refunded" ? order.refunded_at : null;

    return (
      <div className={cn("mt-6 flex items-center gap-3 rounded-2xl px-4 py-3 text-sm ring-1 ring-inset", meta.tone)}>
        <span className={cn("h-2 w-2 shrink-0 rounded-full", meta.dot)} />
        <span>
          <strong className="font-semibold">{meta.label}.</strong> {meta.hint}
          {when && ` · ${formatDate(when)}`}
          {order.status === "pending" &&
            ". If the customer says they paid, check Razorpay before marking it as paid."}
        </span>
      </div>
    );
  }

  const times: Record<string, string | null> = {
    paid: order.paid_at,
    processing: order.processing_at,
    shipped: order.shipped_at,
    delivered: order.delivered_at,
  };
  const reached = FLOW.indexOf(order.status);
  const labels = { paid: "Paid", processing: "Packing", shipped: "Shipped", delivered: "Delivered" } as Record<string, string>;

  return (
    <ol className="mt-6 grid grid-cols-4 gap-2 print:hidden">
      {FLOW.map((step, index) => {
        const done = index <= reached;
        return (
          <li key={step} className="space-y-2">
            <div className={cn("h-1.5 rounded-full", done ? "bg-red-500" : "bg-muted")} />
            <div className="flex items-center gap-1.5 text-sm">
              {done && <Check className="h-3.5 w-3.5 text-red-500" />}
              <span className={cn("font-medium", !done && "text-muted-foreground")}>{labels[step]}</span>
            </div>
            <p className="text-xs text-muted-foreground">{times[step] ? formatDate(times[step]) : done ? "Done" : "Not yet"}</p>
          </li>
        );
      })}
    </ol>
  );
}

function Items({ order }: { order: Order }) {
  const gross = order.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discount = Math.max(0, gross - order.subtotal);
  const offers = offerBySize(order.items).filter((o) => o.free > 0);
  const posters = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <Card title={`Posters (${posters})`} icon={Package}>
      <ul className="divide-y">
        {order.items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 py-3 first:pt-0">
            <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-xl border bg-muted print:h-14 print:w-11">
              {item.image ? (
                <Image src={item.image} alt={item.product_name} fill sizes="64px" className="object-cover" />
              ) : (
                <Package className="absolute inset-0 m-auto h-5 w-5 text-muted-foreground" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              {item.href ? (
                <a href={item.href} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-1 font-semibold hover:text-red-500">
                  <span className="truncate">{item.product_name}</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100 print:hidden" />
                </a>
              ) : (
                <p className="truncate font-semibold">{item.product_name}</p>
              )}
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.product_sku}</p>
              <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                <span className="rounded-full bg-muted px-2 py-0.5 font-semibold">{item.size}</span>
                <span className="text-muted-foreground tabular-nums">
                  {item.quantity} × {inr(item.price)}
                </span>
              </div>
            </div>

            <p className="shrink-0 text-right font-semibold tabular-nums">{inr(item.price * item.quantity)}</p>
          </li>
        ))}
      </ul>

      <dl className="mt-4 space-y-2 border-t pt-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Posters</dt>
          <dd className="tabular-nums">{inr(gross)}</dd>
        </div>
        {discount > 0 && (
          <div className="flex justify-between text-emerald-600">
            <dt>
              Buy 4, get 1 free
              {offers.length > 0 && (
                <span className="text-emerald-600/80">
                  {" "}
                  ({offers.map((o) => `${o.free} free ${o.size}`).join(", ")})
                </span>
              )}
            </dt>
            <dd className="tabular-nums">−{inr(discount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Shipping</dt>
          <dd className="tabular-nums">{order.shipping_amount === 0 ? "Free" : inr(order.shipping_amount)}</dd>
        </div>
        <div className="flex justify-between border-t pt-3 text-lg font-bold">
          <dt>Total</dt>
          <dd className="text-red-500 tabular-nums">{inr(order.total)}</dd>
        </div>
      </dl>
    </Card>
  );
}

function Activity({ order }: { order: Order }) {
  const events = [
    { at: order.created_at, label: "Order placed", text: "Customer started checkout" },
    order.paid_at && {
      at: order.paid_at,
      label: "Payment received",
      text: order.payment_method === "manual" ? "Marked as paid by the team" : `Paid via ${order.payment_method ?? "Razorpay"}`,
    },
    order.processing_at && { at: order.processing_at, label: "Packing started", text: "Being printed and packed" },
    order.shipped_at && {
      at: order.shipped_at,
      label: "Shipped",
      text: [order.courier, order.tracking_number].filter(Boolean).join(" · ") || "Handed to the courier",
    },
    order.delivered_at && { at: order.delivered_at, label: "Delivered", text: "Reached the customer" },
    order.cancelled_at && { at: order.cancelled_at, label: "Cancelled", text: "Will not be shipped" },
    order.refunded_at && { at: order.refunded_at, label: "Refunded", text: "Money returned to the customer" },
  ]
    .filter((event): event is { at: string; label: string; text: string } => !!event)
    .sort((a, b) => b.at.localeCompare(a.at));

  return (
    <Card title="Activity" icon={Check} className="print:hidden">
      <ol className="relative space-y-5 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-border">
        {events.map((event, index) => (
          <li key={event.label} className="relative flex gap-4 pl-7">
            <span
              className={cn(
                "absolute left-0 top-1 h-[15px] w-[15px] rounded-full border-2 border-background ring-1",
                index === 0 ? "bg-red-500 ring-red-500" : "bg-muted ring-border"
              )}
            />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{event.label}</p>
              <p className="text-sm text-muted-foreground">{event.text}</p>
            </div>
            <time className="shrink-0 text-xs text-muted-foreground">{formatDate(event.at)}</time>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function CopyRow({ icon: Icon, label, value, href, children }: {
  icon: React.ElementType;
  label: string;
  value: string | null;
  href?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        {value ? (
          href ? (
            <a href={href} className="break-all font-medium hover:text-red-500">
              {value}
            </a>
          ) : (
            <p className="break-all font-medium">{value}</p>
          )
        ) : (
          <p className="text-muted-foreground">Not given</p>
        )}
        {children}
      </div>
      {value && (
        <Button size="icon-sm" variant="ghost" className="shrink-0 rounded-full print:hidden" onClick={() => copy(value, label)} aria-label={`Copy ${label.toLowerCase()}`}>
          <Copy className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}

function CustomerDeliveryCard({ order }: { order: Order }) {
  const name = fullName(order);
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  const { orders, spent, since } = order.customer;
  const returning = orders > 1;

  const address = order.address;
  const lines = addressLines(order);
  const street = [address?.address_line_1, address?.address_line_2].filter(Boolean) as string[];
  const place = [address?.city, address?.state].filter(Boolean).join(", ");
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery(order))}`;
  const mailto = order.email
    ? `mailto:${order.email}?subject=${encodeURIComponent(`Your Navesha order #${order.order_number}`)}`
    : undefined;

  const tile = "group flex items-center gap-3 rounded-2xl bg-muted/50 px-3 py-2.5 transition hover:bg-muted";
  const tileIcon = "grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-background text-muted-foreground shadow-sm";
  const copyButton = (value: string, label: string) => (
    <Button
      size="icon-sm"
      variant="ghost"
      className="shrink-0 rounded-full opacity-60 transition group-hover:opacity-100 print:hidden"
      onClick={() => copy(value, label)}
      aria-label={`Copy ${label.toLowerCase()}`}
    >
      <Copy className="h-3.5 w-3.5" />
    </Button>
  );

  return (
    <section className="overflow-hidden rounded-3xl border bg-background shadow-sm print:break-inside-avoid print:rounded-none print:shadow-none">
      {/* One header: who the customer is and how often they buy */}
      <div className="relative overflow-hidden bg-gradient-to-br from-neutral-900 via-neutral-800 to-red-950 px-5 py-4 text-white print:bg-none print:p-0 print:text-black">
        <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-red-500/30 blur-3xl print:hidden" />

        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-red-400 to-red-600 text-lg font-bold shadow-lg shadow-red-900/40 ring-2 ring-white/15 print:hidden">
              {initials || <User className="h-6 w-6" />}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50 print:text-black/60">
                Customer &amp; delivery
              </p>
              <p className="truncate text-xl font-semibold">{name}</p>
              <span
                className={cn(
                  "mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold print:hidden",
                  returning ? "bg-amber-400/15 text-amber-300" : "bg-white/10 text-white/70"
                )}
              >
                {returning ? "★ Returning customer" : "First order"}
              </span>
            </div>
          </div>

          <dl className="flex divide-x divide-white/10 rounded-2xl bg-white/5 py-2.5 text-center ring-1 ring-white/10 print:hidden">
            {[
              { label: "Orders", value: String(orders) },
              { label: "Spent", value: inr(spent) },
              {
                label: "Since",
                value: new Date(since).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "Asia/Kolkata" }),
              },
            ].map(({ label, value }) => (
              <div key={label} className="px-5">
                <dt className="text-[11px] text-white/50">{label}</dt>
                <dd className="mt-0.5 whitespace-nowrap font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* One body: contact on the left, address on the right */}
      <div className="grid gap-2 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_16rem]">
        <div className="contents md:grid md:grid-cols-2 md:gap-2 lg:contents">
          <div className="space-y-2">
            <div className={tile}>
              <span className={tileIcon}>
                <Phone className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Phone</p>
                <a href={`tel:${order.phone}`} className="block truncate font-medium hover:text-red-500">
                  {order.phone}
                </a>
              </div>
              {copyButton(order.phone, "Phone")}
            </div>
            <div className={tile}>
              <span className={tileIcon}>
                <Mail className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Email</p>
                {order.email ? (
                  <a href={mailto} className="block truncate font-medium hover:text-red-500">
                    {order.email}
                  </a>
                ) : (
                  <p className="text-sm text-muted-foreground/70">Not given at checkout</p>
                )}
              </div>
              {order.email && copyButton(order.email, "Email")}
            </div>
          </div>

          <div className={cn(tile, "items-start")}>
            <span className={cn(tileIcon, "text-red-500")}>
              <MapPin className="h-4 w-4" />
            </span>
            {lines.length > 0 ? (
              <address className="min-w-0 flex-1 not-italic">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Deliver to</p>
                <p className="font-semibold">
                  {place}
                  {address?.postal_code && (
                    <span className="ml-2 rounded-full bg-background px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-muted-foreground shadow-sm">
                      {address.postal_code}
                    </span>
                  )}
                </p>
                {street.map((line) => (
                  <p key={line} className="text-sm leading-relaxed text-muted-foreground">
                    {line}
                  </p>
                ))}
              </address>
            ) : (
              <p className="flex-1 self-center text-sm text-muted-foreground">No address was saved with this order.</p>
            )}
            {lines.length > 0 && copyButton(lines.join("\n"), "Address")}
          </div>
        </div>

        <div className="grid grid-cols-2 content-center gap-2 pt-2 md:grid-cols-4 lg:grid-cols-2 lg:pt-0 print:hidden">
          <Button
            className="h-11 gap-2 rounded-2xl bg-emerald-500 px-4 text-sm font-semibold text-white shadow-sm shadow-emerald-500/25 hover:bg-emerald-600 [a]:hover:bg-emerald-600"
            asChild
          >
            <a href={whatsappLink(order.phone)} target="_blank" rel="noreferrer">
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </a>
          </Button>
          <Button variant="outline" className="h-11 gap-1.5 rounded-2xl text-sm" asChild>
            <a href={`tel:${order.phone}`}>
              <Phone className="h-4 w-4" />
              Call
            </a>
          </Button>
          {mailto ? (
            <Button variant="outline" className="h-11 gap-1.5 rounded-2xl text-sm" asChild>
              <a href={mailto}>
                <Mail className="h-4 w-4" />
                Email
              </a>
            </Button>
          ) : (
            <Button variant="outline" className="h-11 gap-1.5 rounded-2xl text-sm" disabled title="No email was given">
              <Mail className="h-4 w-4" />
              Email
            </Button>
          )}
          {lines.length > 0 ? (
            <Button className="h-11 gap-1.5 rounded-2xl bg-neutral-900 text-sm text-white hover:bg-neutral-800 [a]:hover:bg-neutral-800" asChild>
              <a href={mapsUrl} target="_blank" rel="noreferrer">
                <MapPin className="h-4 w-4" />
                Maps
              </a>
            </Button>
          ) : (
            <Button variant="outline" className="h-11 gap-1.5 rounded-2xl text-sm" disabled>
              <MapPin className="h-4 w-4" />
              Maps
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}

function ShippingCard({ order, onSaved }: { order: Order; onSaved: () => void }) {
  const [form, setForm] = useState<ShippingDetails>({
    courier: order.courier ?? "",
    tracking_number: order.tracking_number ?? "",
    tracking_url: order.tracking_url ?? "",
  });
  const [saving, setSaving] = useState(false);

  const dirty =
    (form.courier ?? "") !== (order.courier ?? "") ||
    (form.tracking_number ?? "") !== (order.tracking_number ?? "") ||
    (form.tracking_url ?? "") !== (order.tracking_url ?? "");

  const save = async () => {
    setSaving(true);
    const result = await runAction(() => saveShipping(order.id, form));
    setSaving(false);
    if (result.ok) onSaved();
  };

  const trackingText = [
    `Hi ${order.first_name}, your Navesha order #${order.order_number} has been shipped`,
    order.courier && ` with ${order.courier}`,
    order.tracking_number && `. Tracking number: ${order.tracking_number}`,
    order.tracking_url && `. Track it here: ${order.tracking_url}`,
    ".",
  ]
    .filter(Boolean)
    .join("");

  const shippedOn = order.shipped_at ? formatDate(order.shipped_at) : null;
  const headline =
    order.status === "delivered"
      ? `Delivered${order.delivered_at ? ` · ${formatDate(order.delivered_at)}` : ""}`
      : order.status === "shipped"
        ? `In transit${shippedOn ? ` since ${shippedOn}` : ""}`
        : ["paid", "processing"].includes(order.status)
          ? "Waiting to be shipped"
          : "Not shipping";
  // 0 = not shipped, 1 = in transit, 2 = delivered: moves the truck along the route.
  const leg = order.status === "delivered" ? 2 : order.status === "shipped" ? 1 : 0;

  const fields = [
    { key: "courier", icon: Truck, label: "Courier", placeholder: "e.g. India Post", list: "ship-couriers", type: "text" },
    { key: "tracking_number", icon: Hash, label: "Tracking number", placeholder: "e.g. EK123456789IN", type: "text" },
    { key: "tracking_url", icon: Link2, label: "Tracking link", placeholder: "https://", type: "url" },
  ] as const;

  return (
    <section className="overflow-hidden rounded-3xl border bg-background shadow-sm print:hidden">
      {/* Journey */}
      <div className="relative overflow-hidden bg-gradient-to-br from-neutral-900 via-neutral-800 to-red-950 px-5 py-4 text-white">
        <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-red-500/30 blur-3xl" />

        <div className="relative flex flex-wrap items-center gap-x-10 gap-y-4">
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-red-400 to-red-600 shadow-lg shadow-red-900/40 ring-2 ring-white/15">
            <Truck className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">Shipping</p>
            <p className="truncate text-xl font-semibold">{order.courier || "No courier yet"}</p>
            <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white/80">
              <span className={cn("h-1.5 w-1.5 rounded-full", leg === 2 ? "bg-emerald-400" : leg === 1 ? "animate-pulse bg-amber-300" : "bg-white/40")} />
              {headline}
            </span>
          </div>
        </div>

        {/* Route: store → on the way → customer */}
        <div className="relative min-w-[16rem] flex-1 rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
          <div className="relative h-6">
            <div className="absolute inset-x-1 top-1/2 h-px -translate-y-1/2 border-t border-dashed border-white/25" />
            <div
              className="absolute left-1 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-gradient-to-r from-red-400 to-red-500 transition-all duration-700"
              style={{ width: `calc(${leg * 50}% - ${leg === 2 ? 8 : 0}px)` }}
            />
            <span className="absolute left-0 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-red-400 ring-4 ring-red-400/20" />
            <span className={cn("absolute right-0 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full ring-4", leg === 2 ? "bg-emerald-400 ring-emerald-400/20" : "bg-white/30 ring-white/5")} />
            <span
              className="absolute top-1/2 grid h-6 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-neutral-900 shadow-md transition-all duration-700"
              style={{ left: `clamp(12px, ${leg * 50}%, calc(100% - 12px))` }}
            >
              <Truck className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-white/50">
            <span>Navesha</span>
            <span>On the way</span>
            <span>{order.address?.city ?? "Customer"}</span>
          </div>
        </div>
        </div>
      </div>

      {/* Details */}
      <div className="space-y-3 p-4">
        <div className="grid gap-2 md:grid-cols-3">
        {fields.map(({ key, icon: Icon, label, placeholder, type, ...rest }) => (
          <label
            key={key}
            htmlFor={`ship-${key}`}
            className="group flex cursor-text items-center gap-3 rounded-2xl bg-muted/50 px-3 py-2.5 transition focus-within:bg-background focus-within:ring-2 focus-within:ring-red-500/30 hover:bg-muted"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-background text-muted-foreground shadow-sm">
              <Icon className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] uppercase tracking-wider text-muted-foreground">{label}</span>
              <input
                id={`ship-${key}`}
                type={type}
                list={"list" in rest ? rest.list : undefined}
                placeholder={placeholder}
                value={form[key] ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                className={cn(
                  "w-full bg-transparent font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground/60",
                  key === "tracking_number" && "font-mono tracking-wide"
                )}
              />
            </span>
            {order[key] && (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                className="shrink-0 rounded-full opacity-60 transition group-hover:opacity-100"
                onClick={(e) => {
                  e.preventDefault();
                  copy(order[key]!, label);
                }}
                aria-label={`Copy ${label.toLowerCase()}`}
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
            )}
          </label>
        ))}
        </div>
        <datalist id="ship-couriers">
          {COURIERS.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>

        <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Quick courier picks */}
        {!form.courier ? (
          <div className="flex flex-wrap gap-1.5 px-1">
            {COURIERS.slice(0, 4).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setForm((f) => ({ ...f, courier: name }))}
                className="cursor-pointer rounded-full border px-2.5 py-1 text-xs text-muted-foreground transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              >
                {name}
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            className="h-11 min-w-40 gap-1.5 rounded-2xl px-5 text-sm"
            disabled={!dirty || saving}
            onClick={save}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {dirty ? "Save details" : "Saved"}
          </Button>
          {order.status === "shipped" && (order.tracking_number || order.tracking_url) ? (
            <Button className="h-11 gap-1.5 rounded-2xl bg-emerald-500 px-5 text-sm text-white hover:bg-emerald-600 [a]:hover:bg-emerald-600" asChild>
              <a href={`${whatsappLink(order.phone)}?text=${encodeURIComponent(trackingText)}`} target="_blank" rel="noreferrer">
                <MessageCircle className="h-4 w-4" />
                Send tracking
              </a>
            </Button>
          ) : (
            order.tracking_url && (
              <Button variant="outline" className="h-11 gap-1.5 rounded-2xl px-5 text-sm" asChild>
                <a href={order.tracking_url} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" />
                  Track parcel
                </a>
              </Button>
            )
          )}
          {order.status === "shipped" && order.tracking_url && (
            <Button variant="outline" className="h-11 gap-1.5 rounded-2xl px-5 text-sm" asChild>
              <a href={order.tracking_url} target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4" />
                Track parcel
              </a>
            </Button>
          )}
        </div>
        </div>
      </div>
    </section>
  );
}

function PaymentCard({ order }: { order: Order }) {
  const paid = !!order.paid_at;

  return (
    <Card title="Payment" icon={CreditCard}>
      <div className={cn("flex items-center justify-between rounded-2xl px-4 py-3", paid ? "bg-emerald-50" : "bg-amber-50")}>
        <div>
          <p className={cn("font-semibold", paid ? "text-emerald-700" : "text-amber-700")}>
            {paid ? `${inr(order.total)} received` : "Not paid yet"}
          </p>
          <p className="text-xs capitalize text-muted-foreground">
            {paid ? `${order.payment_method ?? "Razorpay"} · ${formatDate(order.paid_at)}` : "Waiting for Razorpay"}
          </p>
        </div>
        {paid && <Check className="h-5 w-5 text-emerald-600" />}
      </div>

      <div className="mt-4 space-y-4">
        <CopyRow icon={CreditCard} label="Razorpay payment ID" value={order.razorpay_payment_id}>
          {order.razorpay_payment_id && (
            <a
              href={`https://dashboard.razorpay.com/app/payments/${order.razorpay_payment_id}`}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-xs text-red-500 hover:underline print:hidden"
            >
              Open in Razorpay
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </CopyRow>
        <CopyRow icon={CreditCard} label="Razorpay order ID" value={order.razorpay_order_id} />
      </div>
    </Card>
  );
}

function NoteCard({ order, onSaved }: { order: Order; onSaved: () => void }) {
  const [note, setNote] = useState(order.admin_note ?? "");
  const [saving, setSaving] = useState(false);
  const dirty = note.trim() !== (order.admin_note ?? "").trim();

  const save = async () => {
    setSaving(true);
    const result = await runAction(() => saveOrderNote(order.id, note));
    setSaving(false);
    if (result.ok) onSaved();
  };

  return (
    <Card title="Team note" icon={StickyNote} className="print:hidden">
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Only the team sees this, e.g. “Customer asked for extra packing”."
          rows={3}
          maxLength={2000}
          className="flex-1 rounded-2xl bg-muted/40"
        />
        <Button className="h-11 shrink-0 gap-1.5 rounded-2xl px-5" disabled={!dirty || saving} onClick={save}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {dirty ? "Save note" : "Saved"}
        </Button>
      </div>
    </Card>
  );
}

function DetailSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6" aria-busy="true" aria-label="Loading order">
      <div className="rounded-3xl border p-6">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="mt-4 h-9 w-56" />
        <Skeleton className="mt-2 h-4 w-72" />
        <div className="mt-6 grid grid-cols-4 gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Skeleton className="h-96 rounded-3xl" />
        <div className="space-y-6">
          <Skeleton className="h-48 rounded-3xl" />
          <Skeleton className="h-40 rounded-3xl" />
        </div>
      </div>
    </div>
  );
}

function NotFound() {
  return (
    <div className="flex flex-col items-center rounded-3xl border px-6 py-20 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-red-50 text-red-500">
        <Package className="h-6 w-6" />
      </span>
      <h1 className="mt-4 text-xl font-semibold">Order not found</h1>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">This order doesn&apos;t exist or may have been deleted.</p>
      <Button className="mt-5 rounded-xl" asChild>
        <Link href="/admin/orders">Back to orders</Link>
      </Button>
    </div>
  );
}
