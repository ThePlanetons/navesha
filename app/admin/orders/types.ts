import type { OrderStatus } from "./statuses";

export type OrderListItem = {
  id: string;
  order_number: string;
  first_name: string;
  last_name: string | null;
  email: string | null;
  phone: string;
  total: number;
  status: OrderStatus;
  payment_method: string | null;
  paid_at: string | null;
  created_at: string;
  city: string | null;
  posters: number;
  sizes: string[];
};

export type OrderItem = {
  id: string;
  product_sku: string;
  product_name: string;
  size: string;
  price: number;
  quantity: number;
  image: string | null;
  href: string | null;
};

export type OrderAddress = {
  address_line_1: string | null;
  address_line_2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
};

export type Order = {
  id: string;
  order_number: string;
  status: OrderStatus;
  subtotal: number;
  shipping_amount: number;
  total: number;
  created_at: string;
  updated_at: string | null;
  paid_at: string | null;
  processing_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  refunded_at: string | null;
  payment_method: string | null;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  courier: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  admin_note: string | null;
  first_name: string;
  last_name: string | null;
  phone: string;
  email: string | null;
  items: OrderItem[];
  address: OrderAddress | null;
  /** Paid orders from the same phone number, this one included. */
  customer: { orders: number; spent: number; since: string };
};

export type ShippingDetails = {
  courier?: string;
  tracking_number?: string;
  tracking_url?: string;
};
