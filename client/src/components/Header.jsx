import {
  Search, ShoppingCart, ShoppingBag,
  MapPin, UserRound, Heart, Menu
} from "lucide-react";

export default function Header({
  categories = [],
  settings,
  count,
  wishlistCount,
  query,
  setQuery,
  onSearch,
  onCart,
  onWishlist,
  onCategory,
  onNotice,
  customer,
  onAccount
}) {
  const reservedSlugs = new Set([
    "all",
    "offers",
    "offer-zone",
    "wishlist"
  ]);

  const navigation = [
    ["Offer Zone", "offers"],

    ...categories
      .filter(category =>
        category &&
        category.isActive !== false &&
        typeof category.name === "string" &&
        typeof category.slug === "string" &&
        category.name.trim() &&
        category.slug.trim() &&
        !reservedSlugs.has(category.slug)
      )
      .map(category => [
        category.name,
        category.slug
      ])
  ];

  return (
    <div className="nm-sticky-header">
      <header className="main-header">
        <div className="site-container header-inner">

          <a className="brand-logo" href="/">
            {settings?.logo ? (
              <img
                src={settings.logo}
                alt={settings.websiteName}
              />
            ) : (
              <>
                <ShoppingBag size={38} strokeWidth={2}/>
                <span>{settings?.websiteName || "Nuurmart"}</span>
              </>
            )}
          </a>

          <form
            className="search-box"
            onSubmit={e => {
              e.preventDefault();
              onSearch();
            }}
          >
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search in..."
              aria-label="Search products"
            />
            <button aria-label="Search">
              <Search size={22}/>
            </button>
          </form>

          <div className="header-actions">

            <button onClick={() => window.location.assign("/track-order")}>
              <MapPin/>
              <span>Track Order</span>
            </button>

            <button onClick={onAccount}>
              <UserRound/>
              <span>{customer ? "My Account" : "Sign In"}</span>
            </button>

            <button onClick={onWishlist}>
              <div className="icon-counter">
                <Heart/>
                {wishlistCount > 0 && <b>{wishlistCount}</b>}
              </div>
              <span>Wishlist</span>
            </button>

            <button onClick={onCart}>
              <div className="icon-counter">
                <ShoppingCart/>
                <b>{count}</b>
              </div>
              <span>Cart</span>
            </button>

            <button
              className="more-action"
              onClick={() =>
                document.getElementById("footer")
                  ?.scrollIntoView({behavior:"smooth"})
              }
            >
              <Menu/>
              <span>More</span>
            </button>

          </div>
        </div>
      </header>

      <nav className="navigation">
        <div className="site-container nav-inner">
          {navigation.map(([name,slug]) => (
            <button
              key={slug}
              className={
                window.location.pathname ===
                "/collections/" +
                (slug === "offers" ? "offer-zone" : slug)
                  ? "active-category"
                  : ""
              }
              onClick={() => onCategory(slug)}
            >
              {name}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
