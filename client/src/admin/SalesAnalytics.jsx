import {useEffect,useState} from "react";

import {
  TrendingUp,
  ShoppingCart,
  Wallet,
  Users,
  Package
} from "lucide-react";

import {adminApi} from "../services/admin";
import "../styles/sales-analytics.css";

const DAY=86400000;
const OFFSET=6*60*60*1000;

function dateOffset(days=0){
  return new Date(Date.now()+OFFSET+days*DAY)
    .toISOString().slice(0,10);
}

const money=minor=>
  "৳"+(Number(minor || 0)/100).toLocaleString("en-BD");

const number=value=>
  Number(value || 0).toLocaleString("en-BD");

const labels={
  pending:"Pending",
  confirmed:"Confirmed",
  processing:"Processing",
  shipped:"Shipped",
  delivered:"Delivered",
  cancelled:"Cancelled"
};

export default function SalesAnalytics(){

  const [range,setRange]=useState({
    from:dateOffset(-6),
    to:dateOffset()
  });

  const [draft,setDraft]=useState(range);
  const [preset,setPreset]=useState("7");
  const [data,setData]=useState(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");

  useEffect(()=>{

    const controller=new AbortController();

    setLoading(true);
    setError("");
    setData(null);

    adminApi.get("/analytics",{
      params:range,
      signal:controller.signal,
      timeout:25000
    }).then(({data})=>{
      if(!controller.signal.aborted){
        setData(data.analytics);
      }
    }).catch(err=>{
      if(!controller.signal.aborted){
        setError(
          err.response?.data?.message ||
          "Unable to load sales analytics"
        );
      }
    }).finally(()=>{
      if(!controller.signal.aborted) setLoading(false);
    });

    return ()=>controller.abort();

  },[range]);

  function selectPeriod(days){

    const next={
      from:dateOffset(1-days),
      to:dateOffset()
    };

    setPreset(String(days));
    setDraft(next);
    setRange(next);

  }

  function applyRange(event){
    event.preventDefault();
    setPreset("custom");
    setRange({...draft});
  }

  const stats=data?.summary;

  const cards=[
    ["Received Revenue",money(stats?.revenueMinor),Wallet],
    ["Total Orders",number(stats?.orders),ShoppingCart],
    ["Paid Delivered Orders",number(stats?.paidOrders),Package],
    ["Net Product Sales",money(stats?.productSalesMinor),TrendingUp],
    ["Coupon Discounts",money(stats?.discountMinor),Wallet],
    ["Delivery Charges",money(stats?.deliveryMinor),Wallet],
    ["Average Order Value",money(stats?.averageOrderMinor),ShoppingCart],
    ["Ordering Customers",number(stats?.customers),Users],
    ["Repeat Customer Rate",`${stats?.repeatCustomerRate || 0}%`,Users],
    ["Cancellation Rate",`${stats?.cancellationRate || 0}%`,Package]
  ];

  const maxRevenue=Math.max(
    1,
    ...(data?.daily || []).map(day=>day.revenueMinor)
  );

  return(
    <section className="nmsa">

      <header className="nmsa-heading">
        <div>
          <h1>Sales Analytics</h1>
          <p>Track sales, orders and customer performance.</p>
        </div>
        <span>BDT · Bangladesh Time</span>
      </header>

      <div className="nmsa-filters">

        <div className="nmsa-presets">
          {[
            [1,"Today"],
            [7,"Last 7 Days"],
            [30,"Last 30 Days"]
          ].map(([days,label])=>(
            <button
              type="button"
              key={days}
              className={preset===String(days)?"active":""}
              onClick={()=>selectPeriod(days)}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={applyRange}>

          <label>
            From
            <input
              type="date"
              required
              value={draft.from}
              max={draft.to}
              onChange={event=>setDraft(old=>({
                ...old,from:event.target.value
              }))}
            />
          </label>

          <label>
            To
            <input
              type="date"
              required
              value={draft.to}
              min={draft.from}
              max={dateOffset()}
              onChange={event=>setDraft(old=>({
                ...old,to:event.target.value
              }))}
            />
          </label>

          <button type="submit">Apply</button>

        </form>

      </div>

      {error && <div className="nmsa-error">{error}</div>}

      {loading && (
        <div className="nmsa-panel">Loading analytics...</div>
      )}

      {!loading && data && (
        <>
          <p className="nmsa-note">
            Orders placed from {data.from} to {data.to}.
            Revenue includes paid, delivered orders in this period.
          </p>

          <div className="nmsa-grid">

            {cards.map(([label,value,Icon])=>(
              <article className="nmsa-card" key={label}>
                <div className="nmsa-icon">
                  <Icon size={20}/>
                </div>
                <span>{label}</span>
                <strong>{value}</strong>
              </article>
            ))}

          </div>

          <section className="nmsa-panel">
            <h2>Daily Revenue</h2>
            <p>Received order totals by order placement date</p>

            <div className="nmsa-chart-scroll">
              <div className="nmsa-chart">

                {data.daily.map(day=>(
                  <div
                    className="nmsa-chart-item"
                    key={day.date}
                    title={
                      day.date+" — "+
                      money(day.revenueMinor)+
                      " · "+day.orders+" orders"
                    }
                  >
                    <span className="nmsa-chart-value">
                      {day.revenueMinor
                        ? money(day.revenueMinor)
                        : ""}
                    </span>

                    <div className="nmsa-bar-track">
                      <div
                        className="nmsa-bar"
                        style={{
                          height:
                            `${day.revenueMinor/maxRevenue*100}%`
                        }}
                      />
                    </div>

                    <small>{day.date.slice(5)}</small>

                  </div>
                ))}

              </div>
            </div>

            {!stats.revenueMinor && (
              <p>No paid, delivered sales recorded for this period.</p>
            )}

          </section>

          <div className="nmsa-columns">

            <section className="nmsa-panel">
              <h2>Order Status</h2>

              {Object.entries(data.statusBreakdown).map(
                ([status,count])=>(
                  <div className="nmsa-status" key={status}>
                    <div>
                      <span>{labels[status] || status}</span>
                      <strong>{number(count)}</strong>
                    </div>

                    <div className="nmsa-progress">
                      <div
                        className={status}
                        style={{
                          width:
                            `${stats.orders
                              ? count/stats.orders*100
                              : 0}%`
                        }}
                      />
                    </div>
                  </div>
                )
              )}
            </section>

            <section className="nmsa-panel">
              <h2>Top Selling Products</h2>
              <p>Ranked by paid, delivered unit sales</p>

              <div className="nmsa-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Units</th>
                      <th>Sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topProducts.map(product=>(
                      <tr key={product._id}>
                        <td>{product.name}</td>
                        <td>{number(product.quantity)}</td>
                        <td>{money(product.revenueMinor)}</td>
                      </tr>
                    ))}

                    {!data.topProducts.length && (
                      <tr>
                        <td colSpan={3}>No completed product sales</td>
                      </tr>
                    )}

                  </tbody>
                </table>
              </div>
            </section>

          </div>

          <p className="nmsa-note">
            Repeat customers placed at least two non-cancelled
            orders within the selected period.
          </p>

        </>
      )}

    </section>
  );

}
