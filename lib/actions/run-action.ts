import { toast } from "sonner";

import type { ActionResult } from "./result";

type Options = {
  /** Shown while the action runs; the toast then turns into the result. */
  loading?: string;
  /** Overrides the action's own success message; false shows none. */
  success?: string | false;
  /** Don't toast a failure (the caller shows it some other way). */
  quietError?: boolean;
};

const OFFLINE =
  "Couldn't reach the server. Check your connection and try again.";

/**
 * Calls a server action and shows its outcome as a toast: the action's
 * success message (if any) or its user-readable error. Also catches the
 * call itself failing (offline, server restarted, upload too large), so
 * callers never need a try/catch.
 *
 * @example
 * const result = await runAction(() => deleteSlide(id));
 * if (result.ok) refresh();
 */
export async function runAction<T>(
  call: () => Promise<ActionResult<T>>,
  { loading, success, quietError = false }: Options = {}
): Promise<ActionResult<T>> {
  const toastId = loading ? toast.loading(loading) : undefined;

  let result: ActionResult<T>;

  try {
    result = await call();
  } catch (error) {
    const tooLarge =
      error instanceof Error && /body exceeded|too large|413/i.test(error.message);

    result = {
      ok: false,
      error: tooLarge
        ? "The files are too large to upload at once. Try fewer or smaller images."
        : OFFLINE,
    };
  }

  if (result.ok) {
    const message = success === false ? undefined : success ?? result.message;

    if (message) toast.success(message, { id: toastId });
    else if (toastId !== undefined) toast.dismiss(toastId);
  } else if (!quietError) {
    toast.error(result.error, { id: toastId });
  } else if (toastId !== undefined) {
    toast.dismiss(toastId);
  }

  return result;
}
