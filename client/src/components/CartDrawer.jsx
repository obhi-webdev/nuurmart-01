import {
  X, Plus, Minus, Trash2, ShoppingBag
} from "lucide-react";

import { money, ProductImage } from "./ProductCard";

export default function CartDrawer({
  cart,
  onClose,
  onChange,
  onRemove,
  onNotice
}) {

  const total = cart.reduce(
    (sum,item) => sum +
      (item.salePrice ?? item.regularPrice) * item.quantity,
    0
  );

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <aside
        className="cart-drawer"
        role="dialog"
        aria-label="Shopping cart"
        onClick={e => e.stopPropagation()}
      >
        <div className="drawer-header">
          <h2><ShoppingBag size={23}/> Shopping Cart</h2>
          <button onClick={onClose} aria-label="Close cart">
            <X/>
          </button>
        </div>

        <div className="drawer-items">

          {!cart.length && (
            <div className="empty-cart">
              <ShoppingBag size={48}/>
              <p>Your cart is empty</p>
            </div>
          )}

          {cart.map(item => (
            <div className="cart-item" key={item._id}>

              <div className="cart-item-image">
                <ProductImage product={item}/>
              </div>

              <div className="cart-item-info">
                <h3>{item.name}</h3>
                <strong>
                  {money(item.salePrice ?? item.regularPrice)}
                </strong>

                <div className="quantity-control">

                  <button onClick={() => onChange(item._id,-1)}>
                    <Minus size={15}/>
                  </button>

                  <span>{item.quantity}</span>

                  <button onClick={() => onChange(item._id,1)}>
                    <Plus size={15}/>
                  </button>

                </div>
              </div>

              <button
                aria-label="Remove product"
                onClick={() => onRemove(item._id)}
              >
                <Trash2 size={18}/>
              </button>

            </div>
          ))}

        </div>

        <div className="drawer-bottom">
          <div>
            <span>Subtotal</span>
            <strong>{money(total)}</strong>
          </div>

          <button
            className="primary-button"
            disabled={!cart.length}
            onClick={() => onNotice("Checkout")}
          >
            Proceed To Checkout
          </button>

        </div>

      </aside>
    </div>
  );
}
