
import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Settings from "../models/Settings.js";
import Review from "../models/Review.js";

export const SITE_ORIGIN="https://nuurmart.com";

const reserved=new Set([
  "all","offer-zone","wishlist"
]);

export function validSlug(value){
  return typeof value==="string" &&
    value.length<=150 &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

export function cleanText(value,max=160){
  if(typeof value!=="string")return "";

  return Array.from(
    value.replace(/<[^>]*>/g," ")
      .replace(/[\u0000-\u001f\u007f]/g," ")
      .replace(/\s+/g," ")
      .trim()
  ).slice(0,max).join("");
}

export function escapeHtml(value){
  return String(value??"")
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;")
    .replace(/'/g,"&#39;");
}

export function safeImage(value){
  if(typeof value!=="string")return null;

  try{
    const url=new URL(value);

    return ["http:","https:"].includes(url.protocol) &&
      !url.username && !url.password
        ?url.href:null;

  }catch{
    return null;
  }
}

export function classifySeoPath(value){

  if(
    typeof value!=="string" ||
    value.length>500 ||
    !value.startsWith("/") ||
    /[?#\\]/.test(value)
  ){
    return {kind:"unknown",path:"/"};
  }

  const path=value.replace(/\/+$/,"")||"/";

  if(path==="/")return {kind:"home",path};

  if(
    /^\/(?:account|admin|checkout|track-order|wishlist|cart)(?:\/|$)/i.test(path) ||
    path==="/collections/wishlist"
  ){
    return {kind:"private",path};
  }

  if(path==="/privacy-policy"){
    return {kind:"privacy",path};
  }

  const match=path.match(
    /^\/(products|collections)\/([^/]+)$/
  );

  if(match){
    try{
      const slug=decodeURIComponent(match[2]);

      if(validSlug(slug)){
        return {
          kind:match[1]==="products"?"product":"collection",
          slug,
          path:`/${match[1]}/${slug}`
        };
      }
    }catch{}
  }

  return {kind:"unknown",path};
}

const absolute=path=>SITE_ORIGIN+path;

function breadcrumb(items){
  return {
    "@type":"BreadcrumbList",
    itemListElement:items.map((item,index)=>({
      "@type":"ListItem",
      position:index+1,
      name:item.name,
      item:absolute(item.path)
    }))
  };
}

function priceOf(item){
  const value=item.salePrice??item.regularPrice;

  return typeof value==="number" &&
    Number.isFinite(value) &&
    value>=0
      ?value:null;
}

export function productStructuredData(product,canonical,rating){

  const result={
    "@type":"Product",
    name:cleanText(product.name,250),
    url:canonical
  };

  const description=cleanText(
    product.shortDescription||product.description,
    1000
  );

  if(description)result.description=description;

  const images=[...new Set(
    [
      product.mainImage,
      ...(Array.isArray(product.images)?product.images:[])
    ].map(safeImage).filter(Boolean)
  )];

  if(images.length)result.image=images;

  if(product.sku){
    result.sku=cleanText(product.sku,100);
  }

  if(product.brand?.name){
    result.brand={
      "@type":"Brand",
      name:cleanText(product.brand.name,150)
    };
  }

  const variants=Array.isArray(product.variants)
    ?product.variants:[];

  if(variants.length){

    const prices=variants.map(priceOf)
      .filter(value=>value!==null);

    if(prices.length){
      result.offers={
        "@type":"AggregateOffer",
        priceCurrency:"BDT",
        lowPrice:Math.min(...prices),
        highPrice:Math.max(...prices),
        offerCount:prices.length,
        url:canonical
      };
    }

  }else{

    const price=priceOf(product);

    if(price!==null){
      result.offers={
        "@type":"Offer",
        priceCurrency:"BDT",
        price,
        availability:Number(product.stock)>0
          ?"https://schema.org/InStock"
          :"https://schema.org/OutOfStock",
        url:canonical
      };
    }

  }

  if(
    Number.isSafeInteger(rating?.count) &&
    rating.count>0 &&
    Number.isFinite(rating.average) &&
    rating.average>=1 &&
    rating.average<=5
  ){
    result.aggregateRating={
      "@type":"AggregateRating",
      ratingValue:Number(rating.average.toFixed(2)),
      reviewCount:rating.count,
      bestRating:5,
      worstRating:1
    };
  }

  return result;
}

export function createPageSeo(route,{
  settings={},
  product=null,
  category=null,
  rating=null
}={}){

  const name=cleanText(settings.websiteName,100)||"Nuurmart";

  const data={
    path:route.path,
    status:200,
    title:cleanText(settings.seoTitle)||`${name} | Online Store`,
    description:cleanText(settings.seoDescription,320)||
      "Shop natural food and everyday essentials at Nuurmart.",
    canonical:absolute(route.path),
    robots:"index, follow",
    image:safeImage(settings.logo),
    siteName:name,
    type:"website",
    schema:null
  };

  const graph=[];

  function unavailable(status=404){
    return {
      ...data,
      status,
      title:status===404?`Page not found | ${name}`:name,
      description:"",
      canonical:null,
      robots:"noindex, nofollow",
      image:null,
      schema:null
    };
  }

  if(route.kind==="private")return unavailable(200);
  if(route.kind==="unknown")return unavailable();

  if(route.kind==="home"){

    const organization={
      "@type":"Organization",
      "@id":absolute("/#organization"),
      name,
      url:absolute("/")
    };

    if(data.image)organization.logo=data.image;

    graph.push(organization,{
      "@type":"WebSite",
      "@id":absolute("/#website"),
      name,
      url:absolute("/"),
      publisher:{
        "@id":absolute("/#organization")
      }
    });

  }

  if(route.kind==="privacy"){
    data.title=`Privacy Policy | ${name}`;
    data.description=`Read the ${name} privacy policy.`;
  }

  if(route.kind==="product"){

    if(!product || product.isActive!==true){
      return unavailable();
    }

    data.title=cleanText(
      product.seoTitle||`${product.name} | ${name}`
    );

    data.description=cleanText(
      product.seoDescription||
      product.shortDescription||
      product.description||
      `Explore ${product.name} at ${name}.`,
      320
    );

    data.image=[
      product.mainImage,
      ...(Array.isArray(product.images)?product.images:[])
    ].map(safeImage).find(Boolean)||data.image;

    data.type="product";

    graph.push(
      productStructuredData(product,data.canonical,rating)
    );

    const items=[{name:"Home",path:"/"}];

    if(
      product.category?.isActive===true &&
      validSlug(product.category.slug) &&
      !reserved.has(product.category.slug)
    ){
      items.push({
        name:cleanText(product.category.name,150),
        path:"/collections/"+product.category.slug
      });
    }else{
      items.push({
        name:"All Products",
        path:"/collections/all"
      });
    }

    items.push({
      name:cleanText(product.name,250),
      path:route.path
    });

    graph.push(breadcrumb(items));

  }

  if(route.kind==="collection"){

    let title;

    if(route.slug==="all"){
      title="All Products";

    }else if(route.slug==="offer-zone"){
      title="Offer Zone";

    }else{

      if(!category || category.isActive!==true){
        return unavailable();
      }

      title=cleanText(category.name,150);

      data.image=safeImage(category.image)||data.image;
    }

    data.title=`${title} | ${name}`;

    data.description=cleanText(
      category?.description,320
    )||`Browse ${title} at ${name}.`;

    graph.push(breadcrumb([
      {name:"Home",path:"/"},
      {name:title,path:route.path}
    ]));

  }

  if(graph.length){
    data.schema={
      "@context":"https://schema.org",
      "@graph":graph
    };
  }

  return data;
}

export async function getPageSeo(path){

  const route=classifySeoPath(path);

  if(["private","unknown"].includes(route.kind)){
    return createPageSeo(route);
  }

  const settings=await Settings.findOne({
    key:"website"
  }).select(
    "websiteName seoTitle seoDescription logo"
  ).lean().maxTimeMS(6000);

  const input={settings:settings||{}};

  if(route.kind==="product"){

    input.product=await Product.findOne({
      slug:route.slug,
      isActive:true
    })
      .populate("category","name slug isActive")
      .populate("brand","name slug")
      .lean()
      .maxTimeMS(6000);

    if(input.product){

      const [rating]=await Review.aggregate([
        {$match:{
          productId:input.product._id,
          status:"approved"
        }},
        {$group:{
          _id:null,
          count:{$sum:1},
          average:{$avg:"$rating"}
        }}
      ]).option({maxTimeMS:6000});

      input.rating=rating||null;

    }
  }

  if(
    route.kind==="collection" &&
    !reserved.has(route.slug)
  ){
    input.category=await Category.findOne({
      slug:route.slug,
      isActive:true
    }).lean().maxTimeMS(6000);
  }

  return createPageSeo(route,input);
}

export function safeJsonLd(value){

  return JSON.stringify(value)
    .replace(/</g,"\\u003c")
    .replace(/>/g,"\\u003e")
    .replace(/&/g,"\\u0026")
    .replace(/\u2028/g,"\\u2028")
    .replace(/\u2029/g,"\\u2029");
}

export function seoTags(data){

  const tags=[
    ["name","description",data.description||""],
    ["name","robots",data.robots],
    ["name","nuurmart-seo-path",data.path]
  ];

  if(data.canonical){

    tags.push(
      ["property","og:title",data.title],
      ["property","og:description",data.description],
      ["property","og:url",data.canonical],
      ["property","og:type",data.type],
      ["property","og:site_name",data.siteName],
      ["name","twitter:card",data.image?"summary_large_image":"summary"],
      ["name","twitter:title",data.title],
      ["name","twitter:description",data.description]
    );

    if(data.image){

      tags.push(
        ["property","og:image",data.image],
        ["name","twitter:image",data.image]
      );

    }

  }

  return tags;
}

export function renderSeoHtml(html,data){

  const tags=[
    `<title>${escapeHtml(data.title)}</title>`,

    ...seoTags(data).map(([key,name,value])=>
      `<meta ${key}="${escapeHtml(name)}" content="${escapeHtml(value)}"/>`
    )
  ];

  if(data.canonical){

    tags.push(
      `<link rel="canonical" href="${escapeHtml(data.canonical)}"/>`
    );

  }

  if(data.schema){

    tags.push(
      `<script type="application/ld+json" id="nuurmart-schema">${safeJsonLd(data.schema)}</script>`
    );

  }

  const template=html
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi,"")
    .replace(/<meta\b[^>]*name=["']description["'][^>]*>/gi,"");

  if(!/<\/head>/i.test(template)){
    throw new Error("Invalid HTML template");
  }

  return template.replace(
    /<\/head>/i,
    ()=>tags.join("\n")+"\n</head>"
  );
}

export function buildSitemap({
  products=[],
  categories=[]
}={}){

  const urls=new Map();

  function add(path,date){

    let lastmod="";

    if(date){

      const value=new Date(date);

      if(Number.isFinite(value.getTime())){
        lastmod=value.toISOString();
      }

    }

    urls.set(absolute(path),lastmod);
  }

  [
    "/",
    "/collections/all",
    "/collections/offer-zone",
    "/privacy-policy"
  ].forEach(path=>add(path));

  for(const category of categories){

    if(
      category.isActive===true &&
      validSlug(category.slug) &&
      !reserved.has(category.slug)
    ){
      add(
        "/collections/"+category.slug,
        category.updatedAt
      );
    }

  }

  for(const product of products){

    if(
      product.isActive===true &&
      validSlug(product.slug)
    ){
      add(
        "/products/"+product.slug,
        product.updatedAt
      );
    }

  }

  if(urls.size>50000){
    throw new Error("Sitemap pagination required");
  }

  const xml=[
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...Array.from(urls,([loc,date])=>
      `<url><loc>${escapeHtml(loc)}</loc>${date?`<lastmod>${escapeHtml(date)}</lastmod>`:""}</url>`
    ),
    "</urlset>"
  ].join("\n");

  if(Buffer.byteLength(xml)>50*1024*1024){
    throw new Error("Sitemap size exceeded");
  }

  return xml;
}

export async function getSitemap(){

  const [products,categories]=await Promise.all([

    Product.find({isActive:true})
      .select("slug updatedAt isActive")
      .limit(50001)
      .lean()
      .maxTimeMS(10000),

    Category.find({isActive:true})
      .select("slug updatedAt isActive")
      .limit(50001)
      .lean()
      .maxTimeMS(10000)

  ]);

  return buildSitemap({products,categories});
}

export function robotsText(){

  return [

    "User-agent: *",
    "Disallow: /api/",
    "",
    `Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
    ""

  ].join("\n");
}
