import crypto from "node:crypto";
import {z} from "zod";

export const reviewSchema = z.object({

  productId: z.string()
    .regex(/^[a-f0-9]{24}$/i)
    .transform(v => v.toLowerCase()),

  orderNumber: z.string()
    .trim()
    .toUpperCase()
    .regex(/^NM-[A-F0-9]{24}$/),

  phone: z.string()
    .trim()
    .regex(/^(?:\+?88)?01[3-9]\d{8}$/)
    .transform(v => v.replace(/^\+?88/, "")),

  rating: z.number().int().min(1).max(5),

  comment: z.string().trim().min(10).max(1000)

}).strict();

export function reviewId(orderId, productId) {

  return crypto.createHash("sha256")
    .update(JSON.stringify([
      String(orderId),
      String(productId).toLowerCase()
    ]))
    .digest("hex");

}

export const moderationSchema = z.object({

  status: z.enum(["approved", "rejected"]),

  expectedStatus: z.enum([
    "pending", "approved", "rejected"
  ])

}).strict();

export function pageNumber(value) {
  if (value === undefined) return 1;

  if (
    typeof value !== "string" ||
    !/^[1-9]\d{0,3}$/.test(value)
  ) return null;

  const page = Number(value);

  return page <= 1000 ? page : null;
}
