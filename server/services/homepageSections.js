import Product from "../models/Product.js";
import Category from "../models/Category.js";
import HomeSection from "../models/HomeSection.js";
import {z} from "zod";

const objectId = z.string()
  .regex(/^[a-f0-9]{24}$/i)
  .transform(v=>v.toLowerCase());

export function safeCollectionLink(value) {

  return typeof value==="string" &&
    /^\/collections\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
      ? value
      : "";

}

export function safeBannerImage(value) {

  try {
    const url = new URL(value);

    return url.protocol==="https:" &&
      !url.username &&
      !url.password
      ? value
      : "";

  } catch {
    return "";
  }

}

export const sectionSchema = z.object({

  title:z.string().trim().min(2).max(100),

  type:z.enum(["products","banner"]),

  source:z.enum([
    "manual",
    "category",
    "featured",
    "best-selling",
    "latest"
  ]),

  layout:z.enum(["slider","grid","horizontal","banner"]),

  products:z.array(objectId).max(100),

  category:objectId.nullable(),

  bannerImage:z.string().max(2048),

  viewAllLink:z.string().max(200)
    .refine(v=>!v || Boolean(safeCollectionLink(v))),

  productLimit:z.number().int().min(1).max(100),

  sortOrder:z.number().int().min(0).max(10000),

  isActive:z.boolean()

}).strict().superRefine((value,ctx)=>{

  function issue(path,message) {

    ctx.addIssue({
      code:"custom",
      path:[path],
      message
    });

  }

  if(value.type==="banner") {

    if(!safeBannerImage(value.bannerImage)) {
      issue("bannerImage","Valid HTTPS banner required");
    }

    if(value.layout!=="banner") {
      issue("layout","Invalid banner layout");
    }

  } else {

    if(value.layout==="banner") {
      issue("layout","Invalid product layout");
    }

    if(
      value.source==="manual" &&
      !value.products.length
    ) {
      issue("products","Select at least one product");
    }

    if(
      value.source==="category" &&
      !value.category
    ) {
      issue("category","Select a category");
    }

  }

  if(new Set(value.products).size!==value.products.length) {
    issue("products","Duplicate products not allowed");
  }

});

export function cleanSection(input) {

  const banner = input.type==="banner";

  return {
    ...input,

    source:banner?"manual":input.source,

    products:!banner && input.source==="manual"
      ? input.products
      : [],

    category:!banner && input.source==="category"
      ? input.category
      : null,

    bannerImage:banner?input.bannerImage:"",

    layout:banner?"banner":input.layout
  };

}

export function inferSectionSource(section) {

  if(section.source) return section.source;

  if(section.products?.length) return "manual";

  return "category";

}

export async function resolveHomepageSections() {

  const documents = await HomeSection.find({})
    .sort({sortOrder:1,_id:1})
    .lean();

  const configured = documents.length>0;

  const sections = await Promise.all(

    documents.filter(section=>
      section.isActive===true &&
      ["products","banner"].includes(section.type)
    ).map(async section=>{

      const viewAllLink =
        safeCollectionLink(section.viewAllLink);

      if(section.type==="banner") {

        const image = safeBannerImage(section.bannerImage);

        if(!image) return null;

        return {
          _id:section._id,
          title:section.title,
          slug:section.slug,
          type:"banner",
          bannerImage:image,
          viewAllLink
        };

      }

      const source = inferSectionSource(section);

      const limit = Math.max(1,Math.min(
        100,
        Number.isInteger(section.productLimit)
          ? section.productLimit
          : 10
      ));

      const filter = {
        isActive:true
      };

      let products = [];
      let categorySlug = "";

      if(source==="manual") {

        const ids = section.products || [];

        const records = await Product.find({
          ...filter,
          _id:{$in:ids}
        }).lean();

        const byId = new Map(
          records.map(item=>[String(item._id),item])
        );

        products = ids
          .map(id=>byId.get(String(id)))
          .filter(Boolean)
          .slice(0,limit);

      } else if(source==="category") {

        const category = await Category.findOne({
          isActive:true,
          ...(section.category
            ? {_id:section.category}
            : {slug:section.slug})
        }).lean();

        if(category) {

          categorySlug = category.slug;

          products = await Product.find({
            ...filter,
            category:category._id
          }).sort({createdAt:-1,_id:-1})
            .limit(limit)
            .lean();

        }

      } else {

        if(source==="featured") {
          filter.isFeatured=true;
        }

        if(source==="best-selling") {
          filter.isBestSelling=true;
        }

        products = await Product.find(filter)
          .sort({createdAt:-1,_id:-1})
          .limit(limit)
          .lean();

      }

      return {
        _id:section._id,
        title:section.title,
        slug:section.slug,
        type:"products",
        source,
        layout:["grid","horizontal","slider"]
          .includes(section.layout)
            ? section.layout
            : "slider",
        products,
        categorySlug,
        productLimit:limit,

        viewAllLink:viewAllLink || (
          categorySlug
            ? safeCollectionLink(
                "/collections/"+categorySlug
              )
            : ""
        )
      };

    })

  );

  return {
    configured,
    sections:sections.filter(Boolean)
  };

}
