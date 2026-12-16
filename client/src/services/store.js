import axios from "axios";

const api = axios.create({
  baseURL: "/api/store",
  timeout: 10000
});

export async function getStoreData() {
  const [homepage, settings, products] =
    await Promise.all([
      api.get("/homepage"),
      api.get("/settings"),
      api.get("/products?limit=50")
    ]);

  return {
    ...homepage.data,
    settings: settings.data.settings,
    products: products.data.products
  };
}
