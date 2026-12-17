import { Suspense } from "react";

import { getProductBySlug } from "../../../actions";
import { ProductNotFound, ProductSkeleton } from "./product-states";
import ProductView from "./product-view";

type Props = {
  params: Promise<{ slug: string; productSlug: string }>;
};

async function Content({ params }: Props) {
  const { slug, productSlug } = await params;

  // Loaded on the server; the skeleton below shows meanwhile.
  const result = await getProductBySlug(slug, productSlug);

  if (!result.ok) return <ProductNotFound collectionSlug={slug} />;

  return <ProductView detail={result.data} />;
}

export default function ProductPage(props: Props) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
