import { z } from "zod";

const id = z.string().regex(/^[a-f0-9]{24}$/i);

const slug = z.string()
  .trim()
  .min(1)
  .max(150)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const image = z.union([
  z.literal(""),
  z.string().max(2048).url().refine(
    value => /^https?:\/\//i.test(value),
    "Only HTTP or HTTPS image URLs are allowed"
  )
]);

const price = z.number().finite().min(0).max(100000000);

const stock = z.number().int().min(0).max(10000000);

const variant = z.object({
  _id:id.optional(),
  name: z.string().trim().min(1).max(100),
  sku: z.string().trim().max(100).optional(),
  regularPrice: price,
  salePrice: price.nullable().default(null),
  stock: stock.default(0)
}).refine(
  value => value.salePrice === null ||
    value.salePrice <= value.regularPrice,
  { message: "Variant sale price exceeds regular price" }
);

export const categorySchema = z.object({
  name: z.string().trim().min(1).max(150),
  slug,
  description: z.string().max(5000).default(""),
  image: image.default(""),
  parent: id.nullable().default(null),
  sortOrder: z.number().int().min(0).default(0),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true)
});

export const brandSchema = z.object({
  name: z.string().trim().min(1).max(150),
  slug,
  logo: image.default(""),
  description: z.string().max(5000).default(""),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true)
});

export const productSchema = z.object({
  name: z.string().trim().min(1).max(250),
  slug,
  sku: z.string().trim().min(1).max(100),
  category: id,
  brand: id.nullable().default(null),
  shortDescription: z.string().max(1000).default(""),
  description: z.string().max(30000).default(""),
  regularPrice: price,
  salePrice: price.nullable().default(null),
  stock: stock.default(0),
  mainImage: image.default(""),
  images: z.array(image).max(20).default([]),
  variants: z.array(variant).max(50).default([]),
  tags: z.array(z.string().max(100)).max(30).default([]),
  badge: z.enum([
    "",
    "Best Selling",
    "New Arrival",
    "Free Delivery",
    "PRE ORDER",
    "Offered Items"
  ]).default(""),
  isFeatured: z.boolean().default(false),
  isBestSelling: z.boolean().default(false),
  isActive: z.boolean().default(true),
  seoTitle: z.string().max(160).default(""),
  seoDescription: z.string().max(500).default("")
}).refine(
  value => value.salePrice === null ||
    value.salePrice <= value.regularPrice,
  { message: "Sale price cannot exceed regular price" }
);
