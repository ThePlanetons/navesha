import { z } from "zod";

/** Checkout form rules, shared by the form and the checkout action. */
export const customerSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required"),
  last_name: z.string().trim().optional().or(z.literal("")),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .optional()
    .or(z.literal(""))
    .transform((val) => (val === "" ? undefined : val)),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s-]{9,}$/, "Please enter a valid phone number"),
  address_line_1: z.string().trim().min(1, "Address is required"),
  address_line_2: z.string().trim().optional(),
  city: z.string().trim().min(1, "City is required"),
  state: z.string().trim().min(1, "State is required"),
  postal_code: z.string().trim().regex(/^\d{6}$/, "Please enter a 6-digit PIN code"),
});

export type CustomerInput = z.input<typeof customerSchema>;
