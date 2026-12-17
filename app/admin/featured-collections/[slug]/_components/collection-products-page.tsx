// app/admin/featured-collections/[slug]/collection-products-page.tsx

"use client";

import { useCallback, useEffect, useState } from "react";


import { Package2, Plus, } from "lucide-react";

import { Button, } from "@/components/ui/button";
import { Card, CardContent, } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, } from "@/components/ui/dialog";
import { Skeleton, } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";

import { PopularCollection } from "../../collection-form";
import CollectionProductForm, { CollectionProduct } from "./collection-product-form";
import { runAction } from "@/lib/actions/run-action";

import { AdminProductCard } from "../../../products/_components/admin-product-card";
import { getCollectionWithProducts } from "../actions";

type Props = {
  slug: string;
};

export default function CollectionProductsPage({ slug, }: Props) {
  const [collection, setCollection] = useState<PopularCollection | null>(null);
  const [products, setProducts] = useState<CollectionProduct[]>([]);

  const [loading, setLoading] = useState(true);

  // Loads the collection and its products (with images) in one server
  // action. Later refreshes keep the current cards on screen instead of
  // flashing the skeleton.
  const fetchProducts = useCallback(async () => {
    const result = await runAction(() => getCollectionWithProducts(slug));

    if (result.ok) {
      setCollection(result.data.collection);
      setProducts(result.data.products);
    }

    setLoading(false);
  }, [slug]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  if (!collection) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            Collection Products
          </h1>

          <p className="text-muted-foreground mt-1">
            Manage your collection products
          </p>
        </div>

        {/* Create Product */}
        <Dialog>
          <DialogTrigger asChild>
            <Button className="rounded-xl">
              <Plus className="h-4 w-4" />

              Add Product
            </Button>
          </DialogTrigger>

          <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden p-0 sm:max-w-lg gap-0 [&>button]:top-3 [&>button]:right-4">
            <DialogHeader className="shrink-0 px-4 py-3 text-left">
              <DialogTitle className="text-xl">
                Create Product
              </DialogTitle>
            </DialogHeader>

            <Separator />

            <div className="flex-1 overflow-y-auto p-4">
              <CollectionProductForm
                collectionId={collection.id}
                onSuccess={() => {
                  fetchProducts();
                }}
              />
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Loading */}
      {loading && (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({
            length: 6,
          }).map((_, index) => (
            <Card key={index} className="rounded-3xl py-0 gap-0 border-dashed">
              <CardContent className="space-y-4 p-4">
                <Skeleton className="h-32 w-full rounded-2xl" />

                <Skeleton className="h-6 w-40" />

                <Skeleton className="h-4 w-full" />

                <Skeleton className="h-4 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && products.length === 0 && (
        <Card className="flex flex-col items-center justify-center text-center rounded-3xl py-0 gap-0 border-dashed">
          <CardContent className="flex max-w-md flex-col items-center justify-center space-y-6 p-10">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-muted">
              <Package2 className="text-muted-foreground h-10 w-10" />
            </div>

            <div className="space-y-2">
              <h2 className=" text-2xl font-semibold">
                No Products
              </h2>

              <p className="text-muted-foreground text-sm">
                Create your first collection product
                to start managing your storefront.
              </p>
            </div>

            {/* Create Product */}
            <Dialog>
              <DialogTrigger asChild>
                <Button className="rounded-xl">
                  <Plus className="h-4 w-4" />

                  Add Product
                </Button>
              </DialogTrigger>

              <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden p-0 sm:max-w-lg gap-0 [&>button]:top-3 [&>button]:right-4">
                <DialogHeader className="shrink-0 px-4 py-3 text-left">
                  <DialogTitle className="text-xl">
                    Create Product
                  </DialogTitle>
                </DialogHeader>

                <Separator />

                <div className="flex-1 overflow-y-auto p-4">
                  <CollectionProductForm
                    collectionId={collection.id}
                    onSuccess={() => {
                      fetchProducts();
                    }}
                  />
                </div>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
      )}

      {/* Products */}
      {!loading && products.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => (
            <AdminProductCard
              key={product.id}
              product={product}
              onChange={fetchProducts}
              onDeleted={(id) =>
                setProducts((prev) => prev.filter((p) => p.id !== id))
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}