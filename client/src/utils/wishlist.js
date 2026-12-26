
export const WISHLIST_KEY="nuurmart_guest_wishlist_v1";

export const WISHLIST_LIMIT=100;

export function normalizeWishlistIds(value){

  if(!Array.isArray(value)) return [];

  return [...new Set(

    value.filter(id=>

      typeof id==="string" &&

      /^[a-fA-F0-9]{24}$/.test(id)

    ).map(id=>id.toLowerCase())

  )].slice(0,WISHLIST_LIMIT);

}

export function loadGuestWishlist(){

  try{

    return normalizeWishlistIds(

      JSON.parse(
        window.localStorage.getItem(WISHLIST_KEY)||"[]"
      )

    );

  }catch{

    return [];

  }

}

export function saveGuestWishlist(ids){

  try{

    window.localStorage.setItem(

      WISHLIST_KEY,

      JSON.stringify(
        normalizeWishlistIds(ids)
      )

    );

  }catch{

    // Wishlist remains available in memory.

  }

}

export function toggleWishlistId(ids,id){

  if(!/^[a-fA-F0-9]{24}$/.test(id)){

    throw new Error("Invalid product");

  }

  id=id.toLowerCase();

  if(ids.includes(id)){

    return ids.filter(value=>value!==id);

  }

  if(ids.length>=WISHLIST_LIMIT){

    throw new Error(
      "Wishlist is full. Remove a saved item first."
    );

  }

  return [...ids,id];

}
