import TrackOrder from "./pages/TrackOrder";
import usePageSeo from "./hooks/usePageSeo";
import "./styles/privacy-policy.css";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import "./styles/catalog-empty.css";
import { useEffect, useRef, useState } from "react";
import {
  ShoppingBag, ChevronLeft, ChevronRight,
  ArrowRight, ArrowUp, MessageCircle, Star
} from "lucide-react";

import { Toaster, toast } from "react-hot-toast";

import Header from "./components/Header";
import Hero, { BannerImage } from "./components/Hero";
import Footer from "./components/Footer";
import CartDrawer from "./components/CartDrawer";
import ProductCard, { money } from "./components/ProductCard";
import ProductSection from "./components/ProductSection";

import { getStoreData } from "./services/store";

import {
  demoProducts,
  demoSections,
  demoBrands
} from "./data/demo";

import {
  defaultCategories,
  defaultSections
} from "./data/storefrontDefaults";

import "./styles/store.css";
import "./styles/meta-tracking.css";
import MetaTracking from "./components/MetaTracking";
import { trackProduct, trackMeta } from "./utils/metaPixel";
import CollectionPage from "./pages/CollectionPage";
import ProductDetails from "./pages/ProductDetails";
import CheckoutPage from "./pages/CheckoutPage";
import CustomerAccount from "./pages/CustomerAccount";
import useCustomerAccount from "./hooks/useCustomerAccount";
import useWishlist from "./hooks/useWishlist";
import WishlistPage from "./pages/WishlistPage";

import {
  loadCart,
  saveCart,
  addCartItem,
  changeCartQuantity
} from "./utils/cart";

export default function App() {

  const account=useCustomerAccount();

  const [accountPage,setAccountPage]=useState(
    ()=>window.location.pathname.replace(/\/+$/,"")==="/account"
  );

  const [store,setStore] = useState(null);
  const [error,setError] = useState(false);
  const [cart,setCart] = useState(loadCart);
  const cartRef = useRef(cart);

  function updateCart(next) {
    cartRef.current = next;
    setCart(next);
    saveCart(next);
  }
  const wish=useWishlist(account);
  const wishlist=wish.ids;
  const [drawer,setDrawer] = useState(false);
  const [query,setQuery] = useState("");
  const [activeQuery,setActiveQuery] = useState("");
  const [category,setCategory] = useState("");
  const [visible,setVisible] = useState(10);

  const categoryRef = useRef(null);

  function currentProductSlug() {
    const match = window.location.pathname.match(
      /^\/products\/([^/]+)\/?$/
    );

    if (!match) return "";

    try {
      return decodeURIComponent(match[1]);
    } catch {
      return "";
    }
  }

  const [productSlug,setProductSlug] = useState(currentProductSlug);

  const [checkoutPage,setCheckoutPage] = useState(
    () => window.location.pathname.replace(/\/+$/, "") === "/checkout"
  );

  function openAccount(){

    window.history.pushState({}, "", "/account");

    setProductSlug("");
    setCollectionSlug("");
    setCheckoutPage(false);
    setAccountPage(true);
    setDrawer(false);

    window.scrollTo({top:0,behavior:"instant"});

  }

  function openCheckout() {

    if (!cartRef.current.length) {
      toast.error("Your cart is empty");
      return;
    }

    window.history.pushState({}, "", "/checkout");

    setAccountPage(false);

    setProductSlug("");
    setCollectionSlug("");
    setCheckoutPage(true);
    setDrawer(false);

    window.scrollTo({top:0,behavior:"instant"});
  }

  function onOrdered(rows) {

    let next = cartRef.current;

    for (const item of rows) {

      next = next.map(entry =>
        entry.cartKey === item.cartKey
          ? {...entry,quantity:entry.quantity-item.quantity}
          : entry
      ).filter(entry => entry.quantity > 0);
    }

    updateCart(next);
  }

  function openProduct(product) {
    if (!product.slug) {
      toast.error("Product details unavailable");
      return;
    }

    window.history.pushState(
      {}, "", "/products/" + encodeURIComponent(product.slug)
    );

    setCollectionSlug("");
    setCheckoutPage(false);
    setProductSlug(product.slug);
    setAccountPage(false);
    setDrawer(false);
    window.scrollTo({top:0,behavior:"instant"});
  }

  const [collectionSlug, setCollectionSlug] = useState(
    () => window.location.pathname.startsWith("/collections/")
      ? window.location.pathname.split("/")[2] || "all"
      : ""
  );

  useEffect(() => {
    const syncRoute = () => {
      setCollectionSlug(
        window.location.pathname.startsWith("/collections/")
          ? window.location.pathname.split("/")[2] || "all"
          : ""
      );
      setProductSlug(currentProductSlug());

      setAccountPage(
        window.location.pathname.replace(/\/+$/,"")==="/account"
      );

      setCheckoutPage(
        window.location.pathname.replace(/\/+$/, "") === "/checkout"
      );
      setActiveQuery("");
    };

    window.addEventListener("popstate", syncRoute);
    return () => window.removeEventListener("popstate", syncRoute);
  }, []);

  function openCollection(slug) {
    const target = slug === "offers"
      ? "offer-zone"
      : slug || "all";

    window.history.pushState(
      {},
      "",
      "/collections/" + encodeURIComponent(target)
    );

    setCheckoutPage(false);
    setProductSlug("");
    setCollectionSlug(target);
    setAccountPage(false);
    window.scrollTo({top:0,behavior:"instant"});
  }


  useEffect(() => {
    let active = true;

    getStoreData()
      .then(data => {
        if (active) setStore(data);
      })
      .catch(() => {
        if (active) setError(true);
      });

    return () => { active = false; };
  },[]);

  const demo = import.meta.env.DEV &&
    Boolean(store) &&
    !store.products?.length;

  const products = demo
    ? demoProducts
    : store?.products || [];

  // Actual admin-managed data always takes priority.

  const categories = store?.categories?.length
    ? store.categories
    : defaultCategories;

  const brands = store?.brands?.length
    ? store.brands
    : demo ? demoBrands : [];

  const sections = store?.sectionsConfigured
    ? store.sections || []
    : store?.sections?.length
      ? store.sections
      : demo ? demoSections : defaultSections;

  const bestSelling = demo
    ? products.slice(0,4)
    : store?.bestSelling || [];

  const settings = store?.settings || {};

  const isPrivacyPage =
    window.location.pathname.replace(/\/+$/, "") ===
    "/privacy-policy";

  usePageSeo(
    window.location.pathname,
    Boolean(activeQuery && collectionSlug)
  );

  // NUURMART_DYNAMIC_METADATA

  useEffect(() => {

    if (!store) return;

    const config = store.settings || {};

    if (config.favicon) {

      try {

        const url = new URL(config.favicon);

        if (["https:","http:"].includes(url.protocol)) {

          let favicon = document.querySelector(
            'link[rel="icon"]'
          );

          if (!favicon) {
            favicon = document.createElement("link");
            favicon.rel = "icon";
            document.head.appendChild(favicon);
          }

          favicon.removeAttribute("type");
          favicon.href = url.href;

        }

      } catch {
        // Ignore malformed favicon URLs.
      }

    }

  },[store]);


  const count = cart.reduce(
    (sum,item) => sum + item.quantity,0
  );

  const total = cart.reduce(
    (sum,item) => sum +
      (item.salePrice ?? item.regularPrice) * item.quantity,
    0
  );

  function onNotice(name) {
    toast(`${name} will be connected in a later phase.`);
  }

  function onAdd(product,quantity = 1,variantId = "") {

    if (product.demo && !import.meta.env.DEV) {
      return false;
    }

    if (product.variants?.length && !variantId) {
      openProduct(product);
      return false;
    }

    try {
      const next = addCartItem(
        cartRef.current,
        product,
        quantity,
        variantId
      );

      updateCart(next);

      trackProduct(
        "AddToCart",
        product,
        quantity,
        variantId
      );

      toast.success("Added to cart");

      return true;

    } catch(error) {
      toast.error(error.message);
      return false;
    }
  }

  function onBuy(product,quantity = 1,variantId = "") {
    if (onAdd(product,quantity,variantId)) {
      openCheckout();
    }
  }

  async function onWishlist(product) {

    if(product.demo){

      toast.error("Preview products cannot be saved.");

      return;

    }

    try{

      const added=await wish.toggle(product._id);

      if(added){

        trackProduct("AddToWishlist",product);

        toast.success("Added to wishlist");

      }else{

        toast.success("Removed from wishlist");

      }

    }catch(error){

      toast.error(

        error.response?.data?.message ||

        error.message ||

        "Unable to update wishlist."

      );

    }

  }

  function onCategory(slug) {
    setQuery("");
    setActiveQuery("");
    openCollection(slug);
  }

  const filtered = products.filter(product => {

    const searchMatch = product.name
      .toLowerCase()
      .includes(activeQuery.toLowerCase());

    const categoryMatch =
      !category ||
      category === "all" ||
      (category === "wishlist"
        ? wishlist.includes(product._id)
        : category === "offers"
          ? product.salePrice != null &&
            product.salePrice < product.regularPrice
          : product.category?.slug === category);

    return searchMatch && categoryMatch;
  });

  const cardActions = {
    onAdd,
    onBuy,
    onWishlist,
    wishlistBusy:wish.blocked
  };

  return (
    <div
      className="store-app"
      style={{
        "--primary":settings.primaryColor || "#FF851B",
        "--navigation":settings.navigationColor || "#062321",
        "--page-bg":settings.backgroundColor || "#F9F7F2"
      }}
    >

      <Toaster position="bottom-center"/>

      <Header
        settings={settings}
        customer={account.customer}
        onAccount={openAccount}
        count={count}
        wishlistCount={wishlist.length}
        query={query}
        setQuery={setQuery}
        onSearch={() => {

          const term = query.trim();

          setActiveQuery(term);

          if (term && !demo) {
            // Do not send raw search terms or personal information.
            trackMeta("Search");
          }

          openCollection("all");
        }}
        onCart={() => setDrawer(true)}
        onWishlist={() => onCategory("wishlist")}
        onCategory={onCategory}
        onNotice={onNotice}
      />

      {!accountPage && (

        <MetaTracking
          settings={settings}
          route={collectionSlug + ':' + productSlug + ':' + checkoutPage}
          privacyPage={isPrivacyPage}
        />

      )}

      {accountPage ? (

        <CustomerAccount
          customer={account.customer}
          loading={account.loading}
          error={account.error}
          onRefresh={account.refresh}
          onCustomerChange={account.setCustomer}
        />

      ) : isPrivacyPage ? (
        <PrivacyPolicy settings={settings}/>
      ) : window.location.pathname.replace(/\/+$/, "") === "/track-order" ? (
        <TrackOrder/>
      ) : checkoutPage ? (
        <CheckoutPage
          cart={cart}
          onOrdered={onOrdered}
          customer={account.customer}
          onAccountExpired={account.refresh}
        />
      ) : productSlug ? (
        <ProductDetails
          key={productSlug}
          slug={productSlug}
          onAdd={onAdd}
          onBuy={onBuy}
          wishlist={wishlist}
          onWishlist={onWishlist}
          wishlistBusy={wish.blocked}
        />
      ) : collectionSlug === "wishlist" ? (

        <WishlistPage
          wish={wish}
          onAccount={openAccount}
          {...cardActions}
        />

      ) : collectionSlug && store ? (
        <CollectionPage
          demo={demo}
          key={collectionSlug + activeQuery}
          slug={collectionSlug}
          products={products}
          categories={categories}
          brands={brands}
          wishlist={wishlist}
          search={activeQuery}
          {...cardActions}
        />
      ) : (
      <main className="site-container homepage">

        {error && (
          <div className="status-message">
            Store API unavailable. Please check the backend.
          </div>
        )}

        {!store && !error && (
          <div className="status-message">
            Loading store...
          </div>
        )}

        {store && (
          <>
            <Hero
              banners={store.banners || []}
              onCategory={onCategory}
              demo={demo}
            />

            {demo && (
              <div className="preview-note">
                Development Preview — sample products and prices
              </div>
            )}

            {categories.length > 0 && (
              <section className="featured-categories">

                <h2 className="center-heading">
                  Featured Categories
                </h2>

                {!demo && !store.categories?.length && (
                  <p className="nm-category-availability">
                    Browse categories. Products will appear
                    as they become available.
                  </p>
                )}

                <div className="category-wrapper">

                  <button
                    className="category-arrow left"
                    aria-label="Previous categories"
                    onClick={() => categoryRef.current?.scrollBy({
                      left:-320,behavior:"smooth"
                    })}
                  >
                    <ChevronLeft size={18}/>
                  </button>

                  <div className="category-track" ref={categoryRef}>

                    {categories.map(item => (
                      <button
                        className="category-item"
                        key={item._id || item.slug}
                        onClick={() => onCategory(item.slug)}
                      >
                        <div className="category-image">
                          {item.image ? (
                            <img src={item.image} alt={item.name}/>
                          ) : (
                            <span>{item.icon || "🌿"}</span>
                          )}
                        </div>
                        <span>{item.name}</span>
                      </button>
                    ))}

                  </div>

                  <button
                    className="category-arrow right"
                    aria-label="Next categories"
                    onClick={() => categoryRef.current?.scrollBy({
                      left:320,behavior:"smooth"
                    })}
                  >
                    <ChevronRight size={18}/>
                  </button>

                </div>
              </section>
            )}

            <section className="top-selling">

              <h2 className="center-heading large">
                Top Selling Products
              </h2>

              {bestSelling.length > 0 ? (

                <div className="top-selling-grid">

                  {bestSelling.map(product => (
                    <ProductCard
                      key={product._id}
                      product={product}
                      horizontal
                      wished={wishlist.includes(product._id)}
                      {...cardActions}
                    />
                  ))}

                </div>

              ) : (

                <div className="nm-catalog-empty">
                  <ShoppingBag size={34}/>
                  <strong>Products coming soon</strong>
                  <p>Our best-selling products will appear here.</p>
                </div>

              )}

            </section>

            {brands.length > 0 && (
              <section className="brands-section">

                <div className="section-heading">
                  <h2>Our Brands</h2>
                </div>

                <div className="brands-track">
                  {brands.map(brand => (
                    <div
                      className="brand-card"
                      key={brand._id || brand.name}
                    >
                      {brand.logo ? (
                        <img src={brand.logo} alt={brand.name}/>
                      ) : (
                        <strong>{brand.name}</strong>
                      )}
                    </div>
                  ))}
                </div>

              </section>
            )}

            {sections.map(section => {

              const collectionLink = typeof section.viewAllLink === "string" &&
                /^\/collections\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(section.viewAllLink)
                  ? section.viewAllLink
                  : "";

              if (section.type === "banner" && section.bannerImage) {

                const image = (
                  <img
                    className="promotional-banner"
                    src={section.bannerImage}
                    alt={section.title}
                    loading="lazy"
                  />
                );

                return collectionLink ? (
                  <a
                    key={section._id}
                    href={collectionLink}
                    style={{display:"block"}}
                  >
                    {image}
                  </a>
                ) : (
                  <div key={section._id}>{image}</div>
                );

              }

              if (section.type && section.type !== "products") {
                return null;
              }

              const items = Array.isArray(section.products)
                ? section.products
                : products.filter(p=>
                    p.category?.slug===section.slug ||
                    String(p.category?._id)===String(section.category)
                  );

              const viewSlug = collectionLink
                ? collectionLink.split("/").pop()
                : section.categorySlug || (
                    !section._id ? section.slug : ""
                  );

              return (
                <ProductSection
                  key={section._id || section.slug}
                  title={section.title}
                  products={items}
                  layout={section.layout || "slider"}
                  combo={section.slug==="combo"}
                  wishlist={wishlist}
                  showEmpty={Boolean(store.sectionsConfigured)}
                  onView={viewSlug ? ()=>onCategory(viewSlug) : undefined}
                  {...cardActions}
                />
              );
            })}

            {(store.banners || [])
              .filter(b => b.position === "promotional")
              .map(banner => (
                <div
                  className="nm-promotional-banner"
                  key={banner._id}
                >
                  <BannerImage banner={banner}/>
                </div>
              ))}

            <section id="all-products" className="all-products">

              <div className="section-heading">
                <h2>
                  {category === "wishlist"
                    ? "Your Wishlist"
                    : activeQuery
                      ? `Search: ${activeQuery}`
                      : category
                        ? "Selected Products"
                        : "All Products"}
                </h2>

                {(category || activeQuery) && (
                  <button onClick={() => onCategory("")}>
                    View All <ArrowRight size={16}/>
                  </button>
                )}

              </div>

              {filtered.length === 0 && (
                <div className="status-message">
                  {products.length === 0
                    ? "Our product collection is coming soon."
                    : "No products found."}
                </div>
              )}

              <div className="product-grid">
                {filtered.slice(0,visible).map(product => (
                  <ProductCard
                    key={product._id}
                    product={product}
                    wished={wishlist.includes(product._id)}
                    {...cardActions}
                  />
                ))}
              </div>

              {visible < filtered.length && (
                <button
                  className="load-more"
                  onClick={() => setVisible(v => v+10)}
                >
                  LOAD MORE
                </button>
              )}

              {!demo && visible>=filtered.length &&
                store?.productTotal>products.length && (

                <button
                  className="load-more"
                  onClick={()=>onCategory("all")}
                >

                  VIEW ALL PRODUCTS

                </button>

              )}

            </section>

            {demo && (
              <section className="reviews-section">

                {[1,2,3].map(item => (
                  <article className="review-card" key={item}>
                    <p>
                      Customer feedback will appear here
                      after verified reviews are added.
                    </p>

                    <div className="stars">
                      {[1,2,3,4,5].map(n =>
                        <Star key={n} size={16}/>
                      )}
                    </div>

                    <strong>Review Preview</strong>
                  </article>
                ))}

              </section>
            )}

          </>
        )}

      </main>
      )}

      <Footer
        settings={settings}
        onCategory={onCategory}
        onNotice={onNotice}
      />

      <div className="nm-privacy-footer">
        <a href="/privacy-policy">Privacy Policy</a>
        <a href="/privacy-policy#marketing-preferences">
          Marketing Preferences
        </a>
      </div>

      <button
        className="floating-cart"
        onClick={() => setDrawer(true)}
      >
        <span>
          <ShoppingBag size={23}/>
          {count} Items
        </span>
        <strong>{money(total)}</strong>
      </button>

      <div className="floating-actions">

        <button
          aria-label="Back to top"
          onClick={() => window.scrollTo({top:0,behavior:"smooth"})}
        >
          <ArrowUp size={19}/>
        </button>

        <button
          aria-label="Support"
          onClick={() => onNotice("Customer support")}
        >
          <MessageCircle size={20}/>
        </button>

      </div>

      {drawer && (
        <CartDrawer
          cart={cart}
          onClose={() => setDrawer(false)}
          onCheckout={openCheckout}
          onRemove={id =>
            updateCart(
              cartRef.current.filter(p => p.cartKey !== id)
            )
          }
          onChange={(id,amount) =>
            updateCart(
              changeCartQuantity(cartRef.current,id,amount)
            )
          }
        />
      )}

    </div>
  );
}
