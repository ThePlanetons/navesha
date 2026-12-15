import { CartProvider } from "@/contexts/cart-provider";
import { PosterPricesProvider } from "@/contexts/poster-prices-provider";
import { getPosterPrices } from "@/lib/poster-prices";

import NavbarWrapper from "./_components/navbar-wrapper";
import Footer from "./_components/footer";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  // Loaded on the server so prices are in the first paint (no ₹0 flash).
  // If this fails, the provider retries in the browser.
  const initialPrices = await getPosterPrices().catch(() => null);

  return (
    <>
      <CartProvider>
        <PosterPricesProvider initialPrices={initialPrices}>
          <NavbarWrapper />

          <main>
            <div className="pt-[4rem] md:pt-[5.5rem]">
              {children}
            </div>
          </main>

          <Footer />
        </PosterPricesProvider>
      </CartProvider>
    </>
  );
}

// | Stage                    | status     | paid_at           |
// | ------------------------ | ---------- | ----------------- |
// | Order created            | pending    | null              |
// | Razorpay verified        | paid       | current timestamp |
// | Admin starts fulfillment | processing | existing value    |
// | Shipped                  | shipped    | existing value    |
// | Delivered                | delivered  | existing value    |
// | Refunded                 | refunded   | existing value    |