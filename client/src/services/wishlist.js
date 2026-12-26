
import axios from "axios";

const accountApi=axios.create({

  baseURL:"/api/store/account/wishlist",

  withCredentials:true,

  timeout:15000

});

export async function getAccountWishlist(signal){

  const {data}=await accountApi.get("/",{signal});

  return data;

}

export async function setAccountWishlistItem(
  id,
  saved
){

  const path="/"+encodeURIComponent(id);

  const {data}=saved

    ?await accountApi.put(path,{})

    :await accountApi.delete(path);

  return data;

}

export async function mergeGuestWishlist(productIds){

  const {data}=await accountApi.post(

    "/merge",

    {productIds}

  );

  return data;

}

export async function getGuestProducts(productIds,signal){

  const {data}=await axios.post(

    "/api/store/wishlist-products",

    {productIds},

    {
      signal,
      timeout:15000
    }

  );

  return data;

}
