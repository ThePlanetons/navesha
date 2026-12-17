"use client";

import Image from "next/image";
import Link from "next/link";

import { FolderKanban, ImageIcon, Package2, Pencil, Trash2 } from "lucide-react";

import { ConfirmDelete } from "@/components/confirm-delete";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { runAction } from "@/lib/actions/run-action";

import { deleteProduct } from "../../featured-collections/[slug]/actions";
import CollectionProductForm, {
  CollectionOption,
  CollectionProduct,
} from "../../featured-collections/[slug]/_components/collection-product-form";
import ImagesManager from "../../featured-collections/images-manager";

export type AdminProduct = CollectionProduct & {
  /** The collection the product is tagged with. */
  collections?: { id: string; title: string; slug: string } | null;
};

type Props = {
  product: AdminProduct;
  /** Show the collection tag (the all-products page does). */
  showCollection?: boolean;
  /** Lets the edit form move the product to another collection. */
  collections?: CollectionOption[];
  /** Called after an edit or an image change, to reload. */
  onChange: () => void;
  onDeleted: (id: string) => void;
};

/** The product's thumbnail, or else its first image by sort order. */
function coverImage(product: CollectionProduct) {
  const images = product.collection_product_images ?? [];

  return (
    images.find((image) => image.image_role === "thumbnail") ??
    [...images].sort((a, b) => a.sort_order - b.sort_order)[0]
  )?.image_url;
}

export function AdminProductCard({
  product,
  showCollection = false,
  collections,
  onChange,
  onDeleted,
}: Props) {
  const cover = coverImage(product);

  const handleDelete = async () => {
    const result = await runAction(() => deleteProduct(product.id));

    if (result.ok) onDeleted(product.id);

    return result.ok;
  };

  return (
    <Card className="group gap-0 overflow-hidden rounded-3xl border border-dashed py-0 transition-all hover:-translate-y-1 hover:shadow-lg">
      {/* Banner */}
      <div className="relative flex h-56 items-center justify-center overflow-hidden bg-gradient-to-br from-muted to-muted/40">
        {cover ? (
          <Image
            src={cover}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <Package2 className="h-16 w-16 text-muted-foreground/30" />
        )}

        <div className="absolute left-4 top-4">
          <Badge variant={product.is_active ? "default" : "secondary"} className="rounded-full">
            {product.is_active ? "Active" : "Inactive"}
          </Badge>
        </div>

        {product.sku && (
          <div className="absolute right-4 top-4">
            <Badge
              variant="secondary"
              className="rounded-full border bg-white font-mono text-black hover:bg-white"
            >
              {product.sku}
            </Badge>
          </div>
        )}
      </div>

      <CardContent className="space-y-4 p-4">
        <div className="space-y-2">
          <div>
            <h2 className="line-clamp-1 text-lg font-semibold">{product.name}</h2>

            <p className="mt-1 text-sm text-muted-foreground">/{product.slug}</p>
          </div>

          {product.description && (
            <p className="line-clamp-2 text-sm text-muted-foreground">{product.description}</p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          {/* Collection tag */}
          <div className="min-w-0">
            {showCollection &&
              (product.collections ? (
                <Link
                  href={`/admin/featured-collections/${product.collections.slug}`}
                  title="Open this collection"
                >
                  <Badge variant="outline" className="h-9 max-w-full gap-2 rounded-full px-4 text-[15px] hover:bg-muted [&>svg]:size-[18px]!">
                    <FolderKanban className="shrink-0" />
                    <span className="truncate">{product.collections.title}</span>
                  </Badge>
                </Link>
              ) : (
                <Badge variant="outline" className="h-9 rounded-full px-4 text-[15px] text-muted-foreground">
                  No collection
                </Badge>
              ))}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Edit */}
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline" className="size-11 rounded-full" title="Edit product">
                  <Pencil className="!h-5 !w-5" />
                </Button>
              </DialogTrigger>

              <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg [&>button]:right-4 [&>button]:top-3">
                <DialogHeader className="shrink-0 px-4 py-3 text-left">
                  <DialogTitle className="text-xl">Edit Product</DialogTitle>
                </DialogHeader>

                <Separator />

                <div className="flex-1 overflow-y-auto p-4">
                  <CollectionProductForm
                    collectionId={product.collection_id}
                    collections={collections}
                    initialData={product}
                    onSuccess={onChange}
                  />
                </div>
              </DialogContent>
            </Dialog>

            {/* Images: refresh the cover when the dialog closes */}
            <Dialog onOpenChange={(open) => { if (!open) onChange(); }}>
              <DialogTrigger asChild>
                <Button variant="outline" className="size-11 rounded-full" title="Manage images">
                  <ImageIcon className="!h-5 !w-5" />
                </Button>
              </DialogTrigger>

              <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-6xl [&>button]:right-4 [&>button]:top-3">
                <DialogHeader className="shrink-0 px-4 py-3 text-left">
                  <DialogTitle className="text-xl">Manage Product Images</DialogTitle>
                </DialogHeader>

                <Separator />

                <div className="flex-1 overflow-y-auto p-4">
                  <ImagesManager entity="product" entityId={product.id} title={product.name} />
                </div>
              </DialogContent>
            </Dialog>

            {/* Delete */}
            <ConfirmDelete
              title={`Delete "${product.name}"?`}
              description="Its images are deleted too. This can't be undone."
              onConfirm={handleDelete}
            >
              <Button variant="destructive" className="size-11 rounded-full" title="Delete product">
                <Trash2 className="!h-5 !w-5" />
              </Button>
            </ConfirmDelete>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
