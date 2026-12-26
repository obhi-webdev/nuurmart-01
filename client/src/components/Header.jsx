import {
  Search, ShoppingCart, ShoppingBag,
  MapPin, UserRound, Heart, Menu, ChevronDown
} from "lucide-react";

export default function Header({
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
  const navigation = [
    ["Offer Zone","offers"],
    ["Combos","combo"],
    ["Honey","honey"],
    ["Oil & Ghee","oil-ghee"],
    ["Gurr","gurr"],
    ["Dates","dates"],
    ["Spices","spices"],
    ["Nuts & Seeds","nuts"],
    ["Beverage","beverage"],
    ["Rice","rice"],
    ["Flours & Lentils","cooking"],
    ["Certified","organic"],
    ["Pickle","pickle"]
  ];

  return (
    <>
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
          {navigation.map(([name,slug],i) => (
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
              {[2,5,6,7,8,10].includes(i) &&
                <ChevronDown size={12}/>}
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}
