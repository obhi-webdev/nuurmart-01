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

export default function App() {

  const [store,setStore] = useState(null);
  const [error,setError] = useState(false);
  const [cart,setCart] = useState([]);
  const [wishlist,setWishlist] = useState([]);
  const [drawer,setDrawer] = useState(false);
  const [query,setQuery] = useState("");
  const [activeQuery,setActiveQuery] = useState("");
  const [category,setCategory] = useState("");
  const [visible,setVisible] = useState(10);

  const categoryRef = useRef(null);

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

    setCollectionSlug(target);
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

  const sections = store?.sections?.length
    ? store.sections
    : demo ? demoSections : defaultSections;

  const bestSelling = demo
    ? products.slice(0,4)
    : store?.bestSelling || [];

  const settings = store?.settings || {};

  const isPrivacyPage =
    window.location.pathname.replace(/\/+$/, "") ===
    "/privacy-policy";

  // NUURMART_DYNAMIC_METADATA

  useEffect(() => {

    if (!store) return;

    const config = store.settings || {};

    document.title =
      config.seoTitle ||
      config.websiteName ||
      "Nuurmart";

    let meta = document.querySelector(
      'meta[name="description"]'
    );

    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }

    meta.content =
      config.seoDescription ||
      "Discover our collection.";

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

  function onAdd(product) {

    if (product.demo && !import.meta.env.DEV) {
      return;
    }

    if (product.variants?.length) {
      return toast("Product variation selection is coming soon.");
    }

    const existing = cart.find(p => p._id === product._id);

    if ((existing?.quantity || 0) >= product.stock) {
      return toast.error("Stock limit reached");
    }

    setCart(old => {

      const item = old.find(p => p._id === product._id);

      return item
        ? old.map(p => p._id === product._id
          ? {...p,quantity:p.quantity+1}
          : p)
        : [...old,{...product,quantity:1}];

    });

    trackProduct("AddToCart", product);

    toast.success("Added to cart");
  }

  function onBuy(product) {
    onAdd(product);
    setDrawer(true);
  }

  function onWishlist(product) {
    if (!wishlist.includes(product._id)) {
      trackProduct("AddToWishlist", product);
    }
    setWishlist(old => old.includes(product._id)
      ? old.filter(id => id !== product._id)
      : [...old,product._id]
    );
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
    onWishlist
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

      <MetaTracking
        settings={settings}
        route={collectionSlug}
        privacyPage={isPrivacyPage}
      />

      {isPrivacyPage ? (
        <PrivacyPolicy settings={settings}/>
      ) : collectionSlug && store ? (
        <CollectionPage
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

              if (section.type === "banner" && section.bannerImage) {
                return (
                  <img
                    key={section._id}
                    className="promotional-banner"
                    src={section.bannerImage}
                    alt={section.title}
                  />
                );
              }

              if (section.type && section.type !== "products") {
                return null;
              }

              const items = section.products?.length
                ? section.products
                : products.filter(p =>
                    p.category?.slug === section.slug ||
                    p.category?._id === section.category
                  );

              return (
                <ProductSection
                  key={section._id || section.slug}
                  title={section.title}
                  products={items}
                  combo={section.slug === "combo"}
                  showEmpty={Boolean(store.sections?.length)}
                  onView={() => onCategory(section.slug)}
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
          onNotice={onNotice}
          onRemove={id =>
            setCart(old => old.filter(p => p._id !== id))
          }
          onChange={(id,amount) =>
            setCart(old => old
              .map(p => p._id === id
                ? {...p,quantity:Math.min(p.stock,p.quantity+amount)}
                : p
              )
              .filter(p => p.quantity > 0)
            )
          }
        />
      )}

    </div>
  );
}
