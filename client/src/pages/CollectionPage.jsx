import useCatalog from "../hooks/useCatalog";
import { useMemo, useState } from "react";
import {
  ChevronRight, Minus, Plus,
  SlidersHorizontal, X
} from "lucide-react";

import ProductCard, {
  money
} from "../components/ProductCard";

import "../styles/collection.css";

const names = {
  "offer-zone": "Offer Zone",
  combo: "Combos",
  honey: "Honey",
  "oil-ghee": "Oil & Ghee",
  gurr: "Gurr",
  dates: "Premium Dates",
  spices: "Spices",
  nuts: "Nuts & Seeds",
  beverage: "Beverage",
  rice: "Rice",
  cooking: "Flours & Lentils",
  organic: "Organic Certified",
  pickle: "Pickle",
  wishlist: "Your Wishlist",
  all: "All Products"
};

const flags = [
  "Best Selling",
  "Free Delivery",
  "New Arrival",
  "PRE ORDER"
];

const priceOf = p =>
  Number(p.salePrice ?? p.regularPrice ?? 0);

function FilterBox({ title, children }) {
  const [expanded, setExpanded] = useState(true);

  return (
    <section className="collection-filter-box">

      <button
        className="filter-heading"
        onClick={() => setExpanded(v => !v)}
        aria-expanded={expanded}
      >
        <span>{title}</span>

        {expanded
          ? <Minus size={16}/>
          : <Plus size={16}/>
        }
      </button>

      {expanded && (
        <div className="filter-content">
          {children}
        </div>
      )}

    </section>
  );
}

export default function CollectionPage({
  slug,
  products,
  categories = [],
  brands = [],
  wishlist = [],
  search = "",

  demo = false,
  ...actions
}) {

  const localTitle =
    names[slug] ||
    categories.find(c => c.slug === slug)?.name ||
    slug.replaceAll("-", " ");

  const collection = useMemo(() => {

    return products.filter(product => {

      const matchesSearch = product.name
        .toLowerCase()
        .includes(search.toLowerCase());

      if (!matchesSearch) return false;

      if (slug === "all") return true;

      if (slug === "wishlist") {
        return wishlist.includes(product._id);
      }

      if (slug === "offer-zone") {
        return product.salePrice != null &&
          priceOf(product) < product.regularPrice;
      }

      return product.category?.slug === slug;

    });

  }, [products, slug, wishlist, search]);

  const localCeiling = Math.max(
    100,
    Math.ceil(
      Math.max(0, ...collection.map(priceOf)) / 100
    ) * 100
  );

  const [minimum, setMinimum] = useState(0);
  const [maximum, setMaximum] = useState(null);
  const [selectedBrands, setSelectedBrands] = useState([]);
  const [selectedFlags, setSelectedFlags] = useState([]);
  const [sort, setSort] = useState("default");
  const [visible, setVisible] = useState(20);
  const [mobileFilter, setMobileFilter] = useState(false);

  const remote=useCatalog({

    slug,

    search,

    minimum,

    maximum,

    brands:selectedBrands,

    flags:selectedFlags,

    sort

  },demo);

  const ceiling=demo?localCeiling:remote.ceiling;

  const maxPrice=maximum??ceiling;

  const title=demo
    ?localTitle
    :remote.title||localTitle;

  const brandNames = [...new Set([
    ...brands.map(b => b.name),
    ...collection.map(p => p.brand?.name).filter(Boolean)
  ])];

  function toggle(value, setter) {
    setter(old => old.includes(value)
      ? old.filter(v => v !== value)
      : [...old, value]
    );

    setVisible(20);
  }

  function matchesFlag(product, flag) {

    if (flag === "Best Selling") {
      return product.isBestSelling ||
        product.badge?.toLowerCase() === "best selling";
    }

    return product.badge?.toLowerCase() ===
      flag.toLowerCase();
  }

  const localFiltered = collection.filter(product => {

    const price = priceOf(product);

    const priceMatch =
      price >= minimum && price <= maxPrice;

    const brandMatch =
      !selectedBrands.length ||
      selectedBrands.includes(product.brand?.name);

    const flagMatch =
      !selectedFlags.length ||
      selectedFlags.some(flag =>
        matchesFlag(product, flag)
      );

    return priceMatch && brandMatch && flagMatch;

  });

  if (sort === "price-asc") {
    localFiltered.sort((a,b) => priceOf(a)-priceOf(b));
  }

  if (sort === "price-desc") {
    localFiltered.sort((a,b) => priceOf(b)-priceOf(a));
  }

  if (sort === "name-asc") {
    localFiltered.sort((a,b) => a.name.localeCompare(b.name));
  }

  if (sort === "name-desc") {
    localFiltered.sort((a,b) => b.name.localeCompare(a.name));
  }

  if (sort === "newest") {
    localFiltered.sort((a,b) =>
      new Date(b.createdAt || 0) -
      new Date(a.createdAt || 0)
    );
  }

  const filtered=demo?localFiltered:remote.items;

  const resultCount=demo?localFiltered.length:remote.total;

  const loading=!demo&&remote.loading;

  const requestError=demo?"":remote.error;

  const hasMore=demo

    ?visible<localFiltered.length

    :remote.hasMore;

  function loadMore(){

    if(demo){

      setVisible(value=>value+20);

    }else{

      remote.loadMore();

    }

  }

  function clearFilters() {
    setMinimum(0);
    setMaximum(null);
    setSelectedBrands([]);
    setSelectedFlags([]);
    setSort("default");
    setVisible(20);
  }

  return (
    <div className="collection-page">

      <div className="site-container">

        <div className="collection-title-row">

          <h1>{search ? `Search: ${search}` : title}</h1>

          <div className="collection-breadcrumb">
            <a href="/">Home</a>
            <ChevronRight size={13}/>
            <span>{title}</span>
          </div>

        </div>

        <div className="collection-layout">

          {mobileFilter && (
            <div
              className="filter-overlay"
              onClick={() => setMobileFilter(false)}
            />
          )}

          <aside className={
            `collection-sidebar ${mobileFilter ? "filter-open" : ""}`
          }>

            <div className="mobile-filter-heading">
              <strong>Filters</strong>
              <button onClick={() => setMobileFilter(false)}>
                <X size={22}/>
              </button>
            </div>

            <FilterBox title="PRICE RANGE">

              <div className="price-range-labels">
                <span>{money(minimum)}</span>
                <span>{money(maxPrice)}</span>
              </div>

              <div className="dual-range">

                <div className="range-background"/>

                <div
                  className="range-selected"
                  style={{
                    left: `${minimum / ceiling * 100}%`,
                    right: `${100 - maxPrice / ceiling * 100}%`
                  }}
                />

                <input
                  aria-label="Minimum price"
                  type="range"
                  min={0}
                  max={ceiling}
                  step={10}
                  value={minimum}
                  onChange={e => setMinimum(
                    Math.min(Number(e.target.value), maxPrice)
                  )}
                />

                <input
                  aria-label="Maximum price"
                  type="range"
                  min={0}
                  max={ceiling}
                  step={10}
                  value={maxPrice}
                  onChange={e => setMaximum(
                    Math.max(Number(e.target.value), minimum)
                  )}
                />

              </div>

            </FilterBox>

            <FilterBox title="BRANDS">

              {brandNames.map(name => (
                <label className="filter-option" key={name}>
                  <input
                    type="checkbox"
                    checked={selectedBrands.includes(name)}
                    onChange={() =>
                      toggle(name,setSelectedBrands)
                    }
                  />
                  <span>{name}</span>
                </label>
              ))}

              {!brandNames.length && (
                <small>No brands available</small>
              )}

            </FilterBox>

            <FilterBox title="PRODUCT FLAG">

              {flags.map(flag => (
                <label className="filter-option" key={flag}>
                  <input
                    type="checkbox"
                    checked={selectedFlags.includes(flag)}
                    onChange={() =>
                      toggle(flag,setSelectedFlags)
                    }
                  />
                  <span>{flag}</span>
                </label>
              ))}

            </FilterBox>

            <button
              className="clear-filter-button"
              onClick={clearFilters}
            >
              Clear All Filters
            </button>

            <button
              className="mobile-apply-button"
              onClick={() => setMobileFilter(false)}
            >
              Show {resultCount} Products
            </button>

          </aside>

          <div className="collection-content">

            <div className="collection-sort-bar">

              <button
                className="mobile-filter-button"
                onClick={() => setMobileFilter(true)}
              >
                <SlidersHorizontal size={16}/>
                Filter
              </button>

              <div className="sort-control">

                <label htmlFor="collection-sort">
                  Sort By :
                </label>

                <select
                  id="collection-sort"
                  value={sort}
                  onChange={e => {
                    setSort(e.target.value);
                    setVisible(20);
                  }}
                >
                  <option value="default">Default Sorting</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="newest">Newest Products</option>
                  <option value="name-asc">Name: A–Z</option>
                  <option value="name-desc">Name: Z–A</option>
                </select>

              </div>

              <span className="collection-result-count">
                {resultCount} Products
              </span>

            </div>

            <div className="collection-product-grid">

              {(demo?filtered.slice(0,visible):filtered).map(product => (
                <ProductCard
                  key={product._id}
                  product={product}
                  wished={wishlist.includes(product._id)}
                  {...actions}
                />
              ))}

            </div>

            {loading && (

              <div className="status-message" role="status">

                Loading products...

              </div>

            )}

            {requestError && (

              <div className="collection-empty" role="alert">

                <p>{requestError}</p>

                <button className="outline-button" onClick={remote.retry}>

                  Retry

                </button>

              </div>

            )}

            {!loading && !requestError && !filtered.length && (
              <div className="collection-empty">

                <h3>No products found</h3>

                <p>Try changing your filters.</p>

                <button
                  className="outline-button"
                  onClick={clearFilters}
                >
                  Clear Filters
                </button>

              </div>
            )}

            {hasMore && !requestError && (
              <button
                className="load-more"
                disabled={loading}
                onClick={loadMore}
              >
                {loading?"LOADING...":"LOAD MORE"}
              </button>
            )}

          </div>

        </div>

      </div>

    </div>
  );
}
