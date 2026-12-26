import {useEffect,useRef,useState} from "react";

import {
  Search,
  Warehouse,
  RefreshCw,
  History,
  X
} from "lucide-react";

import {adminApi} from "../services/admin";

import "../styles/admin-orders.css";
import "../styles/inventory.css";

export default function InventoryManager() {

  const [products,setProducts] = useState([]);
  const [history,setHistory] = useState([]);
  const [tab,setTab] = useState("stock");

  const [search,setSearch] = useState("");
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("");
  const [page,setPage] = useState(1);
  const [pagination,setPagination] = useState({pages:0,total:0});

  const [selected,setSelected] = useState(null);
  const [newStock,setNewStock] = useState("");
  const [reason,setReason] = useState("");
  const [refresh,setRefresh] = useState(0);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");

  const lock = useRef(false);
  const attempt = useRef(null);

  useEffect(()=>{

    const controller = new AbortController();

    setLoading(true);
    setError("");

    const request = tab === "history"

      ? adminApi.get("/inventory/history",{
          signal:controller.signal
        })

      : adminApi.get("/inventory",{
          params:{
            page,
            search:query,
            stock:filter
          },
          signal:controller.signal
        });

    request
      .then(({data})=>{

        if(controller.signal.aborted) return;

        if(tab === "history") {
          setHistory(data.history);
        } else {
          setProducts(data.products);
          setPagination(data.pagination);
        }
      })
      .catch(err=>{

        if(!controller.signal.aborted) {
          setError(
            err.response?.data?.message ||
            "Unable to load inventory"
          );
        }
      })
      .finally(()=>{

        if(!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return ()=>controller.abort();

  },[tab,page,query,filter,refresh]);

  function edit(product,variant) {

    const item = variant || product;

    setSelected({
      productId:product._id,
      variantId:variant?._id || "",
      name:product.name,
      variantName:variant?.name || "",
      stock:item.stock
    });

    attempt.current = null;
    setNewStock(String(item.stock));
    setReason("");
    setMessage("");
    setError("");
  }

  async function save(event) {

    event.preventDefault();

    if(lock.current || !selected) return;

    const value = Number(newStock);

    if(
      newStock.trim() === "" ||
      !Number.isSafeInteger(value) ||
      value < 0 ||
      value > 10000000 ||
      value === selected.stock
    ) {
      setError("Enter a valid new stock quantity");
      return;
    }

    if(reason.trim().length < 3) {
      setError("Enter an adjustment reason");
      return;
    }

    lock.current = true;
    setSaving(true);
    setError("");

    try {

      const data = {

        expectedStock:selected.stock,

        newStock:value,

        reason:reason.trim(),

        ...(selected.variantId
          ? {variantId:selected.variantId}
          : {})

      };

      const key = JSON.stringify({
        productId:selected.productId,
        ...data
      });

      if(attempt.current?.key !== key) {

        attempt.current = {
          key,
          requestId:window.crypto.randomUUID()
        };
      }

      await adminApi.patch(

        "/inventory/"+selected.productId+"/stock",

        {
          ...data,
          requestId:attempt.current.requestId
        },

        {timeout:30000}

      );

      setSelected(null);
      setMessage("Stock updated successfully.");
      attempt.current = null;
      setRefresh(n=>n+1);

    } catch(err) {

      setError(
        err.response?.data?.message ||
        "Unable to confirm adjustment. Retry the same request or refresh inventory."
      );

    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  const rows = products.flatMap(product=>

    product.variants?.length

      ? product.variants.map(variant=>({
          product,
          variant,
          item:variant
        }))

      : [{
          product,
          variant:null,
          item:product
        }]
  );

  function badge(stock) {
    return stock === 0
      ? "nm-stock-out"
      : stock <= 5
        ? "nm-stock-low"
        : "nm-stock-good";
  }

  return (

    <section className="nm-admin-orders">

      <div className="nm-admin-order-heading">

        <div>
          <h1>Inventory</h1>
          <p>Manage product and variant stock levels.</p>
        </div>

        <button
          className="nm-admin-order-button"
          onClick={()=>setRefresh(n=>n+1)}
        >
          <RefreshCw size={16}/> Refresh
        </button>

      </div>

      <div className="nm-inventory-tabs">

        <button
          className={tab==="stock"?"active":""}
          onClick={()=>setTab("stock")}
        >
          <Warehouse size={17}/> Stock
        </button>

        <button
          className={tab==="history"?"active":""}
          onClick={()=>setTab("history")}
        >
          <History size={17}/> Adjustment History
        </button>

      </div>

      {error && !selected && <div className="nm-error">{error}</div>}

      {message && (
        <div className="nm-inventory-success">
          {message}
        </div>
      )}

      {tab === "stock" && (

        <div className="nm-admin-order-filters">

          <form onSubmit={event=>{
            event.preventDefault();
            setPage(1);
            setQuery(search.trim());
          }}>

            <input
              placeholder="Search product or SKU..."
              aria-label="Search inventory"
              value={search}
              onChange={e=>setSearch(e.target.value)}
            />

            <button className="nm-admin-order-button">
              <Search size={16}/> Search
            </button>

          </form>

          <select
            aria-label="Stock filter"
            value={filter}
            onChange={e=>{
              setFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Products</option>
            <option value="low">Products With Low Stock</option>
            <option value="out">Products With Out of Stock Items</option>
          </select>

        </div>

      )}

      {loading ? (

        <div className="nm-admin-order-empty">
          Loading inventory...
        </div>

      ) : tab === "stock" ? (

        <>

          <div className="nm-admin-order-table-wrap">

            <table className="nm-admin-order-table">

              <thead>
                <tr>
                  <th>Product</th>
                  <th>Variation</th>
                  <th>SKU</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>

                {rows.map(({product,variant,item})=>(

                  <tr key={product._id+":"+(variant?._id || "base")}>

                    <td>
                      <strong>{product.name}</strong>
                      {!product.isActive && <small>Inactive</small>}
                    </td>

                    <td>{variant?.name || "Standard"}</td>

                    <td>{item.sku || "—"}</td>

                    <td><strong>{item.stock}</strong></td>

                    <td>

                      <span className={"nm-inventory-stock "+badge(item.stock)}>

                        {item.stock === 0
                          ? "Out of Stock"
                          : item.stock <= 5
                            ? "Low Stock"
                            : "In Stock"}

                      </span>

                    </td>

                    <td>

                      <button
                        className="nm-admin-order-button"
                        onClick={()=>edit(product,variant)}
                      >
                        Adjust Stock
                      </button>

                    </td>

                  </tr>

                ))}

                {!rows.length && (
                  <tr>
                    <td colSpan={6}>No products found.</td>
                  </tr>
                )}

              </tbody>

            </table>

          </div>

          <div className="nm-admin-order-pagination">

            <button
              className="nm-admin-order-button"
              disabled={page<=1}
              onClick={()=>setPage(n=>n-1)}
            >
              Previous
            </button>

            <span>
              Page {page} of {Math.max(1,pagination.pages)}
            </span>

            <button
              className="nm-admin-order-button"
              disabled={page>=pagination.pages}
              onClick={()=>setPage(n=>n+1)}
            >
              Next
            </button>

          </div>

        </>

      ) : (

        <div className="nm-admin-order-table-wrap">

          <table className="nm-admin-order-table">

            <thead>
              <tr>
                <th>Product</th>
                <th>Before</th>
                <th>After</th>
                <th>Change</th>
                <th>Reason</th>
                <th>Admin</th>
                <th>Date</th>
              </tr>
            </thead>

            <tbody>

              {history.map(item=>(

                <tr key={item._id}>

                  <td>
                    <strong>{item.productName}</strong>
                    <small>{item.variantName}</small>
                  </td>

                  <td>{item.previousStock}</td>
                  <td>{item.newStock}</td>

                  <td>
                    {item.difference > 0 ? "+" : ""}
                    {item.difference}
                  </td>

                  <td>{item.reason}</td>

                  <td>{item.changedBy?.name || "Admin"}</td>

                  <td>
                    {new Date(item.createdAt).toLocaleString(
                      "en-BD",
                      {timeZone:"Asia/Dhaka"}
                    )}
                  </td>

                </tr>

              ))}

              {!history.length && (
                <tr>
                  <td colSpan={7}>
                    No manual stock adjustments recorded.
                  </td>
                </tr>
              )}

            </tbody>

          </table>

        </div>

      )}

      {selected && (

        <div className="nm-inventory-overlay">

          <form
            className="nm-inventory-modal"
            onSubmit={save}
            role="dialog"
            aria-modal="true"
            aria-label="Adjust stock"
          >

            <div className="nm-inventory-modal-header">

              <h2>Adjust Stock</h2>

              <button
                type="button"
                disabled={saving}
                aria-label="Close stock adjustment"
                onClick={()=>setSelected(null)}
              >
                <X size={20}/>
              </button>

            </div>

            <strong>{selected.name}</strong>

            {selected.variantName && (
              <p>{selected.variantName}</p>
            )}

            <div className="nm-inventory-current">
              Current Stock: <strong>{selected.stock}</strong>
            </div>

            <label>
              New Stock Quantity

              <input
                required
                type="number"
                min="0"
                max="10000000"
                step="1"
                value={newStock}
                disabled={saving}
                onChange={e=>setNewStock(e.target.value)}
              />
            </label>

            <label>

              Adjustment Reason

              <textarea
                required
                minLength={3}
                maxLength={200}
                rows={3}
                placeholder="New stock arrival, damaged item, correction..."
                value={reason}
                disabled={saving}
                onChange={e=>setReason(e.target.value)}
              />

            </label>

            {error && <div className="nm-error">{error}</div>}

            <button
              className="nm-admin-order-primary"
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Stock"}
            </button>

          </form>

        </div>

      )}

    </section>
  );
}
