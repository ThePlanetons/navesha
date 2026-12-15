"use client";

import { useCallback, useEffect, useState } from "react";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { FolderKanban, ImageIcon, Pencil, Plus } from "lucide-react";

import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

import CollectionForm from "./collection-form";
import ImagesManager from "./images-manager";
import { CollectionGroup, CollectionListItem, getCollectionGroups } from "./actions";

/** The collection's thumbnail, or else its first image by sort order. */
function coverImage(collection: CollectionListItem) {
  const images = collection.collection_images ?? [];

  return (
    images.find((image) => image.image_role === "thumbnail") ??
    [...images].sort((a, b) => a.sort_order - b.sort_order)[0]
  )?.image_url;
}

function CreateCollectionDialog({
  onSuccess,
  trigger,
}: {
  onSuccess: () => void;
  trigger: React.ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden p-0 sm:max-w-lg gap-0 [&>button]:top-3 [&>button]:right-4">
        <DialogHeader className="shrink-0 px-4 py-3 text-left">
          <DialogTitle className="text-xl">
            Create Collection
          </DialogTitle>
        </DialogHeader>

        <Separator />

        <div className="flex-1 overflow-y-auto p-4">
          <CollectionForm onSuccess={onSuccess} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CollectionCard({
  collection,
  onChange,
}: {
  collection: CollectionListItem;
  onChange: () => void;
}) {
  const router = useRouter();

  const cover = coverImage(collection);

  return (
    <Card
      className="rounded-3xl py-0 gap-0 border-dashed cursor-pointer group overflow-hidden border transition-all hover:-translate-y-1 hover:shadow-lg"
      onClick={() => router.push(`/admin/featured-collections/${collection.slug}`)}
    >
      {/* Banner */}
      <div className="relative h-40 overflow-hidden bg-gradient-to-br from-muted to-muted/40">
        {cover ? (
          <Image
            src={cover}
            alt={collection.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <FolderKanban className="h-14 w-14 text-muted-foreground/40" />
          </div>
        )}

        <div className="absolute left-4 top-4">
          <Badge
            variant={collection.is_active ? "default" : "secondary"}
            className="rounded-full"
          >
            {collection.is_active ? "Active" : "Inactive"}
          </Badge>
        </div>

        <div className="absolute right-4 top-4">
          <Badge variant="secondary" className="rounded-full border bg-white text-black hover:bg-white">
            #{collection.sort_order}
          </Badge>
        </div>
      </div>

      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-xl font-semibold">
              {collection.title}
            </h3>

            <p className="mt-1 truncate text-sm text-muted-foreground">
              /{collection.slug}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2" onClick={(event) => event.stopPropagation()}>
            {/* Edit Collection */}
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline" className="size-11 rounded-full" title="Edit collection">
                  <Pencil className="!h-5 !w-5" />
                </Button>
              </DialogTrigger>

              <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden p-0 sm:max-w-lg gap-0 [&>button]:top-3 [&>button]:right-4">
                <DialogHeader className="shrink-0 px-4 py-3 text-left">
                  <DialogTitle className="text-xl">
                    Edit Collection
                  </DialogTitle>
                </DialogHeader>

                <Separator />

                <div className="flex-1 overflow-y-auto p-4">
                  <CollectionForm initialData={collection} onSuccess={onChange} />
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

              <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden p-0 sm:max-w-6xl gap-0 [&>button]:top-3 [&>button]:right-4">
                <DialogHeader className="shrink-0 px-4 py-3 text-left">
                  <DialogTitle className="text-xl">
                    Manage Featured Collections Images
                  </DialogTitle>
                </DialogHeader>

                <Separator />

                <div className="flex-1 overflow-y-auto p-4">
                  <ImagesManager
                    entityId={collection.id}
                    entityKey="collection_id"
                    title={collection.title}
                    fetchUrl={`/api/admin/featured-collections/collection-images?collection_id=${collection.id}`}
                    createUrl="/api/admin/featured-collections/collection-images"
                    uploadUrl="/api/admin/featured-collections/collection-images/upload"
                    deleteBaseUrl="/api/admin/featured-collections/collection-images"
                    updateBaseUrl="/api/admin/featured-collections/collection-images"
                  />
                </div>
              </DialogContent>
            </Dialog>

            {/* Manage Products */}
            <Button asChild variant="outline" className="size-11 rounded-full" title="Manage products">
              <Link href={`/admin/featured-collections/${collection.slug}`}>
                <FolderKanban className="!h-5 !w-5" />
              </Link>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Page() {
  const [groups, setGroups] = useState<CollectionGroup[]>([]);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);

  // Later refreshes keep the cards on screen instead of the skeleton.
  const fetchCollections = useCallback(async () => {
    const result = await getCollectionGroups();

    if (result.ok) {
      setGroups(result.groups);
      setTotal(result.total);
    } else {
      toast.error(result.error);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    fetchCollections();
  }, [fetchCollections]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            Featured Collections
          </h1>

          <p className="text-muted-foreground mt-1">
            Manage your storefront featured collections
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button asChild variant="outline" className="rounded-xl">
            <Link href="/admin/featured-collections/categories">
              Manage Categories
            </Link>
          </Button>

          <CreateCollectionDialog
            onSuccess={fetchCollections}
            trigger={
              <Button className="rounded-xl">
                <Plus className="h-4 w-4" />
                Add Collection
              </Button>
            }
          />
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="space-y-4">
          <Skeleton className="h-7 w-48" />

          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Card className="rounded-3xl py-0 gap-0 border-dashed" key={index}>
                <CardContent className="space-y-3 p-4">
                  <Skeleton className="h-40 w-full rounded-2xl" />
                  <Skeleton className="h-6 w-40" />
                  <Skeleton className="h-4 w-24" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {!loading && total === 0 && (
        <Card className="flex flex-col items-center justify-center text-center rounded-3xl py-0 gap-0 border-dashed">
          <CardContent className="flex max-w-md flex-col items-center justify-center space-y-6 p-10">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-muted">
              <FolderKanban className="text-muted-foreground h-10 w-10" />
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-semibold">
                No collections found
              </h2>

              <p className="text-muted-foreground text-sm">
                Create your first popular collection to organize products and showcase categories.
              </p>
            </div>

            <CreateCollectionDialog
              onSuccess={fetchCollections}
              trigger={
                <Button size="lg" className="rounded-xl">
                  <Plus className="h-4 w-4" />
                  Create First Collection
                </Button>
              }
            />
          </CardContent>
        </Card>
      )}

      {/* Collections, grouped by category */}
      {!loading && total > 0 && groups.map((group) => (
        <section key={group.category?.id ?? "uncategorized"} className="space-y-4">
          <div className="flex items-center gap-3 border-b pb-3">
            <h2 className="text-xl font-semibold">
              {group.category?.name ?? "Uncategorized"}
            </h2>

            <Badge variant="secondary" className="rounded-full">
              {group.collections.length}{" "}
              {group.collections.length === 1 ? "collection" : "collections"}
            </Badge>

            {group.category && !group.category.is_active && (
              <Badge variant="outline" className="rounded-full text-muted-foreground">
                Category inactive
              </Badge>
            )}
          </div>

          {group.collections.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {group.collections.map((collection) => (
                <CollectionCard
                  key={collection.id}
                  collection={collection}
                  onChange={fetchCollections}
                />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              No collections in this category yet.
            </p>
          )}
        </section>
      ))}
    </div>
  );
}
