import { z } from "zod";

const text = (max = 500) =>
  z.string().trim().max(max).default("");

const imageUrl = z.string().trim().max(2000)
  .refine(value => {
    if (!value) return true;

    try {
      const url = new URL(value);

      return ["https:", "http:"].includes(url.protocol)
        && !url.username
        && !url.password;

    } catch {
      return false;
    }
  }, "Invalid image URL")
  .default("");

const color = z.string()
  .regex(/^#[0-9a-fA-F]{6}$/);

export const settingsSchema = z.object({

  websiteName: z.string().trim().min(1).max(100),

  logo: imageUrl,
  footerLogo: imageUrl,
  favicon: imageUrl,

  primaryColor: color,
  navigationColor: color,
  backgroundColor: color,

  phone: text(50),

  email: z.union([
    z.string().trim().email().max(254),
    z.literal("")
  ]).default(""),

  address: text(500),

  facebook: imageUrl,
  instagram: imageUrl,
  whatsapp: text(2000),

  currency: z.literal("BDT").default("BDT"),

  insideDhakaCharge: z.number()
    .finite().min(0).max(100000),

  outsideDhakaCharge: z.number()
    .finite().min(0).max(100000),

  cashOnDelivery: z.boolean(),

  metaPixelId: z.string().trim()
    .regex(/^(?:[0-9]{5,25})?$/)
    .default(""),

  metaPixelEnabled: z.boolean().default(false),

  seoTitle: text(150),
  seoDescription: text(500)

}).strict();
