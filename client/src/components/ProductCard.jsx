import { ShoppingCart, Package, Heart } from "lucide-react";

export function money(value) {
  return "৳" + Number(value || 0).toLocaleString("en-BD");
}

export function ProductImage({ product }) {
  const image = product.mainImage || product.images?.[0];

  return image ? (
    <img
      src={image}
      alt={product.name}
      loading="lazy"
      className="product-image"
    />
  ) : (
    <div className="product-placeholder">
      {product.icon || <Package size={64} strokeWidth={1}/>}
    </div>
  );
}

export default function ProductCard({
  product,
  onAdd,
  onBuy,
  onWishlist,
  wished = false,
  wishlistBusy = false,
  horizontal = false
}) {
  const url = product.slug && !product.demo
    ? "/products/" + encodeURIComponent(product.slug)
    : "";

  const price = product.salePrice ?? product.regularPrice;
  const discount = Math.max(
    0,
    Number(product.regularPrice) - Number(price)
  );

  const percent = product.regularPrice > 0
    ? Math.round(discount / product.regularPrice * 100)
    : 0;

  const available = product.stock > 0 ||
    product.variants?.some(v => v.stock > 0);

  return (
    <article className={
      `product-card ${horizontal ? "horizontal-card" : ""}`
    }>
      <div className="product-media">

        {product.badge && (
          <span className="product-badge">
            {product.badge}
          </span>
        )}

        {percent > 0 && !horizontal && (
          <span className="discount-badge">
            Save {percent}%
          </span>
        )}

        {url ? (
          <a href={url} className="nm-product-image-link">
            <ProductImage product={product}/>
          </a>
        ) : (
          <ProductImage product={product}/>
        )}

        <button
          type="button"
          className={`wish-button ${wished ? "wished" : ""}`}
          aria-label={
            wished
              ? "Remove from wishlist"
              : "Add to wishlist"
          }
          aria-pressed={wished}
          disabled={wishlistBusy}
          onClick={() => onWishlist(product)}
        >
          <Heart size={19} fill={wished ? "currentColor" : "none"}/>
        </button>

      </div>

      <div className="product-body">
        <h3>
          {url ? (
            <a href={url} className="nm-product-name-link">
              {product.name}
            </a>
          ) : product.name}
        </h3>

        <div className="price-row">
          <strong>{money(price)}</strong>

          {discount > 0 && (
            <del>{money(product.regularPrice)}</del>
          )}
        </div>

        {horizontal && discount > 0 && (
          <span className="save-label">
            Save {money(discount)}
          </span>
        )}

        <div className="product-actions">

          <button
            className="outline-button"
            disabled={!available}
            onClick={() => onAdd(product)}
          >
            <ShoppingCart size={15}/>
            {available ? "Add To Cart" : "Out of Stock"}
          </button>

          {horizontal && (
            <button
              className="primary-button"
              disabled={!available}
              onClick={() => onBuy(product)}
            >
              <ShoppingCart size={15}/>
              Buy now
            </button>
          )}

        </div>
      </div>
    </article>
  );
}
