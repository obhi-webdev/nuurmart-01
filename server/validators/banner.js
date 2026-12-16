import { z } from "zod";

export const positions = [
  "hero",
  "hero-side",
  "promotional"
];

const imageUrl = z.string().trim().max(2000)
  .refine(value => {

    try {

      const url = new URL(value);

      return ["https:","http:"].includes(url.protocol)
        && !url.username
        && !url.password;

    } catch {
      return false;
    }

  },"Invalid image URL");

const internalLink = z.string().trim().max(500)
  .refine(value => {

    if (!value) return true;

    return value.startsWith("/") &&
      !value.startsWith("//") &&
      !value.includes("\\") &&
      !/[\u0000-\u001f\u007f]/.test(value);

  },"Only internal website links are allowed");

export const bannerSchema = z.object({

  title:z.string().trim().min(1).max(150),

  desktopImage:imageUrl,

  mobileImage:z.union([
    imageUrl,
    z.literal("")
  ]).default(""),

  position:z.enum(positions),

  link:internalLink.default(""),

  sortOrder:z.number().int().min(0).max(100000),

  isActive:z.boolean()

}).strict();

export const reorderSchema = z.object({

  position:z.enum(positions),

  ids:z.array(
    z.string().regex(/^[a-fA-F0-9]{24}$/)
  ).min(1).max(500)

}).strict();
