import {
  trackCheckout,
  trackPurchase
} from "../utils/metaPixel";
import {useEffect,useRef,useState} from "react";

import {
  ShoppingBag,
  CheckCircle2,
  Truck,
  ShieldCheck,
  ArrowLeft
} from "lucide-react";

import {money} from "../components/ProductCard";

import {
  getOrderQuote,
  placeOrder,
  checkOrderReceipt
} from "../services/store";

import "../styles/checkout.css";
import "../styles/customer-orders.css";

const PENDING_KEY = "nuurmart_pending_order_v1";

function readPending() {
  try {
    const value = JSON.parse(
      sessionStorage.getItem(PENDING_KEY) || "null"
    );

    return value?.requestId && Array.isArray(value?.rows)
      ? value
      : null;
  } catch {
    return null;
  }
}

function persistPending(record) {
  try {
    if (record) {
      sessionStorage.setItem(
        PENDING_KEY,
        JSON.stringify(record)
      );
    } else {
      sessionStorage.removeItem(PENDING_KEY);
    }
  } catch {
    // In-memory duplicate protection remains active.
  }
}

export default function CheckoutPage({
  cart,
  onOrdered,
  customer,
  onAccountExpired
}) {

  const [form,setForm] = useState({
    name:"",
    phone:"",
    address:"",
    note:""
  });

  const [deliveryArea,setDeliveryArea] = useState("outside-dhaka");

  const [couponDraft,setCouponDraft]=useState("");

  const [couponCode,setCouponCode]=useState("");

  const [couponError,setCouponError]=useState("");
  const [quoteState,setQuoteState] = useState(null);
  const [loading,setLoading] = useState(false);
  const [submitting,setSubmitting] = useState(false);
  const [quoteError,setQuoteError] = useState("");
  const [error,setError] = useState("");
  const [order,setOrder] = useState(null);
  const [pending,setPending] = useState(readPending);
  const [notFound,setNotFound] = useState(false);
  const [refresh,setRefresh] = useState(0);

  const lock = useRef(false);
  const finished = useRef(false);
  const payloadRef = useRef(null);

  const checkoutTracked = useRef(false);

  const items = cart.map(item => ({
    productId:String(item._id),
    ...(item.variantId
      ? {variantId:String(item.variantId)}
      : {}),
    quantity:item.quantity
  }));

  const quoteKey = JSON.stringify({

    items,

    deliveryArea,

    ...(couponCode?{couponCode}:{})

  });

  const quote = quoteState?.key === quoteKey
    ? quoteState.data
    : null;

  useEffect(() => {

    if (pending || order || !cart.length) {
      return;
    }

    const controller = new AbortController();

    setLoading(true);
    setQuoteError("");
    setQuoteState(null);

    getOrderQuote(
      JSON.parse(quoteKey),
      controller.signal
    )
      .then(data => {
        if (!controller.signal.aborted) {
          setQuoteState({
            key:quoteKey,
            data
          });
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setQuoteError(
            err.response?.data?.message ||
            "Unable to calculate your order. Please try again."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();

  },[quoteKey,refresh,Boolean(pending),Boolean(order)]);

  useEffect(()=>{

    if(!quote || pending || order || loading) return;

    const fire=()=>{

      if(checkoutTracked.current) return;

      if(trackCheckout(quote)){
        checkoutTracked.current=true;
      }

    };

    fire();

    window.addEventListener("nuurmart:meta-ready",fire);

    return ()=>window.removeEventListener(
      "nuurmart:meta-ready",fire
    );

  },[quote,pending,order,loading]);

  useEffect(()=>{

    if(!order?.purchaseTracking) return;

    const fire=()=>trackPurchase(order);

    fire();

    window.addEventListener(
      "nuurmart:meta-ready",fire
    );

    return ()=>window.removeEventListener(
      "nuurmart:meta-ready",fire
    );

  },[order]);

  function applyCoupon(){

    if(lock.current || submitting || pending) return;

    const code=couponDraft.trim().toUpperCase();

    if(!/^[A-Z0-9_-]{3,32}$/.test(code)){

      setCouponError("Enter a valid coupon code.");

      return;

    }

    setCouponError("");
    setQuoteError("");
    setQuoteState(null);

    setCouponCode(code);

    setRefresh(old=>old+1);

  }

  function removeCoupon(){

    if(lock.current || submitting || pending) return;

    setCouponDraft("");
    setCouponCode("");
    setCouponError("");
    setQuoteError("");
    setQuoteState(null);

    setRefresh(old=>old+1);

  }

  function change(key,value) {
    setForm(old => ({...old,[key]:value}));
  }

  function finish(result,record) {

    if (!result?.orderNumber) {
      throw new Error("Order receipt unavailable");
    }

    if (finished.current) return;

    finished.current = true;

    setOrder(result);
    setPending(null);
    setError("");

    persistPending(null);

    onOrdered(record.rows);

    payloadRef.current = null;

    window.scrollTo({top:0,behavior:"instant"});
  }

  async function send(payload,record,retry = false) {

    try {

      const result = await placeOrder(payload);

      finish(result,record);

    } catch(err) {

      const code = err.response?.data?.code;
      const status = err.response?.status;

      if(code==="ACCOUNT_SESSION_EXPIRED"){

        onAccountExpired?.();

      }

      const definiteRejection = [
        "ACCOUNT_SESSION_EXPIRED",
        "PRICE_CHANGED",
        "STOCK_CHANGED",
        "INSUFFICIENT_STOCK",
        "COD_DISABLED",
        "INVALID_VARIANT",
        "PRODUCT_UNAVAILABLE"
      ].includes(code) ||
        (
          typeof code==="string" &&
          code.startsWith("COUPON_")
        );

      if (
        !retry &&
        (definiteRejection || [400,403].includes(status))
      ) {

        setPending(null);
        persistPending(null);
        payloadRef.current = null;
        setRefresh(n => n+1);

        setError(
          err.response?.data?.message ||
          "Order rejected. Please review your information."
        );

      } else {

        setError(
          status === 429
            ? "Too many requests. Please wait before checking again."
            : "Order confirmation is uncertain. Check or retry the same order before creating a new one."
        );
      }
    }
  }

  async function submit(event) {

    event.preventDefault();

    if (
      lock.current ||
      pending ||
      !quote ||
      loading
    ) return;

    lock.current = true;
    setSubmitting(true);
    setError("");

    try {

      const phone = form.phone.trim()
        .replace(/[\s-]/g,"")
        .replace(/^\+?88/,"");

      if (!/^01[3-9]\d{8}$/.test(phone)) {
        setError("Enter a valid Bangladesh mobile number.");
        return;
      }

      if (
        form.name.trim().length < 2 ||
        form.address.trim().length < 8
      ) {
        setError("Enter your full name and delivery address.");
        return;
      }

      if (!window.crypto?.randomUUID) {
        setError("A secure browser connection is required.");
        return;
      }

      const requestId = window.crypto.randomUUID();

      const payload = {

        requestId,

        items,

        deliveryArea,

        ...(couponCode?{couponCode}:{}),

        expectedTotalMinor:quote.totalMinor,

        customer:{
          name:form.name.trim(),
          phone,
          address:form.address.trim(),
          note:form.note.trim()
        }
      };

      const record = {

        requestId,

        rows:cart.map(item => ({
          cartKey:item.cartKey,
          quantity:item.quantity
        }))

      };

      payloadRef.current = payload;

      setPending(record);
      persistPending(record);

      await send(payload,record);

    } finally {
      lock.current = false;
      setSubmitting(false);
    }
  }

  async function retryOrder() {

    if (
      lock.current ||
      !pending ||
      !payloadRef.current
    ) return;

    lock.current = true;
    setSubmitting(true);
    setNotFound(false);

    try {

      await send(payloadRef.current,pending,true);

    } finally {
      lock.current = false;
      setSubmitting(false);
    }
  }

  async function checkPreviousOrder() {

    if (lock.current || !pending) return;

    lock.current = true;
    setSubmitting(true);
    setNotFound(false);
    setError("");

    try {

      const result = await checkOrderReceipt(
        pending.requestId
      );

      finish(result,pending);

    } catch(err) {

      if (err.response?.status === 404) {

        setNotFound(true);

        setError(
          "No confirmed order was found yet. Check again before starting a new order."
        );

      } else {

        setError(
          "Could not verify the previous order. Please try again."
        );
      }

    } finally {
      lock.current = false;
      setSubmitting(false);
    }
  }

  if (order) return (

    <main className="site-container nm-checkout">

      <section className="nm-order-result">

        <CheckCircle2 size={64}/>

        <h1>Order Placed Successfully!</h1>

        <p>Thank you for shopping with Nuurmart.</p>

        <div className="nm-order-reference">
          <span>Order Number</span>
          <strong>{order.orderNumber}</strong>
        </div>

        <button
          type="button"
          className="outline-button"
          onClick={async()=>{
            try{
              await navigator.clipboard.writeText(
                order.orderNumber
              );
            }catch{
              window.prompt(
                "Copy your order number:",
                order.orderNumber
              );
            }
          }}
        >
          Copy Order Number
        </button>

        <a className="outline-button" href="/track-order">
          <Truck size={16}/> Track Your Order
        </a>

        {order.discountMinor>0 && (

          <div className="nm-coupon-success">

            Coupon {order.couponCode} saved you{" "}

            <strong>
              {money(order.discountMinor/100)}
            </strong>

          </div>

        )}

        <div className="nm-order-result-summary">

          <div>
            <span>Total Amount</span>
            <strong>{money(order.totalMinor/100)}</strong>
          </div>

          <div>
            <span>Payment</span>
            <strong>Cash on Delivery</strong>
          </div>

          <div>
            <span>Order Status</span>
            <strong>{order.status}</strong>
          </div>

        </div>

        <a className="primary-button" href="/">
          Continue Shopping
        </a>

      </section>

    </main>
  );

  if (pending) return (

    <main className="site-container nm-checkout">

      <section className="nm-order-result">

        <ShoppingBag size={52}/>

        <h1>
          {submitting
            ? "Processing your order..."
            : "Verify Your Order"}
        </h1>

        <p>
          Do not submit a second order until your
          current order has been verified.
        </p>

        {error && <div className="nm-checkout-error">{error}</div>}

        <button
          className="primary-button"
          disabled={submitting}
          onClick={checkPreviousOrder}
        >
          Check Order Status
        </button>

        {payloadRef.current && (
          <button
            className="outline-button"
            disabled={submitting}
            onClick={retryOrder}
          >
            Retry Same Order
          </button>
        )}

        {notFound && !payloadRef.current && (
          <button
            className="outline-button"
            disabled={submitting}
            onClick={() => {

              const confirmed = window.confirm(
                "The previous order is not confirmed. " +
                "If it is still processing, starting again could create a duplicate. " +
                "Start a new checkout anyway?"
              );

              if (!confirmed) return;

              persistPending(null);
              setPending(null);
              setNotFound(false);
              setError("");
              setRefresh(n => n+1);
            }}
          >
            Start New Checkout
          </button>
        )}

      </section>

    </main>
  );

  if (!cart.length) return (

    <main className="site-container nm-checkout">

      <section className="nm-order-result">

        <ShoppingBag size={52}/>

        <h1>Your cart is empty</h1>

        <a className="primary-button" href="/">
          Continue Shopping
        </a>

      </section>

    </main>
  );

  return (

    <main className="site-container nm-checkout">

      <a href="/" className="nm-checkout-back">
        <ArrowLeft size={16}/>
        Continue Shopping
      </a>

      <h1>Checkout</h1>

      <form
        className="nm-checkout-layout"
        onSubmit={submit}
      >

        <div className="nm-checkout-fields">

          <section className="nm-checkout-panel">

            <h2>Delivery Information</h2>

            {customer?.savedAddress && (

              <button
                type="button"
                className="nco-button nco-saved-address"
                disabled={submitting || Boolean(pending)}
                onClick={()=>{

                  if(lock.current || submitting || pending) return;

                  const saved=customer.savedAddress;

                  setForm(old=>({

                    ...old,

                    name:saved.recipientName,

                    phone:saved.phone,

                    address:saved.address

                  }));

                  setDeliveryArea(saved.deliveryArea);

                  setError("");

                }}
              >
                Use Saved Delivery Address
              </button>

            )}

            <label>
              Full Name

              <input
                required
                autoComplete="name"
                minLength={2}
                maxLength={100}
                value={form.name}
                placeholder="Enter your full name"
                onChange={e=>change("name",e.target.value)}
              />
            </label>

            <label>
              Mobile Number

              <input
                required
                type="tel"
                autoComplete="tel"
                maxLength={25}
                placeholder="01XXXXXXXXX"
                value={form.phone}
                onChange={e=>change("phone",e.target.value)}
              />
            </label>

            <label>
              Delivery Address

              <textarea
                required
                autoComplete="street-address"
                rows={3}
                minLength={8}
                maxLength={500}
                placeholder="House, road, area and district"
                value={form.address}
                onChange={e=>change("address",e.target.value)}
              />
            </label>

            <label>
              Order Note (Optional)

              <textarea
                rows={2}
                maxLength={500}
                value={form.note}
                onChange={e=>change("note",e.target.value)}
              />
            </label>

          </section>

          <section className="nm-checkout-panel">

            <h2><Truck size={21}/> Delivery Area</h2>

            {[
              ["inside-dhaka","Inside Dhaka"],
              ["outside-dhaka","Outside Dhaka"]
            ].map(([value,label]) => (

              <label
                className={
                  "nm-delivery-option " +
                  (deliveryArea === value ? "active" : "")
                }
                key={value}
              >

                <input
                  type="radio"
                  name="deliveryArea"
                  value={value}
                  checked={deliveryArea === value}
                  onChange={()=>setDeliveryArea(value)}
                />

                {label}

              </label>

            ))}

          </section>

          <section className="nm-checkout-panel">

            <h2><ShieldCheck size={21}/> Payment Method</h2>

            <div className="nm-cod-option">
              <strong>Cash on Delivery</strong>
              <p>Pay when you receive your order.</p>
            </div>

          </section>

        </div>

        <aside className="nm-checkout-panel nm-order-summary">

          <h2>Order Summary</h2>

          <div className="nm-checkout-coupon">

            <label htmlFor="checkout-coupon">
              Have a coupon?
            </label>

            <div className="nm-checkout-coupon-input">

              <input
                id="checkout-coupon"
                type="text"
                value={couponDraft}
                disabled={submitting}
                maxLength={32}
                autoComplete="off"
                placeholder="Enter coupon code"
                onChange={event=>{
                  setCouponDraft(event.target.value.toUpperCase());
                  setCouponError("");
                }}
                onKeyDown={event=>{

                  if(event.key==="Enter"){
                    event.preventDefault();
                    applyCoupon();
                  }

                }}
              />

              <button
                type="button"
                className="outline-button"
                disabled={submitting || loading}
                onClick={applyCoupon}
              >
                Apply
              </button>

            </div>

            {couponError && (
              <small role="alert" className="nm-coupon-error">
                {couponError}
              </small>
            )}

            {couponCode && (

              <div className="nm-coupon-active">

                <span>
                  {quote?.couponCode===couponCode
                    ? `Applied: ${couponCode}`
                    : `Coupon: ${couponCode}`}
                </span>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={removeCoupon}
                >
                  Remove
                </button>

              </div>

            )}

          </div>

          {loading && <p>Calculating your order...</p>}

          {quoteError && (

            <div className="nm-checkout-error">

              {quoteError}

              <button
                type="button"
                onClick={()=>setRefresh(n=>n+1)}
              >
                Recalculate
              </button>

            </div>
          )}

          {(quote?.items || []).map(item => (

            <div
              className="nm-checkout-item"
              key={item.productId+":"+item.variantId}
            >

              <div className="nm-checkout-item-image">

                {item.image
                  ? <img src={item.image} alt={item.name}/>
                  : <ShoppingBag size={22}/>
                }

              </div>

              <div>

                <strong>{item.name}</strong>

                {item.variantName && (
                  <small>{item.variantName}</small>
                )}

                <small>
                  {money(item.unitPriceMinor/100)}
                  {" × "}{item.quantity}
                </small>

              </div>

              <strong>
                {money(item.lineTotalMinor/100)}
              </strong>

            </div>

          ))}

          {quote && (

            <div className="nm-checkout-totals">

              <div>
                <span>Subtotal</span>
                <strong>{money(quote.subtotalMinor/100)}</strong>
              </div>

              <div>
                <span>Delivery Charge</span>
                <strong>{money(quote.deliveryChargeMinor/100)}</strong>
              </div>

              {quote.discountMinor>0 && (

                <div className="nm-coupon-discount-row">

                  <span>Coupon Discount</span>

                  <strong>
                    −{money(quote.discountMinor/100)}
                  </strong>

                </div>

              )}

              <div className="nm-checkout-grand-total">
                <span>Total</span>
                <strong>{money(quote.totalMinor/100)}</strong>
              </div>

            </div>
          )}

          {error && (
            <div className="nm-checkout-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="primary-button nm-place-order"
            disabled={
              !quote ||
              loading ||
              submitting ||
              Boolean(quoteError)
            }
          >

            <ShoppingBag size={19}/>

            {submitting
              ? "Processing..."
              : "Place Order"
            }

          </button>

          <p className="nm-checkout-privacy">
            Your delivery information is used to fulfil your
            order. Read our{" "}
            <a href="/privacy-policy">Privacy Policy</a>.
          </p>

        </aside>

      </form>

    </main>
  );
}
