import {useEffect,useRef,useState} from "react";

import {
  Search,
  Package,
  Truck,
  CheckCircle2,
  Clock,
  XCircle,
  ClipboardList,
  ShieldCheck,
  RefreshCw
} from "lucide-react";

import axios from "axios";
import "../styles/order-tracking.css";

const steps=[
  {
    status:"pending",
    title:"Order Placed",
    description:"Your order has been received.",
    Icon:ClipboardList
  },
  {
    status:"confirmed",
    title:"Order Confirmed",
    description:"Your order has been confirmed.",
    Icon:CheckCircle2
  },
  {
    status:"processing",
    title:"Processing",
    description:"Your order is being prepared.",
    Icon:Package
  },
  {
    status:"shipped",
    title:"Shipped",
    description:"Your order is on its way.",
    Icon:Truck
  },
  {
    status:"delivered",
    title:"Delivered",
    description:"Your order has been delivered.",
    Icon:CheckCircle2
  }
];

function formatDate(value){

  if(!value) return "";

  const date=new Date(value);

  if(!Number.isFinite(date.getTime())) return "";

  return date.toLocaleString("en-GB",{
    timeZone:"Asia/Dhaka",
    day:"numeric",
    month:"short",
    year:"numeric",
    hour:"numeric",
    minute:"2-digit",
    hour12:true
  });
}

export default function TrackOrder(){

  const [orderNumber,setOrderNumber]=useState("");
  const [phone,setPhone]=useState("");
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const [order,setOrder]=useState(null);

  const controller=useRef(null);
  const locked=useRef(false);

  useEffect(()=>{
    return ()=>controller.current?.abort();
  },[]);

  async function lookup(event){

    event?.preventDefault();

    if(locked.current) return;

    locked.current=true;

    setLoading(true);
    setError("");
    setOrder(null);

    const abort=new AbortController();

    controller.current=abort;

    try{

      const {data}=await axios.post(
        "/api/store/orders/track",
        {
          orderNumber:orderNumber.trim(),
          phone:phone.trim()
        },
        {
          signal:abort.signal,
          timeout:15000
        }
      );

      if(!abort.signal.aborted){
        setOrder(data.order);
      }

    }catch(err){

      if(!abort.signal.aborted){

        setError(
          err.response?.data?.message ||
          "Unable to check your order. Please try again."
        );

      }

    }finally{

      locked.current=false;

      if(!abort.signal.aborted){
        setLoading(false);
      }

    }
  }

  const cancelled=order?.status==="cancelled";

  const currentIndex=steps.findIndex(
    step=>step.status===order?.status
  );

  const reached=new Set(
    (order?.history || []).map(item=>item.status)
  );

  return (

    <main className="site-container nmt-track-page">

      <div className="nmt-heading">

        <div className="nmt-heading-icon">
          <Truck size={34}/>
        </div>

        <h1>Track Your Order</h1>

        <p>
          Enter your order number and mobile number to
          view your latest order status.
        </p>

      </div>

      <section className="nmt-track-card">

        <form onSubmit={lookup} className="nmt-track-form">

          <label>
            Order Number

            <input
              required
              value={orderNumber}
              disabled={loading}
              autoComplete="off"
              spellCheck={false}
              maxLength={40}
              placeholder="NM-..."
              onChange={event=>{
                setOrderNumber(event.target.value);
                setOrder(null);
                setError("");
              }}
            />
          </label>

          <label>
            Mobile Number

            <input
              required
              type="tel"
              autoComplete="tel"
              maxLength={25}
              disabled={loading}
              placeholder="01XXXXXXXXX"
              value={phone}
              onChange={event=>{
                setPhone(event.target.value);
                setOrder(null);
                setError("");
              }}
            />
          </label>

          <button
            className="primary-button nmt-track-button"
            type="submit"
            disabled={loading}
          >
            <Search size={19}/>
            {loading?"Checking order...":"Track Order"}
          </button>

          {error && (
            <div className="nmt-error" role="alert">
              {error}
            </div>
          )}

          <div className="nmt-privacy">
            <ShieldCheck size={17}/>
            Your order information is kept private.
          </div>

        </form>

      </section>

      {order && (

        <section className="nmt-track-card nmt-result">

          <header className="nmt-result-heading">

            <div>
              <small>Order Number</small>
              <h2>{order.orderNumber}</h2>
              <p>Placed {formatDate(order.placedAt)}</p>
            </div>

            <span className={
              "nmt-status-badge "+
              (cancelled?"cancelled":"")
            }>
              {order.status}
            </span>

          </header>

          <div className="nmt-payment">

            <span>Payment Status</span>

            <strong>
              {order.paymentStatus==="paid"
                ?"Paid"
                :"Unpaid"}
            </strong>

          </div>

          <h3>Order Progress</h3>

          {cancelled && (
            <div className="nmt-cancelled">

              <XCircle size={25}/>

              <div>
                <strong>Order Cancelled</strong>
                <p>
                  This order is no longer being processed.
                </p>
                <small>
                  {formatDate(
                    order.history?.find(
                      item=>item.status==="cancelled"
                    )?.date
                  )}
                </small>
              </div>

            </div>
          )}

          <div className="nmt-timeline">

            {steps.map(({status,title,description,Icon},index)=>{

              const complete=cancelled
                ? status==="pending" || reached.has(status)
                : index<currentIndex ||
                  (status==="delivered" &&
                    order.status==="delivered");

              const active=!cancelled &&
                index===currentIndex &&
                order.status!=="delivered";

              const recordedDate=status==="pending"
                ? order.placedAt
                : order.history?.find(
                    item=>item.status===status
                  )?.date;

              return (

                <div
                  key={status}
                  className={
                    "nmt-step "+
                    (complete?"complete":active?"active":"waiting")
                  }
                >

                  <div className="nmt-step-icon">
                    {complete
                      ? <CheckCircle2 size={23}/>
                      : active
                        ? <Clock size={23}/>
                        : <Icon size={23}/>
                    }
                  </div>

                  <div className="nmt-step-body">

                    <strong>{title}</strong>

                    <p>
                      {complete || active
                        ? description
                        : "Not reached yet"}
                    </p>

                    {(complete || active) && recordedDate && (
                      <small>{formatDate(recordedDate)}</small>
                    )}

                  </div>

                </div>

              );

            })}

          </div>

          <button
            type="button"
            className="outline-button nmt-refresh"
            disabled={loading}
            onClick={()=>lookup()}
          >
            <RefreshCw size={17}/>
            Refresh Status
          </button>

        </section>

      )}

      <a href="/" className="nmt-back">
        Continue Shopping
      </a>

    </main>

  );

}
