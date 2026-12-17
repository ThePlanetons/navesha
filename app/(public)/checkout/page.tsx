"use client";

import Image from "next/image";
import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";

import { useEffect, useState } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { type FieldError as RHFFieldError, useForm } from "react-hook-form";

import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  Gift,
  ImageOff,
  Loader2,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { toast } from "sonner";

import type { RazorpayConstructor, RazorpayResponse } from "@/types/razorpay";

import { useCart } from "@/contexts/cart-provider";
import { runAction } from "@/lib/actions/run-action";
import { OFFER } from "@/lib/shop";
import { cn } from "@/lib/utils";

import { OfferProgress } from "../_components/cart-drawer";
import { type CartLine, useCartDetails } from "../_components/use-cart-details";
import { createCheckoutOrder, verifyPayment } from "./actions";
import { type CustomerInput, customerSchema } from "./schema";

declare global {
  interface Window {
    Razorpay: RazorpayConstructor;
  }
}

/** Contact and address are kept on this device only, to fill the form next time. */
const SAVED_DETAILS_KEY = "navesha-checkout-details";

const EMPTY: CustomerInput = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  address_line_1: "",
  address_line_2: "",
  city: "",
  state: "",
  postal_code: "",
};

const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh",
  "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal",
];

const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;

export default function CheckoutPage() {
  const router = useRouter();
  const { clearCart, removeFromCart } = useCart();
  const { lines, totals, loading, failed, hasUnavailable } = useCartDetails();

  const [paymentReady, setPaymentReady] = useState(false);
  const [paying, setPaying] = useState(false);
  const [saveDetails, setSaveDetails] = useState(true);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CustomerInput>({
    resolver: zodResolver(customerSchema),
    defaultValues: EMPTY,
  });

  // Fill in details saved on this device last time.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SAVED_DETAILS_KEY);
      if (saved) reset({ ...EMPTY, ...JSON.parse(saved) });
    } catch {
      localStorage.removeItem(SAVED_DETAILS_KEY);
    }
  }, [reset]);

  // The script may already be on the page from an earlier visit.
  useEffect(() => {
    if (typeof window.Razorpay === "function") setPaymentReady(true);
  }, []);

  const busy = isSubmitting || paying;
  const canPay = !busy && !hasUnavailable && paymentReady && lines.length > 0;

  const onSubmit = async (values: CustomerInput) => {
    if (typeof window.Razorpay !== "function") {
      toast.error("The payment window is still loading. Please try again in a moment.");
      return;
    }

    if (saveDetails) localStorage.setItem(SAVED_DETAILS_KEY, JSON.stringify(values));
    else localStorage.removeItem(SAVED_DETAILS_KEY);

    // Creates the order and its payment in one call; prices come from the server.
    const created = await runAction(
      () =>
        createCheckoutOrder({
          customer: values,
          items: lines.map(({ sku, size, quantity }) => ({ sku, size, quantity })),
        }),
      { loading: "Preparing your order…", success: false }
    );

    if (!created.ok) return;

    const order = created.data;

    setPaying(true);

    const razorpay = new window.Razorpay({
      key: order.key,
      amount: order.amount * 100,
      currency: order.currency,
      order_id: order.razorpay_order_id,
      name: "Navesha",
      description: `${totals.items} ${totals.items === 1 ? "poster" : "posters"}`,
      prefill: {
        name: [values.first_name, values.last_name].filter(Boolean).join(" "),
        email: values.email || undefined,
        contact: values.phone,
      },
      theme: { color: "#ef4444" },
      modal: {
        ondismiss: () => {
          setPaying(false);
          toast("Payment cancelled. Your cart is still here whenever you're ready.");
        },
      },

      handler: async (response: RazorpayResponse) => {
        const verified = await runAction(
          () =>
            verifyPayment({
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
              order_id: order.order_id,
            }),
          { loading: "Confirming your payment…" }
        );

        if (!verified.ok) {
          setPaying(false);
          return;
        }

        clearCart();
        router.push(`/success/${order.order_id}`);
      },
    });

    razorpay.on("payment.failed", (response) => {
      toast.error(response.error.description || "The payment didn't go through. Please try again.");
    });

    razorpay.open();
  };

  const removeUnavailable = () => {
    lines.filter((line) => line.unavailable).forEach((line) => removeFromCart(line.sku, line.size));
  };

  if (loading) return <CheckoutSkeleton />;

  if (failed) {
    return (
      <StateMessage
        icon={<AlertTriangle className="h-9 w-9" />}
        title="We couldn't load your cart"
        text="Check your connection and refresh the page."
        action={<PrimaryLink href="/checkout">Try again</PrimaryLink>}
      />
    );
  }

  if (lines.length === 0) {
    return (
      <StateMessage
        icon={<ShoppingBag className="h-9 w-9" />}
        title="Your cart is empty"
        text="Add a few posters and come back here to check out."
        action={<PrimaryLink href="/">Start shopping</PrimaryLink>}
      />
    );
  }

  const payLabel = !paymentReady ? "Loading payment…" : busy ? "Opening payment…" : `Pay ${rupees(totals.total)}`;

  const payButton = (className?: string) => (
    <button
      type="submit"
      form="checkout-form"
      disabled={!canPay}
      className={cn(
        "inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-red-500 text-base font-semibold text-white shadow-lg shadow-red-500/20 transition hover:bg-red-600 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60",
        className
      )}
    >
      {busy || !paymentReady ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
      {payLabel}
    </button>
  );

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" onReady={() => setPaymentReady(true)} />

      <div className="px-3 pb-24 sm:px-4 md:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          {/* Header */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground">
                <ArrowLeft className="h-4 w-4" />
                Continue shopping
              </Link>
              <h1 className="mt-3 text-4xl font-bold tracking-tight">Checkout</h1>
            </div>

            <Steps />
          </div>

          {/* Mobile summary */}
          <details className="group mt-6 rounded-2xl border bg-muted/30 lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between p-4">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <ShoppingBag className="h-4 w-4" />
                Order summary · {totals.items} {totals.items === 1 ? "poster" : "posters"}
                <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
              </span>
              <span className="text-lg font-bold">{rupees(totals.total)}</span>
            </summary>
            <div className="border-t p-4">
              <Summary lines={lines} totals={totals} />
            </div>
          </details>

          <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_400px] xl:gap-14">
            {/* Form */}
            <form id="checkout-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-8">
              <Section number={1} title="Contact" hint="We'll only use these for updates on this order.">
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label="First name" autoComplete="given-name" error={errors.first_name} {...register("first_name")} />
                  <TextField label="Last name" optional autoComplete="family-name" error={errors.last_name} {...register("last_name")} />
                  <TextField
                    label="Phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="98765 43210"
                    error={errors.phone}
                    {...register("phone")}
                  />
                  <TextField
                    label="Email"
                    optional
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="For your receipt"
                    error={errors.email as RHFFieldError | undefined}
                    {...register("email")}
                  />
                </div>
              </Section>

              <Section number={2} title="Delivery address">
                <div className="grid gap-4 sm:grid-cols-6">
                  <TextField
                    className="sm:col-span-6"
                    label="Address"
                    autoComplete="address-line1"
                    placeholder="House number, street"
                    error={errors.address_line_1}
                    {...register("address_line_1")}
                  />
                  <TextField
                    className="sm:col-span-6"
                    label="Apartment, landmark"
                    optional
                    autoComplete="address-line2"
                    error={errors.address_line_2}
                    {...register("address_line_2")}
                  />
                  <TextField className="sm:col-span-2" label="City" autoComplete="address-level2" error={errors.city} {...register("city")} />
                  <TextField
                    className="sm:col-span-2"
                    label="State"
                    list="indian-states"
                    autoComplete="address-level1"
                    error={errors.state}
                    {...register("state")}
                  />
                  <TextField
                    className="sm:col-span-2"
                    label="PIN code"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    maxLength={6}
                    placeholder="600001"
                    error={errors.postal_code}
                    {...register("postal_code")}
                  />
                  <datalist id="indian-states">
                    {INDIAN_STATES.map((state) => (
                      <option key={state} value={state} />
                    ))}
                  </datalist>
                </div>

                <label className="mt-5 flex cursor-pointer items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={saveDetails}
                    onChange={(event) => setSaveDetails(event.target.checked)}
                    className="h-4 w-4 accent-red-500"
                  />
                  Save these details on this device for next time
                </label>
              </Section>

              <Section number={3} title="Payment">
                <div className="flex items-start gap-4 rounded-2xl border bg-muted/30 p-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-background text-red-500 shadow-sm">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div className="text-sm">
                    <p className="font-semibold">Pay securely with Razorpay</p>
                    <p className="mt-0.5 text-muted-foreground">
                      UPI, cards, net banking and wallets. You&apos;ll choose how to pay in the next step.
                    </p>
                  </div>
                </div>
              </Section>

              {hasUnavailable && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Some posters in your cart are no longer available.
                  </span>
                  <button type="button" onClick={removeUnavailable} className="font-semibold underline underline-offset-4">
                    Remove them
                  </button>
                </div>
              )}

              <div className="lg:hidden">
                {payButton()}
                <p className="mt-3 text-center text-xs text-muted-foreground">
                  By paying you agree to receive order updates by phone and email.
                </p>
              </div>
            </form>

            {/* Desktop summary */}
            <aside className="hidden lg:block">
              <div className="sticky top-[6.5rem] rounded-3xl border bg-muted/30 p-6">
                <h2 className="text-lg font-bold tracking-tight">Order summary</h2>
                <div className="mt-5">
                  <Summary lines={lines} totals={totals} />
                </div>
                {payButton("mt-6")}
                <ul className="mt-5 space-y-2 text-xs text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5" /> Payments are encrypted and handled by Razorpay
                  </li>
                  <li className="flex items-center gap-2">
                    <Truck className="h-3.5 w-3.5" /> Flat shipping, one charge per order
                  </li>
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </>
  );
}

type Totals = ReturnType<typeof useCartDetails>["totals"];

function Summary({ lines, totals }: { lines: CartLine[]; totals: Totals }) {
  return (
    <>
      <ul className="space-y-4">
        {lines.map((line) => (
          <li key={`${line.sku}-${line.size}`} className={cn("flex items-center gap-4", line.unavailable && "opacity-50")}>
            <div className="relative shrink-0">
              <div className="relative aspect-[4/5] w-16 overflow-hidden rounded-xl bg-muted ring-1 ring-black/5">
                {line.image ? (
                  <Image src={line.image} alt={line.name} fill sizes="64px" className="object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted-foreground">
                    <ImageOff className="h-4 w-4" />
                  </div>
                )}
              </div>
              <span className="absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-foreground px-1.5 text-xs font-semibold text-background">
                {line.quantity}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-semibold">{line.name}</p>
              <p className="text-xs text-muted-foreground">
                {line.unavailable ? "No longer available" : `Size ${line.size}`}
              </p>
            </div>

            <p className="text-sm font-semibold">{rupees(line.lineTotal)}</p>
          </li>
        ))}
      </ul>

      <div className="mt-6">
        <OfferProgress sizes={totals.sizes} />
      </div>

      <dl className="mt-5 space-y-2 border-t pt-5 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Subtotal · {totals.items} {totals.items === 1 ? "poster" : "posters"}</dt>
          <dd className="font-medium">{rupees(totals.subtotal)}</dd>
        </div>
        {totals.discount > 0 && (
          <div className="flex justify-between text-emerald-700">
            <dt className="flex items-center gap-1.5">
              <Gift className="h-3.5 w-3.5" /> Buy {OFFER.buy}, get {OFFER.free} free
            </dt>
            <dd className="font-medium">−{rupees(totals.discount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Shipping</dt>
          <dd className="font-medium">{rupees(totals.shipping)}</dd>
        </div>
        <div className="flex items-baseline justify-between border-t pt-4">
          <dt className="text-base font-semibold">Total</dt>
          <dd className="text-2xl font-bold tracking-tight">{rupees(totals.total)}</dd>
        </div>
        {totals.discount > 0 && (
          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-center text-xs font-medium text-emerald-700">
            You&apos;re saving {rupees(totals.discount)} on this order
          </p>
        )}
      </dl>
    </>
  );
}

function Steps() {
  const steps = [
    { label: "Cart", done: true },
    { label: "Details", current: true },
    { label: "Payment" },
  ];

  return (
    <ol className="flex items-center gap-2 text-sm">
      {steps.map((step, index) => (
        <li key={step.label} className="flex items-center gap-2">
          {index > 0 && <span className="h-px w-6 bg-border" />}
          <span
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold",
              step.done && "bg-emerald-600 text-white",
              step.current && "bg-foreground text-background",
              !step.done && !step.current && "border text-muted-foreground"
            )}
          >
            {step.done ? <Check className="h-3.5 w-3.5" /> : index + 1}
          </span>
          <span className={cn("font-medium", !step.current && "text-muted-foreground")}>{step.label}</span>
        </li>
      ))}
    </ol>
  );
}

function Section({ number, title, hint, children }: { number: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-50 text-sm font-bold text-red-600">
          {number}
        </span>
        <div>
          <h2 className="text-lg font-bold tracking-tight">{title}</h2>
          {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

type TextFieldProps = React.ComponentProps<"input"> & {
  label: string;
  optional?: boolean;
  error?: RHFFieldError;
};

function TextField({ label, optional, error, className, id, ...props }: TextFieldProps) {
  const inputId = id ?? `field-${props.name}`;

  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 flex items-center gap-1.5 text-sm font-medium">
        {label}
        {optional && <span className="text-xs font-normal text-muted-foreground">Optional</span>}
      </label>
      <input
        id={inputId}
        aria-invalid={!!error}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={cn(
          "h-12 w-full rounded-xl border bg-background px-4 text-sm outline-none transition placeholder:text-muted-foreground/60",
          "focus:border-red-400 focus:ring-4 focus:ring-red-500/10",
          error && "border-red-400 bg-red-50/40"
        )}
        {...props}
      />
      {error?.message && (
        <p id={`${inputId}-error`} className="mt-1.5 text-xs font-medium text-red-600">
          {error.message}
        </p>
      )}
    </div>
  );
}

function StateMessage({ icon, title, text, action }: { icon: React.ReactNode; title: string; text: string; action: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-24 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-red-50 text-red-500">{icon}</div>
      <h1 className="mt-6 text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 max-w-md text-muted-foreground">{text}</p>
      <div className="mt-8">{action}</div>
    </div>
  );
}

function PrimaryLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-11 items-center rounded-full bg-red-500 px-6 text-sm font-semibold text-white transition hover:bg-red-600"
    >
      {children}
    </Link>
  );
}

function CheckoutSkeleton() {
  return (
    <div className="px-3 pb-24 sm:px-4 md:px-6 lg:px-8" aria-busy="true" aria-label="Loading checkout">
      <div className="mx-auto max-w-6xl">
        <div className="h-4 w-36 animate-pulse rounded-full bg-muted" />
        <div className="mt-4 h-10 w-48 animate-pulse rounded-2xl bg-muted" />

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_400px] xl:gap-14">
          <div className="space-y-8">
            {[4, 6, 1].map((fields, i) => (
              <div key={i} className="rounded-3xl border p-6">
                <div className="h-6 w-40 animate-pulse rounded-full bg-muted" />
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {Array.from({ length: fields }).map((_, j) => (
                    <div key={j} className="h-12 animate-pulse rounded-xl bg-muted" />
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="hidden h-[28rem] animate-pulse rounded-3xl bg-muted lg:block" />
        </div>
      </div>
    </div>
  );
}
