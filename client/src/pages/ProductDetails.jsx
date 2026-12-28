import {getProductContact} from "../utils/productContact";
import ProductGallery from "../components/ProductGallery";
import ProductReviews from "../components/ProductReviews";
import {useEffect, useRef, useState} from "react";
import {trackProduct} from "../utils/metaPixel";
import {
  ShoppingCart,
  ShoppingBag,
  ChevronRight,
  Minus,
  Plus,
  Package,
  Heart,
  Phone,
  MessageCircle
} from "lucide-react";

import {getProduct} from "../services/store";
import {money, ProductImage} from "../components/ProductCard";
import "../styles/product-details.css";
import "../styles/wishlist.css";

export default function ProductDetails({
  settings = {},
  slug,
  onAdd,
  onBuy,
  wishlist = [],
  onWishlist,
  wishlistBusy = false
}) {

  const [product,setProduct] = useState(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const [selectedImage,setSelectedImage] = useState(0);
  const [variantId,setVariantId] = useState("");
  const [quantity,setQuantity] = useState(1);

  const viewedProduct = useRef("");

  useEffect(() => {

    const controller = new AbortController();

    setLoading(true);
    setError("");
    setProduct(null);

    getProduct(slug,controller.signal)
      .then(data => {
        if (controller.signal.aborted) return;
        if (!data?._id) throw new Error("Product unavailable");
        setProduct(data);
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(
            err.response?.status === 404
              ? "Product not found."
              : "Unable to load product. Please try again."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();

  },[slug]);

  useEffect(()=>{

    if(!product || loading || error) return;

    const fire=()=>{

      if(viewedProduct.current===String(product._id)){
        return;
      }

      if(trackProduct("ViewContent",product)){
        viewedProduct.current=String(product._id);
      }

    };

    fire();

    window.addEventListener("nuurmart:meta-ready",fire);

    return ()=>window.removeEventListener(
      "nuurmart:meta-ready",fire
    );

  },[product,loading,error]);

  if (loading) return (
    <main className="site-container nm-detail-status">
      Loading product...
    </main>
  );

  if (error || !product) return (
    <main className="site-container nm-detail-status">
      <Package size={45}/>
      <h2>{error || "Product unavailable"}</h2>
      <a href="/">Continue Shopping</a>
    </main>
  );

  const variants = product.variants || [];

  const variant = variants.find(
    item => String(item._id) === variantId
  );

  const contact = getProductContact(settings, {
    name: product.name,
    variant: variant?.name,
    quantity,
    url: window.location.origin +
      "/products/" +
      encodeURIComponent(product.slug || slug)
  });

  const selected = variant || product;
  const price = selected.salePrice ?? selected.regularPrice;
  const stock = Number(selected.stock || 0);

  const available =
    (!variants.length || Boolean(variant)) &&
    stock > 0;

  const images = Array.from(new Set(
    [product.mainImage,...(product.images || [])]
      .filter(url => typeof url === "string" && url)
  ));

  const discount = selected.regularPrice > 0
    ? Math.max(0,Math.round(
      (selected.regularPrice-price)/selected.regularPrice*100
    ))
    : 0;

  return (
    <main className="site-container nm-product-details">

      <nav className="nm-product-breadcrumb">
        <a href="/">Home</a>
        <ChevronRight size={14}/>
        <a href={"/collections/" + encodeURIComponent(
          product.category?.slug || "all"
        )}>
          {product.category?.name || "Products"}
        </a>
        <ChevronRight size={14}/>
        <span>{product.name}</span>
      </nav>

      <section className="nm-product-layout">

        <ProductGallery
          images={images}
          selectedImage={selectedImage}
          onSelect={setSelectedImage}
          name={product.name}
          discount={discount}
        >
          <ProductImage product={product}/>
        </ProductGallery>

        <div className="nm-product-info">

          {product.brand?.name && (
            <p className="nm-product-brand">{product.brand.name}</p>
          )}

          <h1>{product.name}</h1>

          <div className="nm-product-price">
            <strong>{money(price)}</strong>
            {discount > 0 && <del>{money(selected.regularPrice)}</del>}
          </div>

          {product.shortDescription && (
            <p className="nm-product-summary">
              {product.shortDescription}
            </p>
          )}

          {variants.length > 0 && (
            <div className="nm-product-variants">

              <h3>Select Variation</h3>

              <div className="nm-variant-options">
                {variants.map(item => (
                  <button
                    key={item._id}
                    type="button"
                    disabled={item.stock <= 0}
                    aria-pressed={variantId === String(item._id)}
                    className={variantId === String(item._id) ? "active" : ""}
                    onClick={() => {
                      setVariantId(String(item._id));
                      setQuantity(1);
                    }}
                  >
                    <strong>{item.name}</strong>
                    <span>{money(item.salePrice ?? item.regularPrice)}</span>
                    {item.stock <= 0 && <small>Out of stock</small>}
                  </button>
                ))}
              </div>

            </div>
          )}

          <p className={
            "nm-product-stock " + (available ? "available" : "")
          }>
            {variants.length && !variant
              ? "Please select a variation"
              : available
                ? `${stock} in stock`
                : "Out of stock"}
          </p>

          <div className="nm-product-quantity">

            <span>Quantity</span>

            <div>
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1}
                onClick={() => setQuantity(n => Math.max(1,n-1))}
              >
                <Minus size={16}/>
              </button>

              <strong>{quantity}</strong>

              <button
                type="button"
                aria-label="Increase quantity"
                disabled={!available || quantity >= stock}
                onClick={() => setQuantity(n => Math.min(stock,n+1))}
              >
                <Plus size={16}/>
              </button>
            </div>

          </div>

          <div className="nm-product-purchase">

            <button
              className="outline-button"
              disabled={!available}
              onClick={() => onAdd(product,quantity,variantId)}
            >
              <ShoppingCart size={19}/>
              Add To Cart
            </button>

            <button
              className="primary-button"
              disabled={!available}
              onClick={() => onBuy(product,quantity,variantId)}
            >
              <ShoppingBag size={19}/>
              Buy Now
            </button>

          </div>

          {(contact.whatsapp || contact.phone) && (

            <div className="nm-product-contact-actions">

              {contact.whatsapp && (

                <a
                  className="nm-product-whatsapp"
                  href={contact.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Contact Nuurmart on WhatsApp"
                >
                  <MessageCircle size={19}/>
                  WhatsApp
                </a>

              )}

              {contact.phone && (

                <a
                  className="nm-product-call"
                  href={contact.phone}
                  aria-label="Call Nuurmart"
                >
                  <Phone size={19}/>
                  Call Now
                </a>

              )}

            </div>

          )}

          <button
            type="button"
            className={
              "outline-button nw-detail-button "+
              (wishlist.includes(String(product._id))
                ? "saved"
                : "")
            }
            disabled={wishlistBusy}
            aria-pressed={
              wishlist.includes(String(product._id))
            }
            onClick={()=>onWishlist(product)}
          >
            <Heart
              size={18}
              fill={
                wishlist.includes(String(product._id))
                  ? "currentColor"
                  : "none"
              }
            />
            {wishlist.includes(String(product._id))
              ? "Saved to Wishlist"
              : "Save to Wishlist"}
          </button>

          {(variant?.sku || product.sku) && (
            <p className="nm-product-sku">
              SKU: {variant?.sku || product.sku}
            </p>
          )}

        </div>

      </section>

      {product.description && (
        <section className="nm-product-description">
          <h2>Product Description</h2>
          <p>{product.description}</p>
        </section>
      )}

    <ProductReviews key={String(product._id)} productId={String(product._id)}/>

    </main>
  );
}
