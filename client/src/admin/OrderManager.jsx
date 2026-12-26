import {useEffect,useState,useRef} from "react";

import {
  Search,
  Package,
  Printer,
  ArrowLeft,
  RefreshCw
} from "lucide-react";

import {adminApi} from "../services/admin";
import {money} from "../components/ProductCard";

import "../styles/admin-orders.css";

const statuses = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled"
];

function amount(value) {
  return money(Number(value || 0)/100);
}

function date(value) {
  return new Date(value).toLocaleString("en-BD",{
    timeZone:"Asia/Dhaka"
  });
}

function Status({value}) {
  return (
    <span className={"nm-order-status nm-status-"+value}>
      {value}
    </span>
  );
}

export default function OrderManager() {

  const [orders,setOrders] = useState([]);
  const [selected,setSelected] = useState(null);
  const [search,setSearch] = useState("");
  const [query,setQuery] = useState("");
  const [status,setStatus] = useState("");
  const [page,setPage] = useState(1);
  const [pagination,setPagination] = useState({
    total:0,pages:0
  });

  const [refresh,setRefresh] = useState(0);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [nextStatus,setNextStatus] = useState("");

  const lock = useRef(false);

  useEffect(() => {

    const controller = new AbortController();

    setLoading(true);
    setError("");

    adminApi.get("/orders",{

      params:{page,status,search:query},

      signal:controller.signal

    })
      .then(({data}) => {

        if (!controller.signal.aborted) {
          setOrders(data.orders);
          setPagination(data.pagination);
        }

      })
      .catch(err => {

        if (!controller.signal.aborted) {
          setError(
            err.response?.data?.message ||
            "Unable to load orders"
          );
        }

      })
      .finally(() => {

        if (!controller.signal.aborted) {
          setLoading(false);
        }

      });

    return () => controller.abort();

  },[page,status,query,refresh]);

  async function viewOrder(item) {

    try {

      setError("");

      const {data} = await adminApi.get(
        "/orders/"+encodeURIComponent(item._id)
      );

      setSelected(data.order);
      setNextStatus("");

    } catch(err) {
      setError(
        err.response?.data?.message ||
        "Unable to load order details"
      );
    }
  }

  async function updateStatus() {

    if (
      lock.current ||
      !selected ||
      !nextStatus
    ) return;

    if (
      nextStatus === "cancelled" &&
      !window.confirm(
        "Cancel this order and restore its product stock?"
      )
    ) return;

    lock.current = true;
    setSaving(true);
    setError("");

    try {

      const {data} = await adminApi.patch(
        "/orders/"+encodeURIComponent(selected._id)+"/status",
        {
          status:nextStatus,
          expectedStatus:selected.status
        },
        {timeout:30000}
      );

      setSelected(data.order);
      setNextStatus("");
      setRefresh(n=>n+1);

    } catch(err) {
      setError(
        err.response?.data?.message ||
        "Order status update failed"
      );
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  async function recordPayment() {

    if (lock.current || !selected) return;

    if (!window.confirm(
      "Confirm that the full COD payment has been received?"
    )) return;

    lock.current = true;
    setSaving(true);
    setError("");

    try {

      const {data} = await adminApi.patch(
        "/orders/"+encodeURIComponent(selected._id)+"/payment",
        {paymentStatus:"paid"}
      );

      setSelected(data.order);
      setRefresh(n=>n+1);

    } catch(err) {
      setError(
        err.response?.data?.message ||
        "Payment update failed"
      );
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  if (selected) return (

    <section className="nm-admin-orders">

      <div className="nm-admin-order-toolbar">

        <button
          className="nm-admin-order-button"
          onClick={()=>{
            setSelected(null);
            setError("");
          }}
          disabled={saving}
        >
          <ArrowLeft size={17}/> All Orders
        </button>

        <button
          className="nm-admin-order-button"
          onClick={()=>window.print()}
        >
          <Printer size={17}/> Print Order
        </button>

      </div>

      {error && <div className="nm-error">{error}</div>}

      <div className="nm-admin-order-controls">

        <div>

          <span>Order Status</span>

          <Status value={selected.status}/>

        </div>

        <select
          aria-label="Update order status"
          value={nextStatus}
          disabled={saving}
          onChange={e=>setNextStatus(e.target.value)}
        >

          <option value="">Select next status</option>

          {(selected.allowedStatuses || []).map(value=>(
            <option key={value} value={value}>{value}</option>
          ))}

        </select>

        <button
          className="nm-admin-order-primary"
          disabled={!nextStatus || saving}
          onClick={updateStatus}
        >
          {saving ? "Saving..." : "Update Status"}
        </button>

        {selected.status === "delivered" &&
          selected.paymentStatus === "unpaid" && (

            <button
              className="nm-admin-order-primary"
              disabled={saving}
              onClick={recordPayment}
            >
              Confirm Payment Received
            </button>

        )}

      </div>

      <article className="nm-admin-invoice">

        <header>

          <div>
            <h1>NUURMART</h1>
            <p>Order Invoice</p>
          </div>

          <div>
            <strong>{selected.orderNumber}</strong>
            <p>{date(selected.createdAt)}</p>
            <Status value={selected.status}/>
          </div>

        </header>

        <div className="nm-admin-invoice-address">

          <div>

            <h3>Customer Information</h3>

            <strong>{selected.customer.name}</strong>

            <p>{selected.customer.phone}</p>

            <p>{selected.customer.address}</p>

            {selected.customer.note && (
              <p>Note: {selected.customer.note}</p>
            )}

          </div>

          <div>

            <h3>Delivery & Payment</h3>

            <p>{selected.deliveryArea}</p>

            <p>Cash on Delivery</p>

            <p>Payment: {selected.paymentStatus}</p>

          </div>

        </div>

        <div className="nm-admin-order-table-wrap">

          <table className="nm-admin-order-table">

            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Quantity</th>
                <th>Unit Price</th>
                <th>Amount</th>
              </tr>
            </thead>

            <tbody>

              {selected.items.map(item=>(

                <tr key={item.productId+":"+item.variantId}>

                  <td>
                    <strong>{item.name}</strong>
                    {item.variantName && <small>{item.variantName}</small>}
                  </td>

                  <td>{item.sku || "—"}</td>
                  <td>{item.quantity}</td>
                  <td>{amount(item.unitPriceMinor)}</td>
                  <td>{amount(item.lineTotalMinor)}</td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

        <div className="nm-admin-invoice-total">

          <div>
            <span>Subtotal</span>
            <strong>{amount(selected.subtotalMinor)}</strong>
          </div>

          <div>
            <span>Delivery Charge</span>
            <strong>{amount(selected.deliveryChargeMinor)}</strong>
          </div>

          {selected.discountMinor>0 && (

            <div>

              <span>
                Coupon Discount ({selected.couponCode})
              </span>

              <strong>
                −{amount(selected.discountMinor)}
              </strong>

            </div>

          )}

          <div>
            <span>Grand Total</span>
            <strong>{amount(selected.totalMinor)}</strong>
          </div>

        </div>

      </article>

      {selected.statusHistory?.length > 0 && (

        <section className="nm-admin-order-history">

          <h2>Order History</h2>

          {selected.statusHistory.map((event,index)=>(

            <div key={event._id || index}>

              <strong>{event.from} → {event.to}</strong>

              <span>{date(event.changedAt)}</span>

            </div>

          ))}

        </section>

      )}

    </section>
  );

  return (

    <section className="nm-admin-orders">

      <div className="nm-admin-order-heading">

        <div>
          <h1>Orders</h1>
          <p>{pagination.total} matching orders</p>
        </div>

        <button
          className="nm-admin-order-button"
          onClick={()=>setRefresh(n=>n+1)}
        >
          <RefreshCw size={17}/> Refresh
        </button>

      </div>

      <div className="nm-admin-order-filters">

        <form onSubmit={event=>{
          event.preventDefault();
          setPage(1);
          setQuery(search.trim());
        }}>

          <input
            value={search}
            onChange={e=>setSearch(e.target.value)}
            placeholder="Order number, name or phone..."
            aria-label="Search orders"
          />

          <button className="nm-admin-order-button">
            <Search size={17}/> Search
          </button>

        </form>

        <select
          value={status}
          aria-label="Filter by order status"
          onChange={e=>{
            setStatus(e.target.value);
            setPage(1);
          }}
        >

          <option value="">All Statuses</option>

          {statuses.map(value=>(
            <option key={value} value={value}>{value}</option>
          ))}

        </select>

      </div>

      {error && <div className="nm-error">{error}</div>}

      {loading ? (

        <div className="nm-admin-order-empty">
          Loading orders...
        </div>

      ) : orders.length === 0 ? (

        <div className="nm-admin-order-empty">
          <Package size={40}/>
          <h3>No orders found</h3>
        </div>

      ) : (

        <div className="nm-admin-order-table-wrap">

          <table className="nm-admin-order-table">

            <thead>

              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Action</th>
              </tr>

            </thead>

            <tbody>

              {orders.map(item=>(

                <tr key={item._id}>

                  <td>
                    <strong>{item.orderNumber}</strong>
                    <small>{date(item.createdAt)}</small>
                  </td>

                  <td>
                    <strong>{item.customer.name}</strong>
                    <small>{item.customer.phone}</small>
                  </td>

                  <td>{amount(item.totalMinor)}</td>

                  <td><Status value={item.paymentStatus}/></td>

                  <td><Status value={item.status}/></td>

                  <td>

                    <button
                      className="nm-admin-order-button"
                      onClick={()=>viewOrder(item)}
                    >
                      View
                    </button>

                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

      )}

      <div className="nm-admin-order-pagination">

        <button
          className="nm-admin-order-button"
          disabled={page<=1 || loading}
          onClick={()=>setPage(n=>n-1)}
        >
          Previous
        </button>

        <span>
          Page {page} of {Math.max(1,pagination.pages)}
        </span>

        <button
          className="nm-admin-order-button"
          disabled={page>=pagination.pages || loading}
          onClick={()=>setPage(n=>n+1)}
        >
          Next
        </button>

      </div>

    </section>
  );
}
