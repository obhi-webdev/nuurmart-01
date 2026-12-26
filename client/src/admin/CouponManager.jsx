import {useEffect,useState} from "react";

import {
  TicketPercent,
  Plus,
  X,
  Search
} from "lucide-react";

import {adminApi} from "../services/admin";
import toast from "react-hot-toast";

import "../styles/coupons.css";

const empty={

  code:"",
  name:"",
  discountType:"percentage",
  percent:"10",
  amount:"",
  minimum:"0",
  maximum:"",
  usageLimit:"",
  expiresOn:"",
  isActive:true

};

const money=minor=>
  "৳"+(Number(minor || 0)/100).toLocaleString("en-BD");

function toMinor(value){

  if(!/^\d+(?:\.\d{1,2})?$/.test(String(value))){
    throw new Error("Enter a valid amount with up to 2 decimal places");
  }

  const amount=Math.round(Number(value)*100);

  if(!Number.isSafeInteger(amount)){
    throw new Error("Invalid amount");
  }

  return amount;

}

function couponStatus(coupon){

  if(!coupon.isActive) return "Inactive";

  const today=new Date(Date.now()+6*3600000)
    .toISOString().slice(0,10);

  if(coupon.expiresOn && today>coupon.expiresOn){

    return "Expired";

  }

  if(
    coupon.usageLimit!==null &&
    coupon.usageLimit!==undefined &&
    coupon.usedCount>=coupon.usageLimit
  ){

    return "Limit reached";

  }

  return "Active";
}

export default function CouponManager(){

  const [coupons,setCoupons]=useState([]);
  const [form,setForm]=useState(null);

  const [editing,setEditing]=useState(false);
  const [saving,setSaving]=useState(false);
  const [loading,setLoading]=useState(true);

  const [input,setInput]=useState("");
  const [search,setSearch]=useState("");

  const [page,setPage]=useState(1);
  const [pages,setPages]=useState(1);
  const [version,setVersion]=useState(0);

  const [error,setError]=useState("");
  const [formError,setFormError]=useState("");

  useEffect(()=>{

    const controller=new AbortController();

    setLoading(true);
    setError("");

    adminApi.get("/coupons",{
      params:{page,search},
      signal:controller.signal
    }).then(({data})=>{

      if(!controller.signal.aborted){

        setCoupons(data.coupons);
        setPages(data.pages);

      }

    }).catch(err=>{

      if(!controller.signal.aborted){

        setCoupons([]);

        setError(
          err.response?.data?.message ||
          "Unable to load coupons"
        );

      }

    }).finally(()=>{

      if(!controller.signal.aborted){
        setLoading(false);
      }

    });

    return ()=>controller.abort();

  },[page,search,version]);

  function change(key,value){

    setForm(old=>({...old,[key]:value}));

  }

  function create(){

    setEditing(false);
    setFormError("");
    setForm({...empty});

  }

  function edit(coupon){

    setEditing(true);
    setFormError("");

    setForm({

      code:coupon._id,
      name:coupon.name,

      discountType:coupon.discountType,

      percent:String(coupon.percent ?? 10),

      amount:coupon.amountMinor==null
        ? "" : String(coupon.amountMinor/100),

      minimum:String(
        coupon.minimumSubtotalMinor/100
      ),

      maximum:coupon.maxDiscountMinor==null
        ? "" : String(coupon.maxDiscountMinor/100),

      usageLimit:coupon.usageLimit==null
        ? "" : String(coupon.usageLimit),

      expiresOn:coupon.expiresOn || "",

      isActive:coupon.isActive

    });

  }

  async function save(event){

    event.preventDefault();

    if(saving) return;

    setSaving(true);
    setFormError("");

    try{

      const percentage=form.discountType==="percentage";

      const settings={

        name:form.name.trim(),

        discountType:form.discountType,

        percent:percentage
          ? Number(form.percent) : null,

        amountMinor:percentage
          ? null : toMinor(form.amount),

        minimumSubtotalMinor:toMinor(form.minimum),

        maxDiscountMinor:percentage && form.maximum
          ? toMinor(form.maximum) : null,

        usageLimit:form.usageLimit
          ? Number(form.usageLimit) : null,

        expiresOn:form.expiresOn || null,

        isActive:form.isActive

      };

      if(editing){

        await adminApi.patch(
          "/coupons/"+encodeURIComponent(form.code),
          settings
        );

      }else{

        await adminApi.post("/coupons",{

          code:form.code.trim().toUpperCase(),

          settings

        });

      }

      toast.success("Coupon saved");

      setForm(null);
      setPage(1);
      setVersion(old=>old+1);

    }catch(err){

      setFormError(
        err.response?.data?.message ||
        err.message ||
        "Unable to save coupon"
      );

    }finally{

      setSaving(false);

    }

  }

  return(

    <section className="nmcoupon">

      <header className="nmcoupon-heading">

        <div>
          <h1>Coupons & Offers</h1>
          <p>Create and manage discount codes.</p>
        </div>

        <button
          className="nm-primary-button"
          type="button"
          onClick={create}
        >
          <Plus size={17}/> Create Coupon
        </button>

      </header>

      <form
        className="nmcoupon-search"
        onSubmit={event=>{

          event.preventDefault();

          setSearch(input.trim());
          setPage(1);

        }}
      >

        <Search size={18}/>

        <input
          value={input}
          onChange={event=>setInput(event.target.value)}
          placeholder="Search coupon..."
          aria-label="Search coupons"
          maxLength={80}
        />

        <button type="submit">Search</button>

      </form>

      {error && (
        <div className="nmcoupon-error">{error}</div>
      )}

      <div className="nmcoupon-grid">

        {!loading && coupons.map(coupon=>{

          const status=couponStatus(coupon);

          return(

            <article
              className="nmcoupon-card"
              key={coupon._id}
            >

              <header>

                <div className="nmcoupon-icon">
                  <TicketPercent size={24}/>
                </div>

                <span className={
                  "nmcoupon-badge "+
                  (status==="Active"?"active":"")
                }>
                  {status}
                </span>

              </header>

              <h2>{coupon._id}</h2>

              <p>{coupon.name}</p>

              <strong className="nmcoupon-discount">

                {coupon.discountType==="percentage"
                  ? `${coupon.percent}% OFF`
                  : `${money(coupon.amountMinor)} OFF`}

              </strong>

              <dl>

                <div>
                  <dt>Minimum Order</dt>
                  <dd>{money(coupon.minimumSubtotalMinor)}</dd>
                </div>

                <div>
                  <dt>Maximum Discount</dt>
                  <dd>
                    {coupon.maxDiscountMinor==null
                      ?"—"
                      :money(coupon.maxDiscountMinor)}
                  </dd>
                </div>

                <div>
                  <dt>Usage</dt>
                  <dd>
                    {coupon.usedCount} / {coupon.usageLimit ?? "Unlimited"}
                  </dd>
                </div>

                <div>
                  <dt>Expiry</dt>
                  <dd>{coupon.expiresOn || "No expiry"}</dd>
                </div>

              </dl>

              <button
                type="button"
                className="nmcoupon-edit"
                onClick={()=>edit(coupon)}
              >
                Edit Coupon
              </button>

            </article>

          );

        })}

      </div>

      {(loading || !coupons.length) && (

        <div className="nmcoupon-empty">

          <TicketPercent size={42}/>

          <p>
            {loading
              ? "Loading coupons..."
              : error
                ? "Coupons unavailable"
                : "No coupons found"}
          </p>

        </div>

      )}

      <div className="nmcoupon-pagination">

        <button
          type="button"
          disabled={loading || page<=1}
          onClick={()=>setPage(old=>old-1)}
        >
          Previous
        </button>

        <span>{page} / {pages}</span>

        <button
          type="button"
          disabled={loading || page>=pages}
          onClick={()=>setPage(old=>old+1)}
        >
          Next
        </button>

      </div>

      {form && (

        <div
          className="nmcoupon-overlay"
          onClick={()=>!saving && setForm(null)}
        >

          <section
            className="nmcoupon-modal"
            role="dialog"
            aria-modal="true"
            aria-label={editing?"Edit coupon":"Create coupon"}
            onClick={event=>event.stopPropagation()}
          >

            <header className="nmcoupon-heading">

              <h2>{editing?"Edit Coupon":"Create Coupon"}</h2>

              <button
                type="button"
                disabled={saving}
                aria-label="Close"
                onClick={()=>setForm(null)}
              >
                <X size={20}/>
              </button>

            </header>

            <form className="nmcoupon-form" onSubmit={save}>

              <label>
                Coupon Code

                <input
                  required
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9_\\-]{3,32}"
                  disabled={editing}
                  value={form.code}
                  placeholder="WELCOME10"
                  onChange={event=>change(
                    "code",event.target.value.toUpperCase()
                  )}
                />
              </label>

              <label>
                Coupon Name

                <input
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="Welcome discount"
                  value={form.name}
                  onChange={event=>change("name",event.target.value)}
                />
              </label>

              <label>
                Discount Type

                <select
                  value={form.discountType}
                  onChange={event=>change(
                    "discountType",event.target.value
                  )}
                >
                  <option value="percentage">
                    Percentage Discount
                  </option>
                  <option value="fixed">
                    Fixed Amount
                  </option>
                </select>
              </label>

              {form.discountType==="percentage" ? (

                <>
                  <label>
                    Discount Percentage (%)
                    <input
                      required
                      type="number"
                      min="1"
                      max="100"
                      step="1"
                      value={form.percent}
                      onChange={event=>change(
                        "percent",event.target.value
                      )}
                    />
                  </label>

                  <label>
                    Maximum Discount (BDT)

                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={form.maximum}
                      placeholder="Optional"
                      onChange={event=>change(
                        "maximum",event.target.value
                      )}
                    />
                  </label>
                </>

              ) : (

                <label>
                  Discount Amount (BDT)

                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.amount}
                    onChange={event=>change(
                      "amount",event.target.value
                    )}
                  />
                </label>

              )}

              <label>
                Minimum Order (BDT)

                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.minimum}
                  onChange={event=>change(
                    "minimum",event.target.value
                  )}
                />
              </label>

              <label>
                Total Usage Limit

                <input
                  type="number"
                  min="1"
                  max="10000000"
                  step="1"
                  placeholder="Unlimited"
                  value={form.usageLimit}
                  onChange={event=>change(
                    "usageLimit",event.target.value
                  )}
                />
              </label>

              <label>
                Expiry Date

                <input
                  type="date"
                  value={form.expiresOn}
                  onChange={event=>change(
                    "expiresOn",event.target.value
                  )}
                />
              </label>

              <label className="nmcoupon-check">

                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={event=>change(
                    "isActive",event.target.checked
                  )}
                />

                Coupon Enabled

              </label>

              {formError && (

                <div className="nmcoupon-error">
                  {formError}
                </div>

              )}

              <button
                className="nmcoupon-save"
                type="submit"
                disabled={saving}
              >
                {saving?"Saving...":"Save Coupon"}
              </button>

            </form>

          </section>

        </div>

      )}

    </section>

  );

}
