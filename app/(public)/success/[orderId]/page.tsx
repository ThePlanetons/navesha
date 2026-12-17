import { Suspense } from "react";

import OrderDetails, { OrderSkeleton } from "./order-details";

export default function Page(props: { params: Promise<{ orderId: string }> }) {
  return (
    <Suspense fallback={<OrderSkeleton />}>
      <OrderDetails params={props.params} />
    </Suspense>
  );
}
