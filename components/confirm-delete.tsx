"use client";

import { ReactNode, useState } from "react";

import { Loader2, Trash2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

type Props = {
  /** The button that opens the confirmation. */
  children: ReactNode;
  /** e.g. "Delete category?" */
  title: string;
  description?: string;
  /** Runs the delete; resolve to true to close the dialog. */
  onConfirm: () => Promise<boolean>;
};

/**
 * Asks before deleting, and keeps the dialog open (with a spinner) until
 * the delete finishes, so a failure can be read and retried.
 */
export function ConfirmDelete({ children, title, description, onConfirm }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);

    const done = await onConfirm();

    setBusy(false);

    if (done) setOpen(false);
  };

  return (
    <AlertDialog open={open} onOpenChange={(value) => !busy && setOpen(value)}>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>

      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive dark:bg-destructive/20">
            <Trash2 />
          </AlertDialogMedia>

          <AlertDialogTitle>{title}</AlertDialogTitle>

          <AlertDialogDescription>
            {description ?? "This can't be undone."}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel variant="outline" disabled={busy}>
            Cancel
          </AlertDialogCancel>

          {/* A plain button, not AlertDialogAction, so the dialog stays
              open until the delete has finished. */}
          <Button variant="destructive" disabled={busy} onClick={confirm}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? "Deleting..." : "Delete"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
