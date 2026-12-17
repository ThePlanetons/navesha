import { offerBySize } from "@/lib/shop";

import { formatDate, fullName, inr } from "../../_components/format";
import { statusMeta } from "../../statuses";
import type { Order } from "../../types";

/**
 * The printed packing slip: only shown when printing, and sized to the top
 * half of an A4 sheet (190 × 133 mm inside 10 mm margins) so the sheet can
 * be cut in two along the dashed line.
 */
export function PackingSlip({ order }: { order: Order }) {
  const posters = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const gross = order.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discount = Math.max(0, gross - order.subtotal);
  const free = offerBySize(order.items).filter((o) => o.free > 0);
  const address = order.address;

  // Many lines: tighten the rows so the slip still fits half a page.
  const dense = order.items.length > 8;

  return (
    <div className="hidden print:block">
      <style>{`@page { size: A4 portrait; margin: 10mm; }`}</style>

      <article
        className="flex h-[133mm] w-[190mm] flex-col overflow-hidden text-[9pt] leading-snug text-black"
        style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
      >
        {/* Header */}
        <header className="flex items-end justify-between border-b-2 border-black pb-[2.5mm]">
          <div>
            <p className="text-[15pt] font-extrabold leading-none tracking-[0.08em] text-red-600">NAVESHA</p>
            <p className="mt-[0.8mm] text-[6.5pt] tracking-[0.45em] text-neutral-500">GIFTORY</p>
          </div>
          <div className="text-right">
            <p className="text-[7pt] uppercase tracking-widest text-neutral-500">Packing slip</p>
            <p className="font-mono text-[12pt] font-bold leading-tight">#{order.order_number}</p>
            <p className="text-[7.5pt] text-neutral-600">{formatDate(order.created_at)}</p>
          </div>
        </header>

        {/* Addresses and order facts */}
        <section className="grid grid-cols-[1.35fr_1fr] gap-[4mm] py-[3mm]">
          <div className="rounded-[2mm] border-[0.3mm] border-black px-[3mm] py-[2mm]">
            <p className="text-[7pt] font-semibold uppercase tracking-widest text-neutral-500">Ship to</p>
            <p className="mt-[0.5mm] text-[11pt] font-bold leading-tight">{fullName(order)}</p>
            {address ? (
              <>
                {address.address_line_1 && <p>{address.address_line_1}</p>}
                {address.address_line_2 && <p>{address.address_line_2}</p>}
                <p>{[address.city, address.state].filter(Boolean).join(", ")}</p>
                {address.postal_code && <p className="font-bold tracking-wider">PIN {address.postal_code}</p>}
              </>
            ) : (
              <p className="text-neutral-500">No address saved</p>
            )}
            <p className="mt-[0.5mm] font-semibold">Ph: {order.phone}</p>
          </div>

          <dl className="grid content-start grid-cols-[auto_1fr] gap-x-[3mm] gap-y-[0.8mm] text-[8pt]">
            <dt className="text-neutral-500">Status</dt>
            <dd className="font-semibold">{statusMeta(order.status).label}</dd>
            <dt className="text-neutral-500">Payment</dt>
            <dd className="font-semibold capitalize">{order.paid_at ? `Paid · ${order.payment_method ?? "Razorpay"}` : "Not paid"}</dd>
            <dt className="text-neutral-500">Posters</dt>
            <dd className="font-semibold">{posters}</dd>
            {order.courier && (
              <>
                <dt className="text-neutral-500">Courier</dt>
                <dd className="font-semibold">{order.courier}</dd>
              </>
            )}
            {order.tracking_number && (
              <>
                <dt className="text-neutral-500">Tracking</dt>
                <dd className="break-all font-mono font-semibold">{order.tracking_number}</dd>
              </>
            )}
            {order.email && (
              <>
                <dt className="text-neutral-500">Email</dt>
                <dd className="break-all">{order.email}</dd>
              </>
            )}
          </dl>
        </section>

        {/* Items */}
        <table className="w-full border-collapse text-[8pt]">
          <thead>
            <tr className="border-y-[0.3mm] border-black text-left text-[7pt] uppercase tracking-wider text-neutral-600">
              <th className="w-[5mm] py-[1mm] font-semibold">✓</th>
              <th className="py-[1mm] font-semibold">Poster</th>
              <th className="py-[1mm] font-semibold">SKU</th>
              <th className="py-[1mm] text-center font-semibold">Size</th>
              <th className="py-[1mm] text-center font-semibold">Qty</th>
              <th className="py-[1mm] text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id} className="border-b-[0.2mm] border-neutral-300">
                <td className={dense ? "py-[0.4mm]" : "py-[1.1mm]"}>
                  <span className="inline-block h-[3mm] w-[3mm] border-[0.3mm] border-black" />
                </td>
                <td className={`max-w-[70mm] truncate pr-[2mm] font-medium ${dense ? "py-[0.4mm]" : "py-[1.1mm]"}`}>{item.product_name}</td>
                <td className="font-mono text-[7.5pt] text-neutral-600">{item.product_sku}</td>
                <td className="text-center font-bold">{item.size}</td>
                <td className="text-center font-bold">{item.quantity}</td>
                <td className="text-right tabular-nums">{inr(item.price * item.quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals and note, pinned to the bottom of the half page */}
        <footer className="mt-auto flex items-end justify-between gap-[6mm] pt-[2mm]">
          <div className="max-w-[95mm] text-[7.5pt] text-neutral-600">
            {order.admin_note && (
              <p className="mb-[1mm] rounded-[1.5mm] bg-neutral-100 px-[2mm] py-[1mm] text-black">
                <span className="font-semibold">Note: </span>
                {order.admin_note}
              </p>
            )}
            <p className="font-semibold text-black">Thank you for shopping with Navesha!</p>
            <p>Questions? support@navesha.com · quote #{order.order_number}</p>
          </div>

          <dl className="grid min-w-[55mm] grid-cols-[1fr_auto] gap-x-[4mm] gap-y-[0.5mm] text-[8pt] tabular-nums">
            <dt className="text-neutral-600">Posters</dt>
            <dd className="text-right">{inr(gross)}</dd>
            {discount > 0 && (
              <>
                <dt className="text-neutral-600">
                  Buy 4 get 1{free.length > 0 && ` (${free.map((f) => `${f.free} ${f.size}`).join(", ")})`}
                </dt>
                <dd className="text-right">−{inr(discount)}</dd>
              </>
            )}
            <dt className="text-neutral-600">Shipping</dt>
            <dd className="text-right">{order.shipping_amount === 0 ? "Free" : inr(order.shipping_amount)}</dd>
            <dt className="mt-[0.8mm] border-t-[0.3mm] border-black pt-[0.8mm] text-[10pt] font-bold">Total</dt>
            <dd className="mt-[0.8mm] border-t-[0.3mm] border-black pt-[0.8mm] text-right text-[10pt] font-bold">{inr(order.total)}</dd>
          </dl>
        </footer>
      </article>

      {/* Cut here: the bottom half of the sheet stays free */}
      <div className="mt-[2mm] flex w-[190mm] items-center gap-[2mm] text-[7pt] text-neutral-400">
        <span>✂</span>
        <span className="flex-1 border-t-[0.3mm] border-dashed border-neutral-400" />
      </div>
    </div>
  );
}
