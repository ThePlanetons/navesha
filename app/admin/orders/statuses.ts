/** Every status an order can have, in the order it normally moves through. */
export const ORDER_STATUSES = [
  "pending",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "failed",
  "refunded",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_META: Record<OrderStatus, { label: string; hint: string; tone: string; dot: string }> = {
  pending: { label: "Awaiting payment", hint: "Checkout started, payment not received", tone: "bg-amber-50 text-amber-700 ring-amber-200", dot: "bg-amber-500" },
  paid: { label: "To pack", hint: "Paid, ready to be packed", tone: "bg-sky-50 text-sky-700 ring-sky-200", dot: "bg-sky-500" },
  processing: { label: "Packing", hint: "Being printed and packed", tone: "bg-violet-50 text-violet-700 ring-violet-200", dot: "bg-violet-500" },
  shipped: { label: "Shipped", hint: "With the courier", tone: "bg-indigo-50 text-indigo-700 ring-indigo-200", dot: "bg-indigo-500" },
  delivered: { label: "Delivered", hint: "Reached the customer", tone: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500" },
  cancelled: { label: "Cancelled", hint: "Will not be shipped", tone: "bg-gray-100 text-gray-600 ring-gray-200", dot: "bg-gray-400" },
  failed: { label: "Payment failed", hint: "The payment did not go through", tone: "bg-red-50 text-red-700 ring-red-200", dot: "bg-red-500" },
  refunded: { label: "Refunded", hint: "Money returned to the customer", tone: "bg-rose-50 text-rose-700 ring-rose-200", dot: "bg-rose-500" },
};

export const statusMeta = (status: string) => STATUS_META[status as OrderStatus] ?? STATUS_META.pending;

/** The three pages under Orders in the sidebar. */
export const ORDER_VIEWS = {
  all: {
    title: "All orders",
    description: "Every order placed in the store, including unpaid checkouts.",
    statuses: ORDER_STATUSES,
  },
  pending: {
    title: "Pending orders",
    description: "Paid orders that still need to be packed, shipped or delivered.",
    statuses: ["paid", "processing", "shipped"],
  },
  completed: {
    title: "Completed orders",
    description: "Orders that have reached the customer.",
    statuses: ["delivered"],
  },
} as const satisfies Record<string, { title: string; description: string; statuses: readonly OrderStatus[] }>;

export type OrderView = keyof typeof ORDER_VIEWS;

/** Where an order may move from each status. */
export const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["paid", "cancelled"],
  paid: ["processing", "shipped", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["refunded"],
  cancelled: ["refunded"],
  failed: ["cancelled"],
  refunded: [],
};

/** The main button for moving an order forward. */
export const NEXT_STEP: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  paid: { to: "processing", label: "Start packing" },
  processing: { to: "shipped", label: "Mark as shipped" },
  shipped: { to: "delivered", label: "Mark as delivered" },
};

/** Wording for each move, used on buttons, menus and confirmations. */
export const ACTION_LABEL: Record<OrderStatus, string> = {
  pending: "Move back to awaiting payment",
  paid: "Mark as paid",
  processing: "Start packing",
  shipped: "Mark as shipped",
  delivered: "Mark as delivered",
  cancelled: "Cancel order",
  failed: "Mark payment as failed",
  refunded: "Mark as refunded",
};

export const canMove = (from: string, to: OrderStatus) =>
  (TRANSITIONS[from as OrderStatus] ?? []).includes(to);

/** Moves that need a confirmation because they are hard to undo. */
export const DANGEROUS: readonly OrderStatus[] = ["cancelled", "refunded"];

/** The fulfilment steps shown as a tracker. */
export const FLOW: readonly OrderStatus[] = ["paid", "processing", "shipped", "delivered"];
