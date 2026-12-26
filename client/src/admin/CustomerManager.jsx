import {useEffect,useState} from "react";

import {
  Users,
  Search,
  Phone,
  X,
  ChevronLeft,
  ChevronRight,
  History
} from "lucide-react";

import {adminApi} from "../services/admin";
import "../styles/customers.css";

const money = minor =>
  "৳"+(Number(minor || 0)/100).toLocaleString("en-BD");

const date = value =>
  value
    ? new Date(value).toLocaleDateString("en-GB")
    : "—";

function Pagination({page,pages,onChange,loading}) {
  return (
    <div className="nmc-pagination">
      <button
        type="button"
        disabled={loading || page<=1}
        onClick={()=>onChange(page-1)}
        aria-label="Previous page"
      >
        <ChevronLeft size={18}/>
      </button>

      <span>{page} / {pages}</span>

      <button
        type="button"
        disabled={loading || page>=pages}
        onClick={()=>onChange(page+1)}
        aria-label="Next page"
      >
        <ChevronRight size={18}/>
      </button>
    </div>
  );
}

export default function CustomerManager(){

  const [input,setInput] = useState("");
  const [search,setSearch] = useState("");
  const [page,setPage] = useState(1);
  const [result,setResult] = useState({
    customers:[],
    total:0,
    pages:1
  });

  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");

  const [selected,setSelected] = useState(null);
  const [historyPage,setHistoryPage] = useState(1);
  const [history,setHistory] = useState({
    orders:[],
    total:0,
    pages:1
  });

  const [historyLoading,setHistoryLoading] = useState(false);
  const [historyError,setHistoryError] = useState("");

  useEffect(()=>{

    const controller = new AbortController();

    setLoading(true);
    setError("");

    adminApi.post("/customers/search",{
      search,page
    },{
      signal:controller.signal
    }).then(({data})=>{
      if(!controller.signal.aborted) setResult(data);
    }).catch(err=>{
      if(!controller.signal.aborted){
        setResult({customers:[],total:0,pages:1});
        setError(
          err.response?.data?.message ||
          "Unable to load customers"
        );
      }
    }).finally(()=>{
      if(!controller.signal.aborted) setLoading(false);
    });

    return ()=>controller.abort();

  },[search,page]);

  useEffect(()=>{

    if(!selected) return;

    const controller = new AbortController();

    setHistoryLoading(true);
    setHistoryError("");
    setHistory({orders:[],total:0,pages:1});

    adminApi.post("/customers/history",{
      phone:selected.phone,
      page:historyPage
    },{
      signal:controller.signal
    }).then(({data})=>{
      if(!controller.signal.aborted) setHistory(data);
    }).catch(err=>{
      if(!controller.signal.aborted){
        setHistoryError(
          err.response?.data?.message ||
          "Unable to load order history"
        );
      }
    }).finally(()=>{
      if(!controller.signal.aborted) setHistoryLoading(false);
    });

    return ()=>controller.abort();

  },[selected,historyPage]);

  function openCustomer(customer){
    setHistoryPage(1);
    setHistory({orders:[],total:0,pages:1});
    setHistoryLoading(true);
    setSelected(customer);
  }

  return (
    <section className="nmc-manager">

      <header className="nmc-heading">
        <div>
          <h1>Customers</h1>
          <p>Manage customer relationships and order history.</p>
        </div>
        <div className="nmc-total">
          <Users size={22}/>
          <strong>{result.total}</strong>
          <span>Customers</span>
        </div>
      </header>

      <form
        className="nmc-search"
        onSubmit={event=>{
          event.preventDefault();
          setPage(1);
          setSearch(input.trim());
        }}
      >
        <Search size={19}/>
        <input
          aria-label="Search customers"
          placeholder="Search customer name or phone..."
          maxLength={80}
          value={input}
          onChange={event=>setInput(event.target.value)}
        />
        <button type="submit" disabled={loading}>
          Search
        </button>
        {search && (
          <button
            type="button"
            onClick={()=>{
              setInput("");
              setSearch("");
              setPage(1);
            }}
          >
            Clear
          </button>
        )}
      </form>

      {error && <div className="nmc-error">{error}</div>}

      <div className="nmc-table-wrap">
        <table className="nmc-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Phone</th>
              <th>Orders</th>
              <th>Delivered</th>
              <th>Cancelled</th>
              <th>Total Spent</th>
              <th>Last Order</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {!loading && result.customers.map(customer=>(
              <tr key={customer.phone}>
                <td>
                  <strong>{customer.name || "Guest"}</strong>
                  {customer.totalOrders>1 && (
                    <small className="nmc-repeat">
                      Repeat Customer
                    </small>
                  )}
                </td>
                <td>{customer.phone}</td>
                <td>{customer.totalOrders}</td>
                <td>{customer.deliveredOrders}</td>
                <td>{customer.cancelledOrders}</td>
                <td>{money(customer.totalSpentMinor)}</td>
                <td>{date(customer.lastOrder)}</td>
                <td>
                  <button
                    className="nmc-view"
                    type="button"
                    onClick={()=>openCustomer(customer)}
                  >
                    <History size={15}/> History
                  </button>
                </td>
              </tr>
            ))}
            {(loading || !result.customers.length) && (
              <tr>
                <td colSpan={8} className="nmc-empty">
                  {loading
                    ? "Loading customers..."
                    : error
                      ? "Customer list unavailable"
                      : "No customers found"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        pages={result.pages}
        loading={loading}
        onChange={setPage}
      />

      {selected && (
        <div
          className="nmc-overlay"
          onClick={()=>setSelected(null)}
        >
          <section
            className="nmc-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Customer order history"
            onClick={event=>event.stopPropagation()}
          >
            <header className="nmc-heading">
              <div>
                <h2>{selected.name || "Guest"}</h2>
                <p><Phone size={14}/> {selected.phone}</p>
              </div>
              <button
                type="button"
                aria-label="Close"
                className="nmc-close"
                onClick={()=>setSelected(null)}
              ><X/></button>
            </header>

            <div className="nmc-stats">
              <div>
                <span>Total Orders</span>
                <strong>{selected.totalOrders}</strong>
              </div>
              <div>
                <span>Delivered</span>
                <strong>{selected.deliveredOrders}</strong>
              </div>
              <div>
                <span>Total Spent</span>
                <strong>{money(selected.totalSpentMinor)}</strong>
              </div>
            </div>

            <h3>Order History</h3>

            {historyError && (
              <div className="nmc-error">{historyError}</div>
            )}

            {historyLoading ? (
              <p>Loading order history...</p>
            ) : (
              <div className="nmc-table-wrap">
                <table className="nmc-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Payment</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.orders.map(order=>(
                      <tr key={order._id}>
                        <td>{order.orderNumber}</td>
                        <td>{date(order.createdAt)}</td>
                        <td className="nmc-status">{order.status}</td>
                        <td className="nmc-status">{order.paymentStatus}</td>
                        <td>{money(order.totalMinor)}</td>
                      </tr>
                    ))}
                    {!history.orders.length && (
                      <tr>
                        <td colSpan={5} className="nmc-empty">
                          No order history available
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            <Pagination
              page={historyPage}
              pages={history.pages}
              loading={historyLoading}
              onChange={setHistoryPage}
            />

          </section>
        </div>
      )}

    </section>
  );
}
