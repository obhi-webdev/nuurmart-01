import {z} from "zod";

export const emailSchema=z.string()
  .trim()
  .max(254)
  .email()
  .transform(value=>value.toLowerCase());

const nameSchema=z.string()
  .trim()
  .min(2)
  .max(100);

const passwordBytes=z.string()
  .min(1)
  .max(72)
  .refine(
    value=>Buffer.byteLength(value,"utf8")<=72,
    "Password exceeds 72 bytes"
  );

export const passwordSchema=passwordBytes.refine(
  value=>Array.from(value).length>=12,
  "Password must contain at least 12 characters"
);

export const phoneSchema=z.string()
  .trim()
  .regex(/^(?:\+?88)?01[3-9]\d{8}$/)
  .transform(value=>
    value.replace(/^\+?88/,"")
  );

export const registerSchema=z.object({

  name:nameSchema,
  email:emailSchema,
  password:passwordSchema

}).strict();

export const loginSchema=z.object({

  email:emailSchema,
  password:passwordBytes

}).strict();

export const savedAddressSchema=z.object({

  recipientName:nameSchema,
  phone:phoneSchema,

  address:z.string()
    .trim()
    .min(8)
    .max(500),

  deliveryArea:z.enum([
    "inside-dhaka",
    "outside-dhaka"
  ])

}).strict();

export const profileSchema=z.object({

  name:nameSchema,

  savedAddress:savedAddressSchema.nullable()

}).strict();

export const changePasswordSchema=z.object({

  currentPassword:passwordBytes,
  newPassword:passwordSchema

}).strict().refine(

  value=>value.currentPassword!==value.newPassword,

  {
    message:"Choose a different password",
    path:["newPassword"]
  }

);
