import Image from "next/image";
import Link from "next/link";

import {
  ArrowRight,
  ExternalLink,
  Check,
  Clock,
  CreditCard,
  Gift,
  ImageOff,
  MapPin,
  Package,
  Phone,
  Printer,
  SearchX,
  Truck,
  XCircle,
} from "lucide-react";

import { OFFER, offerBySize } from "@/lib/shop";
import { cn } from "@/lib/utils";

import { getOrderConfirmation, type OrderConfirmation } from "../../actions";
import { CopyOrderNumber, PrintReceipt } from "./order-actions";

const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));

type Tone = "success" | "waiting" | "problem";

const HEADLINES: Record<OrderConfirmation["status"], { tone: Tone; title: (name: string) => string; text: string }> = {
  paid: { tone: "success", title: (n) => `Thank you, ${n}!`, text: "Your payment went through and your order is confirmed." },
  processing: { tone: "success", title: (n) => `Thank you, ${n}!`, text: "Your posters are being printed." },
  shipped: { tone: "success", title: () => "Your order is on its way", text: "Your posters have been shipped." },
  delivered: { tone: "success", title: () => "Delivered", text: "Your posters have arrived. Enjoy them!" },
  pending: {
    tone: "waiting",
    title: () => "Confirming your payment",
    text: "This usually takes a moment. If money left your account, your order is safe and will update here.",
  },
  failed: { tone: "problem", title: () => "Payment didn't go through", text: "No money was taken for this order. You can try again from your cart." },
  cancelled: { tone: "problem", title: () => "Order cancelled", text: "This order was cancelled." },
  refunded: { tone: "problem", title: () => "Order refunded", text: "This order was refunded to your original payment method." },
};

/** Where the order is, as a simple step tracker. */
const STEPS = [
  { key: "placed", label: "Order placed", icon: Check },
  { key: "paid", label: "Payment confirmed", icon: CreditCard },
  { key: "processing", label: "Printing", icon: Printer },
  { key: "shipped", label: "Shipped", icon: Truck },
  { key: "delivered", label: "Delivered", icon: Package },
] as const;

const REACHED: Record<OrderConfirmation["status"], number> = {
  pending: 0,
  failed: 0,
  cancelled: 0,
  refunded: 1,
  paid: 1,
  processing: 2,
  shipped: 3,
  delivered: 4,
};

export default async function OrderDetails({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const result = await getOrderConfirmation(orderId);

  if (!result.ok) {
    return (
      <div className="flex flex-col items-center px-4 py-24 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-red-50 text-red-500">
          <SearchX className="h-9 w-9" />
        </div>
        <h1 className="mt-6 text-3xl font-bold tracking-tight">Order not found</h1>
        <p className="mt-2 max-w-md text-muted-foreground">
          Check the link from your confirmation, or contact us with your order number.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex h-11 items-center rounded-full bg-red-500 px-6 text-sm font-semibold text-white transition hover:bg-red-600"
        >
          Back to the shop
        </Link>
      </div>
    );
  }

  const order = result.data;
  const headline = HEADLINES[order.status];
  const reached = REACHED[order.status];
  const posters = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const stepTimes: Record<string, string | null> = {
    placed: order.created_at,
    paid: order.paid_at,
    processing: order.steps.processing,
    shipped: order.steps.shipped,
    delivered: order.steps.delivered,
  };

  return (
    <div className="px-3 pb-24 sm:px-4 md:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        {/* Hero */}
        <section className="flex flex-col items-center text-center">
          <StatusBadge tone={headline.tone} />

          <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl">{headline.title(order.first_name)}</h1>
          <p className="mt-3 max-w-lg text-muted-foreground">{headline.text}</p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm text-muted-foreground">
            <span>Order</span>
            <CopyOrderNumber value={order.order_number} />
            <span>· {formatDate(order.created_at)}</span>
          </div>
        </section>

        {/* Tracker */}
        {headline.tone !== "problem" && (
          <ol className="mx-auto mt-12 grid max-w-3xl grid-cols-5">
            {STEPS.map((step, index) => {
              const done = index <= reached;
              const Icon = step.icon;

              return (
                <li key={step.key} className="relative flex flex-col items-center text-center">
                  {index > 0 && (
                    <span
                      className={cn(
                        "absolute right-1/2 top-5 h-0.5 w-full -translate-y-1/2",
                        done ? "bg-emerald-500" : "bg-border"
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      "relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 bg-background transition",
                      done ? "border-emerald-500 bg-emerald-500 text-white" : "text-muted-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className={cn("mt-2 text-xs font-medium sm:text-sm", !done && "text-muted-foreground")}>
                    {step.label}
                  </span>
                  {stepTimes[step.key] && (
                    <span className="mt-0.5 hidden text-[11px] text-muted-foreground sm:block">{formatDay(stepTimes[step.key]!)}</span>
                  )}
                </li>
              );
            })}
          </ol>
        )}

        {(order.status === "shipped" || order.status === "delivered") && (
          <TrackingPanel order={order} />
        )}

        <div className="mt-14 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* Items */}
          <section className="rounded-3xl border p-5 sm:p-6">
            <h2 className="text-lg font-bold tracking-tight">
              Your posters <span className="font-normal text-muted-foreground">· {posters}</span>
            </h2>

            <ul className="mt-5 divide-y">
              {order.items.map((item) => {
                const thumb = (
                  <div className="relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-xl bg-muted ring-1 ring-black/5">
                    {item.image ? (
                      <Image src={item.image} alt={item.name} fill sizes="64px" className="object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-muted-foreground">
                        <ImageOff className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                );

                return (
                  <li key={item.id} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                    {item.href ? <Link href={item.href}>{thumb}</Link> : thumb}

                    <div className="min-w-0 flex-1">
                      {item.href ? (
                        <Link href={item.href} className="line-clamp-2 text-sm font-semibold hover:text-red-600">
                          {item.name}
                        </Link>
                      ) : (
                        <p className="line-clamp-2 text-sm font-semibold">{item.name}</p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        Size {item.size} · {item.quantity} × {rupees(item.price)}
                      </p>
                    </div>

                    <p className="text-sm font-semibold">{rupees(item.price * item.quantity)}</p>
                  </li>
                );
              })}
            </ul>

            <dl className="mt-6 space-y-2 border-t pt-5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="font-medium">{rupees(order.subtotal)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt className="flex items-center gap-1.5">
                    <Gift className="h-3.5 w-3.5" /> Buy {OFFER.buy}, get {OFFER.free} free
                    <span className="text-xs font-normal">
                      ({offerBySize(order.items)
                        .filter((size) => size.free > 0)
                        .map((size) => `${size.free} × ${size.size}`)
                        .join(", ")})
                    </span>
                  </dt>
                  <dd className="font-medium">−{rupees(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Shipping</dt>
                <dd className="font-medium">{rupees(order.shipping)}</dd>
              </div>
              <div className="flex items-baseline justify-between border-t pt-4">
                <dt className="text-base font-semibold">{headline.tone === "success" ? "Total paid" : "Total"}</dt>
                <dd className="text-2xl font-bold tracking-tight">{rupees(order.total)}</dd>
              </div>
            </dl>
          </section>

          {/* Details */}
          <aside className="space-y-4">
            <InfoCard icon={MapPin} title="Delivering to">
              {order.delivery ? (
                <>
                  {order.first_name}
                  <br />
                  {[order.delivery.city, order.delivery.state].filter(Boolean).join(", ")}
                  {order.delivery.postal_code && ` ${order.delivery.postal_code}`}
                </>
              ) : (
                "Address on file"
              )}
            </InfoCard>

            <InfoCard icon={Phone} title="Contact">
              {order.phone_hint}
              {order.email_hint && (
                <>
                  <br />
                  {order.email_hint}
                </>
              )}
            </InfoCard>

            <InfoCard icon={CreditCard} title="Payment">
              {order.paid_at ? `Paid with Razorpay · ${formatDate(order.paid_at)}` : headline.tone === "problem" ? "Not paid" : "Waiting for confirmation"}
            </InfoCard>

            <div className="rounded-3xl bg-muted/40 p-5 text-sm">
              <p className="font-semibold">Need help?</p>
              <p className="mt-1 text-muted-foreground">
                Mention order <span className="font-mono font-semibold text-foreground">{order.order_number}</span> when
                you contact us, and we&apos;ll find it straight away.
              </p>
            </div>
          </aside>
        </div>

        {/* Actions */}
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row print:hidden">
          <Link
            href="/"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-red-500 px-7 font-semibold text-white shadow-lg shadow-red-500/20 transition hover:bg-red-600"
          >
            Continue shopping
            <ArrowRight className="h-4 w-4" />
          </Link>
          <PrintReceipt />
        </div>
      </div>
    </div>
  );
}

const formatDay = (value: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(value));

/** Courier, tracking number and a link to follow the parcel. */
function TrackingPanel({ order }: { order: OrderConfirmation }) {
  const delivered = order.status === "delivered";
  const tracking = order.tracking;
  const when = delivered ? order.steps.delivered : order.steps.shipped;

  return (
    <section className="relative mx-auto mt-10 max-w-3xl overflow-hidden rounded-3xl bg-gradient-to-br from-neutral-900 via-neutral-800 to-red-950 p-6 text-white shadow-xl sm:p-7 print:bg-none print:text-black print:shadow-none">
      <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-red-500/30 blur-3xl print:hidden" />

      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15 print:hidden">
            {delivered ? <Package className="h-5 w-5" /> : <Truck className="h-5 w-5" />}
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50 print:text-black/60">
              {delivered ? "Delivered" : "On its way"}
            </p>
            <p className="mt-1 text-xl font-semibold">
              {tracking?.courier ? `${delivered ? "Delivered by" : "Shipped with"} ${tracking.courier}` : delivered ? "Your parcel has arrived" : "Your parcel has been shipped"}
            </p>
            {when && <p className="mt-0.5 text-sm text-white/60 print:text-black/60">{formatDate(when)}</p>}
          </div>
        </div>

        {tracking?.url && !delivered && (
          <a
            href={tracking.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-red-500 px-6 text-sm font-semibold text-white shadow-lg shadow-red-500/30 transition hover:bg-red-600 print:hidden"
          >
            Track your parcel
            <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </div>

      {tracking?.number ? (
        <div className="relative mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10 print:bg-transparent print:px-0">
          <p className="text-sm text-white/60 print:text-black/60">Tracking number</p>
          <div className="text-foreground">
            <CopyOrderNumber value={tracking.number} label="tracking number" />
          </div>
        </div>
      ) : (
        !delivered && (
          <p className="relative mt-5 text-sm text-white/60 print:text-black/60">
            Tracking details will appear here as soon as the courier shares them.
          </p>
        )
      )}

      {tracking?.number && !tracking.url && !delivered && (
        <p className="relative mt-3 text-sm text-white/60 print:hidden">
          Use this number on {tracking.courier ? `the ${tracking.courier}` : "the courier's"} website to follow your parcel.
        </p>
      )}
    </section>
  );
}

function StatusBadge({ tone }: { tone: Tone }) {
  const styles = {
    success: { ring: "bg-emerald-100", dot: "bg-emerald-500", icon: <Check className="h-10 w-10" strokeWidth={3} /> },
    waiting: { ring: "bg-amber-100", dot: "bg-amber-500", icon: <Clock className="h-10 w-10" strokeWidth={2.5} /> },
    problem: { ring: "bg-red-100", dot: "bg-red-500", icon: <XCircle className="h-10 w-10" strokeWidth={2.5} /> },
  }[tone];

  return (
    <div className={cn("flex h-28 w-28 items-center justify-center rounded-full animate-in zoom-in-50 fade-in duration-500", styles.ring)}>
      <div className={cn("flex h-20 w-20 items-center justify-center rounded-full text-white shadow-lg", styles.dot)}>
        {styles.icon}
      </div>
    </div>
  );
}

function InfoCard({ icon: Icon, title, children }: { icon: typeof MapPin; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 rounded-3xl border p-5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-500">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 text-sm">
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 text-muted-foreground">{children}</p>
      </div>
    </div>
  );
}

export function OrderSkeleton() {
  return (
    <div className="px-3 pb-24 sm:px-4 md:px-6 lg:px-8" aria-busy="true" aria-label="Loading your order">
      <div className="mx-auto flex max-w-5xl flex-col items-center">
        <div className="h-28 w-28 animate-pulse rounded-full bg-muted" />
        <div className="mt-6 h-11 w-80 max-w-full animate-pulse rounded-2xl bg-muted" />
        <div className="mt-3 h-5 w-64 animate-pulse rounded-full bg-muted" />
        <div className="mt-6 h-10 w-72 animate-pulse rounded-full bg-muted" />
        <div className="mt-12 h-16 w-full max-w-3xl animate-pulse rounded-2xl bg-muted/70" />
        <div className="mt-14 grid w-full gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="h-96 animate-pulse rounded-3xl bg-muted" />
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-3xl bg-muted" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
