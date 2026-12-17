import { ZodError } from "zod";

/**
 * The one shape every server action returns, so every page handles
 * success and failure the same way.
 *
 * - `message` is a short, user-readable success note ("Collection saved").
 *   Reads leave it out, so no toast is shown for them.
 * - `error` is always safe to show to the user; technical details are
 *   logged on the server only.
 */
export type ActionResult<T = void> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/**
 * An error whose message is written for the user. Throw it from an action
 * for expected problems ("Please choose an image", "Order not found");
 * anything else is reported as a generic failure.
 */
export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserError";
  }
}

/** Shorthand for throwing a user-facing error. */
export function userError(message: string): never {
  throw new UserError(message);
}

type DbError = { code?: string; message?: string; details?: string | null };

const isDbError = (error: unknown): error is DbError =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  typeof (error as DbError).code === "string";

/** "Key (slug)=(marvel) already exists." -> "slug" */
const keyName = (details?: string | null) =>
  details?.match(/Key \(([^)]+)\)/)?.[1]?.replace(/_/g, " ");

/** Turns a Postgres / PostgREST error into a sentence a user can act on. */
function dbMessage(error: DbError): string | null {
  switch (error.code) {
    case "23505": {
      const key = keyName(error.details);
      return key
        ? `That ${key} is already in use. Please choose another.`
        : "This already exists. Please use a different value.";
    }
    case "23503":
      return error.message?.includes("delete")
        ? "This is still in use elsewhere, so it can't be deleted. Remove what uses it first."
        : "A linked item no longer exists. Refresh the page and try again.";
    case "23502": {
      const column = error.message?.match(/column "([^"]+)"/)?.[1];
      return column
        ? `Please fill in ${column.replace(/_/g, " ")}.`
        : "Some required details are missing.";
    }
    case "23514":
    case "22P02":
    case "22003":
      return "Some details are not in the right format. Please check and try again.";
    case "PGRST116":
      return "We couldn't find that item. It may have been deleted.";
    case "42501":
      return "You don't have permission to do this.";
    default:
      return null;
  }
}

const GENERIC_ERROR = "Something went wrong. Please try again.";

/** The user-readable message for any error thrown inside an action. */
export function toUserMessage(error: unknown): string {
  if (error instanceof UserError) return error.message;

  if (error instanceof ZodError) {
    return error.issues[0]?.message ?? "Please check the form and try again.";
  }

  if (isDbError(error)) return dbMessage(error) ?? GENERIC_ERROR;

  return GENERIC_ERROR;
}

function fieldErrorsOf(error: unknown) {
  if (!(error instanceof ZodError)) return undefined;

  const fields: Record<string, string> = {};

  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".");
    if (key && !fields[key]) fields[key] = issue.message;
  }

  return fields;
}

/**
 * Runs an action body and wraps the outcome in an ActionResult. Expected
 * errors keep their message; unexpected ones are logged with the action's
 * name and reported generically.
 *
 * @example
 * export async function deleteSlide(id: string) {
 *   return action("deleteSlide", async () => {
 *     await requireAdmin();
 *     ...
 *   }, "Slide deleted");
 * }
 */
export async function action<T>(
  name: string,
  body: () => Promise<T>,
  successMessage?: string | ((data: T) => string)
): Promise<ActionResult<T>> {
  try {
    const data = await body();
    const message =
      typeof successMessage === "function" ? successMessage(data) : successMessage;

    return { ok: true, data, ...(message && { message }) };
  } catch (error) {
    if (!(error instanceof UserError) && !(error instanceof ZodError)) {
      console.error(`[action:${name}]`, error);
    }

    return {
      ok: false,
      error: toUserMessage(error),
      ...(fieldErrorsOf(error) && { fieldErrors: fieldErrorsOf(error) }),
    };
  }
}

/**
 * Unwraps a Supabase response: returns its data, or throws its error so
 * `action` can translate it.
 *
 * @example const rows = must(await supabaseAdmin.from("x").select());
 */
export function must<T>(response: { data: T; error: unknown }): T {
  if (response.error) throw response.error;
  return response.data;
}
