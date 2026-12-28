import axios from "axios";

const api = axios.create({
  baseURL: "/api/store",
  timeout: 10000
});

export async function getStoreData() {
  const [homepage, settings, products, categories] =
    await Promise.all([
      api.get("/homepage"),
      api.get("/settings"),
      api.get("/products?limit=50"),
      api.get("/categories")
    ]);

  return {
    ...homepage.data,
    settings: settings.data.settings,
    products: products.data.products,

    navigationCategories:
      Array.isArray(categories.data.categories)
        ? categories.data.categories
        : [],

    productTotal:products.data.pagination?.total||

      products.data.products.length
  };
}


export async function getProduct(slug, signal) {
  const {data} = await api.get(
    "/products/" + encodeURIComponent(slug),
    {signal}
  );

  return data.product;
}


export async function getOrderQuote(payload,signal) {
  const {data} = await api.post(
    "/orders/quote",payload,{signal}
  );
  return data.quote;
}

export async function placeOrder(payload) {
  const {data} = await api.post(
    "/orders",payload,{timeout:45000}
  );
  return data.order;
}

export async function checkOrderReceipt(requestId) {
  const {data} = await api.post(
    "/orders/receipt",
    {requestId},
    {timeout:15000}
  );
  return data.order;
}


export async function getCollectionProducts(

  slug,

  filters,

  page,

  signal

){

  const params=new URLSearchParams({

    page:String(page),

    limit:"20",

    sort:filters.sort,

    search:filters.search.trim().slice(0,100),

    min:String(filters.minimum),

    brands:JSON.stringify(filters.brands),

    flags:JSON.stringify(filters.flags)

  });

  if(filters.maximum!==null){

    params.set("max",String(filters.maximum));

  }

  const {data}=await api.get(

    "/collections/"+encodeURIComponent(slug)+"/products",

    {params,signal}

  );

  return data;

}
