import { Suspense } from "react";

import { getCollectionBySlug } from "../../actions";
import CollectionProductsView from "./_components/collection-products-view";
import { CollectionNotFound, CollectionSkeleton } from "./_components/collection-states";

type Props = { params: Promise<{ slug: string }> };

async function Content({ params }: Props) {
  const { slug } = await params;

  // Loaded on the server: the page arrives with its products, and the
  // skeleton below shows while it does.
  const result = await getCollectionBySlug(slug);

  if (!result.ok) return <CollectionNotFound />;

  return <CollectionProductsView collection={result.data} />;
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<CollectionSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
