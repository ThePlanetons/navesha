"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { Package2, Plus, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { runAction } from "@/lib/actions/run-action";

import CollectionProductForm, {
  CollectionOption,
} from "../featured-collections/[slug]/_components/collection-product-form";
import { AdminProduct, AdminProductCard } from "./_components/admin-product-card";
import { getAllProducts } from "./actions";

const ALL = "all";

/** Every product across all collections, tagged with its collection. */
export default function ProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [collections, setCollections] = useState<CollectionOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [collectionFilter, setCollectionFilter] = useState(ALL);
  const [statusFilter, setStatusFilter] = useState(ALL);

  const [addOpen, setAddOpen] = useState(false);

  // Later refreshes keep the cards on screen instead of the skeleton.
  const fetchProducts = useCallback(async () => {
    const result = await runAction(() => getAllProducts());

    if (result.ok) {
      setProducts(result.data.products);
      setCollections(result.data.collections);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const countByCollection = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const product of products) {
      counts[product.collection_id] = (counts[product.collection_id] ?? 0) + 1;
    }
    return counts;
  }, [products]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      if (collectionFilter !== ALL && product.collection_id !== collectionFilter) return false;
      if (statusFilter === "active" && !product.is_active) return false;
      if (statusFilter === "inactive" && product.is_active) return false;

      if (!query) return true;

      return [product.name, product.slug, product.sku, product.collections?.title]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(query));
    });
  }, [products, search, collectionFilter, statusFilter]);

  const filtered = search.trim() !== "" || collectionFilter !== ALL || statusFilter !== ALL;

  const clearFilters = () => {
    setSearch("");
    setCollectionFilter(ALL);
    setStatusFilter(ALL);
  };

  const addButton = (
    <Button
      className="rounded-xl"
      disabled={!loading && collections.length === 0}
      title={collections.length === 0 ? "Create a collection first" : undefined}
      onClick={() => setAddOpen(true)}
    >
      <Plus className="h-4 w-4" />
      Add Product
    </Button>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold">
            Products
            {!loading && (
              <Badge variant="secondary" className="rounded-full text-sm">
                {products.length}
              </Badge>
            )}
          </h1>

          <p className="mt-1 text-muted-foreground">
            All products, tagged with the collection they belong to
          </p>
        </div>

        {addButton}
      </div>

      {/* Add product: pick its collection (tag) in the form */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg [&>button]:right-4 [&>button]:top-3">
          <DialogHeader className="shrink-0 px-4 py-3 text-left">
            <DialogTitle className="text-xl">Add Product</DialogTitle>
          </DialogHeader>

          <Separator />

          <div className="flex-1 overflow-y-auto p-4">
            <CollectionProductForm
              // Start in the collection being viewed, if any.
              collectionId={collectionFilter !== ALL ? collectionFilter : undefined}
              collections={collections}
              onSuccess={() => {
                setAddOpen(false);
                fetchProducts();
              }}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Toolbar */}
      {!loading && products.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, SKU or collection"
              className="pl-9"
            />
          </div>

          <Select value={collectionFilter} onValueChange={setCollectionFilter}>
            <SelectTrigger className="w-56">
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value={ALL}>All collections</SelectItem>
              {collections.map((collection) => (
                <SelectItem key={collection.id} value={collection.id}>
                  {collection.title}{" "}
                  <span className="text-muted-foreground">
                    ({countByCollection[collection.id] ?? 0})
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>

          {filtered && (
            <Button variant="ghost" className="rounded-xl" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Card key={index} className="gap-0 rounded-3xl border-dashed py-0">
              <CardContent className="space-y-4 p-4">
                <Skeleton className="h-48 w-full rounded-2xl" />
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* No products at all */}
      {!loading && products.length === 0 && (
        <Card className="gap-0 rounded-3xl border-dashed py-0">
          <CardContent className="flex flex-col items-center justify-center space-y-6 p-10 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-muted">
              <Package2 className="h-10 w-10 text-muted-foreground" />
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-semibold">No Products</h2>
              <p className="text-sm text-muted-foreground">
                {collections.length === 0
                  ? "Create a featured collection first, then add products to it."
                  : "Add your first product and tag it with a collection."}
              </p>
            </div>

            {collections.length > 0 && addButton}
          </CardContent>
        </Card>
      )}

      {/* No matches */}
      {!loading && products.length > 0 && visible.length === 0 && (
        <Card className="gap-0 rounded-3xl border-dashed py-0">
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <Search className="h-8 w-8 text-muted-foreground" />
            <p className="text-muted-foreground">No products match these filters.</p>
            <Button variant="outline" className="rounded-xl" onClick={clearFilters}>
              Clear filters
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Products */}
      {!loading && visible.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((product) => (
            <AdminProductCard
              key={product.id}
              product={product}
              showCollection
              collections={collections}
              onChange={fetchProducts}
              onDeleted={(id) => setProducts((prev) => prev.filter((p) => p.id !== id))}
            />
          ))}
        </div>
      )}
    </div>
  );
}
