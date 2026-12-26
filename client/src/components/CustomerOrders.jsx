
import {useEffect,useState} from "react";

import {
  ShoppingBag,
  ChevronLeft,
  ChevronRight,
  RefreshCw
} from "lucide-react";

import {
  getCustomerOrders
} from "../services/customer";

import {money} from "./ProductCard";

import "../styles/customer-orders.css";

const minor=value=>money((value || 0)/100);

export default function CustomerOrders({onSessionExpired}){

  const [page,setPage]=useState(1);
  const [orders,setOrders]=useState([]);
  const [hasMore,setHasMore]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [expanded,setExpanded]=useState("");
  const [revision,setRevision]=useState(0);

  useEffect(()=>{

    const controller=new AbortController();

    setLoading(true);
    setError("");
    setExpanded("");

    getCustomerOrders(page,controller.signal)
      .then(data=>{

        if(controller.signal.aborted) return;

        setOrders(data.orders || []);
        setHasMore(Boolean(data.hasMore));

      })
      .catch(err=>{

        if(controller.signal.aborted) return;

        setOrders([]);
        setHasMore(false);

        if(err.status===401){

          onSessionExpired?.();

          return;

        }

        setError(err.message);

      })
      .finally(()=>{

        if(!controller.signal.aborted){
          setLoading(false);
        }

      });

    return ()=>controller.abort();

  },[page,revision]);

  return (

    <section className="nco-orders">

      <div className="nco-toolbar">

        <p>View orders placed through your account.</p>

        <button
          type="button"
          className="nco-button"
          disabled={loading}
          onClick={()=>setRevision(n=>n+1)}
        >
          <RefreshCw size={15}/> Refresh
        </button>

      </div>

      {loading && <p>Loading orders...</p>}

      {error && (
        <div className="nco-error" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && orders.length===0 && (

        <div className="nco-empty">

          <ShoppingBag size={44}/>

          <h3>No orders found</h3>

          <p>Your account orders will appear here.</p>

          <a href="/" className="nco-button">
            Continue Shopping
          </a>

        </div>

      )}

      {!loading && !error && orders.map(order=>{

        const open=expanded===order.orderNumber;

        return (

          <article
            className="nco-order"
            key={order.orderNumber}
          >

            <div className="nco-order-header">

              <div>
                <small>Order Number</small>
                <strong>{order.orderNumber}</strong>
                <small>
                  {new Date(order.createdAt)
                    .toLocaleDateString("en-BD",{
                      timeZone:"Asia/Dhaka",
                      day:"numeric",
                      month:"short",
                      year:"numeric"
                    })}
                </small>
              </div>

              <div>
                <span className={
                  "nco-status nco-"+order.status
                }>
                  {order.status}
                </span>

                <small>
                  Payment: {order.paymentStatus}
                </small>
              </div>

            </div>

            <div className="nco-order-total">

              <div>
                <small>Total Amount</small>
                <strong>{minor(order.totalMinor)}</strong>
              </div>

              <button
                type="button"
                className="nco-button"
                aria-expanded={open}
                onClick={()=>setExpanded(
                  open?"":order.orderNumber
                )}
              >
                {open?"Hide Details":"View Details"}
              </button>

            </div>

            {open && (

              <div className="nco-details">

                {order.items.map((item,index)=>(

                  <div className="nco-line" key={index}>

                    <div>

                      <strong>{item.name}</strong>

                      {item.variantName && (
                        <small>{item.variantName}</small>
                      )}

                      <small>
                        {item.quantity} × {minor(item.unitPriceMinor)}
                      </small>

                    </div>

                    <strong>
                      {minor(item.netLineTotalMinor)}
                    </strong>

                  </div>

                ))}

                <div className="nco-line">
                  <span>Subtotal</span>
                  <span>{minor(order.subtotalMinor)}</span>
                </div>

                {order.discountMinor>0 && (

                  <div className="nco-line">
                    <span>Coupon Discount</span>
                    <span>-{minor(order.discountMinor)}</span>
                  </div>

                )}

                <div className="nco-line">
                  <span>Delivery</span>
                  <span>{minor(order.deliveryChargeMinor)}</span>
                </div>

                <div className="nco-line">
                  <strong>Payable Total</strong>
                  <strong>{minor(order.totalMinor)}</strong>
                </div>

                <small>Cash on Delivery</small>

              </div>

            )}

          </article>

        );

      })}

      {(page>1 || hasMore) && (

        <div className="nco-pagination">

          <button
            type="button"
            className="nco-button"
            disabled={page===1 || loading}
            onClick={()=>setPage(n=>n-1)}
          >
            <ChevronLeft size={16}/> Previous
          </button>

          <span>Page {page}</span>

          <button
            type="button"
            className="nco-button"
            disabled={!hasMore || loading}
            onClick={()=>setPage(n=>n+1)}
          >
            Next <ChevronRight size={16}/>
          </button>

        </div>

      )}

    </section>

  );

}
