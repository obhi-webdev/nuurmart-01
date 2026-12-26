
import {

  Heart,

  RefreshCw,

  ShoppingBag,

  Trash2,

  LogIn

} from "lucide-react";

import {toast} from "react-hot-toast";

import ProductCard from "../components/ProductCard";

import "../styles/wishlist.css";

export default function WishlistPage({

  wish,

  onAdd,

  onBuy,

  onWishlist,

  onAccount

}){

  function showError(error){

    toast.error(

      error.response?.data?.message ||

      error.message ||

      "Unable to update wishlist."

    );

  }

  async function remove(id){

    try{

      await wish.remove(id);

      toast.success("Removed from wishlist");

    }catch(error){

      showError(error);

    }

  }

  async function importItems(){

    try{

      const count=await wish.importGuest();

      toast.success(

        count

          ?`${count} saved items imported`

          :"No available guest products to import"

      );

    }catch(error){

      showError(error);

    }

  }

  return (

    <main className="site-container nw-page">

      <div className="nw-breadcrumb">

        <a href="/">Home</a>

        <span>/</span>

        <span>Wishlist</span>

      </div>

      <div className="nw-heading">

        <div>

          <h1><Heart size={28}/> Your Wishlist</h1>

          <p>{wish.ids.length} saved products</p>

        </div>

        <button

          type="button"

          className="outline-button"

          disabled={wish.busy}

          onClick={wish.refresh}

        >

          <RefreshCw size={16}/> Refresh

        </button>

      </div>

      {!wish.signedIn && !wish.loading && !wish.error && (

        <div className="nw-account-notice">

          <div>

            <strong>Keep your wishlist on every device</strong>

            <p>Sign in to save products to your account.</p>

          </div>

          <button

            type="button"

            className="primary-button"

            onClick={onAccount}

          >

            <LogIn size={16}/> Sign In

          </button>

        </div>

      )}

      {wish.signedIn && wish.guestCount>0 && (

        <div className="nw-account-notice">

          <div>

            <strong>

              {wish.guestCount} saved items on this device

            </strong>

            <p>Import your browser wishlist to this account.</p>

          </div>

          <button

            type="button"

            className="primary-button"

            disabled={wish.blocked}

            onClick={importItems}

          >

            Import Saved Items

          </button>

        </div>

      )}

      {wish.loading && (

        <div className="nw-empty">

          Loading your wishlist...

        </div>

      )}

      {wish.error && (

        <div className="nw-error" role="alert">

          {wish.error}

        </div>

      )}

      {!wish.loading && !wish.error && !wish.ids.length && (

        <div className="nw-empty">

          <Heart size={58} strokeWidth={1.4}/>

          <h2>Your wishlist is empty</h2>

          <p>

            Save your favorite products and find them here.

          </p>

          <a href="/" className="primary-button">

            <ShoppingBag size={17}/> Continue Shopping

          </a>

        </div>

      )}

      {!wish.loading && !wish.error && (

        <>

          <div className="nw-grid">

            {wish.products.map(product=>(

              <ProductCard

                key={product._id}

                product={product}

                wished={true}

                wishlistBusy={wish.blocked}

                onAdd={onAdd}

                onBuy={onBuy}

                onWishlist={onWishlist}

              />

            ))}

          </div>

          {wish.unavailableIds.length>0 && (

            <section className="nw-unavailable">

              <h3>Unavailable Products</h3>

              {wish.unavailableIds.map((id,index)=>(

                <div className="nw-unavailable-row" key={id}>

                  <span>

                    Saved product {index+1} is unavailable.

                  </span>

                  <button

                    type="button"

                    className="outline-button"

                    disabled={wish.blocked}

                    onClick={()=>remove(id)}

                  >

                    <Trash2 size={15}/> Remove

                  </button>

                </div>

              ))}

            </section>

          )}

        </>

      )}

    </main>

  );

}
