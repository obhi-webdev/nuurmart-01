import {useEffect,useRef,useState} from "react";
import axios from "axios";
import {Star,ShieldCheck} from "lucide-react";

import "../styles/reviews.css";

const api = axios.create({
  baseURL:"/api/store/reviews",
  timeout:15000
});

const initialForm = {
  orderNumber:"",
  phone:"",
  rating:5,
  comment:""
};

export default function ProductReviews({productId}) {

  const [data,setData] = useState(null);
  const [page,setPage] = useState(1);
  const [loading,setLoading] = useState(true);
  const [loadError,setLoadError] = useState("");
  const [reload,setReload] = useState(0);
  const [form,setForm] = useState(initialForm);
  const [submitting,setSubmitting] = useState(false);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const [opened,setOpened] = useState(false);

  const busy = useRef(false);

  useEffect(()=>{

    const controller = new AbortController();

    setLoading(true);
    setLoadError("");

    api.get("/products/"+productId,{
      params:{page},
      signal:controller.signal
    })
      .then(response=>{
        if (!controller.signal.aborted) {
          setData(response.data);
        }
      })
      .catch(()=>{
        if (!controller.signal.aborted) {
          setLoadError("Unable to load reviews.");
        }
      })
      .finally(()=>{
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return ()=>controller.abort();

  },[productId,page,reload]);

  function change(key,value) {
    setForm(old=>({...old,[key]:value}));
  }

  async function submit(event) {

    event.preventDefault();

    if (busy.current) return;

    busy.current = true;

    setSubmitting(true);
    setMessage("");
    setError("");

    try {

      const response = await api.post("/submit",{
        productId,
        ...form
      });

      setMessage(response.data.message);
      setForm(initialForm);
      setOpened(false);

    } catch(error) {

      setError(
        error.response?.data?.message ||
        "Unable to submit review. Please try again."
      );

    } finally {

      busy.current = false;
      setSubmitting(false);

    }
  }

  return (
    <section className="rv-section">

      <div className="rv-heading">
        <div>
          <h2>Customer Reviews</h2>
          <p>Feedback from verified Nuurmart buyers.</p>
        </div>

        <button
          className="primary-button"
          type="button"
          onClick={()=>setOpened(v=>!v)}
        >
          {opened ? "Close" : "Write a Review"}
        </button>
      </div>

      {message && (
        <p className="rv-success" role="status">
          {message}
        </p>
      )}

      {opened && (
        <form className="rv-form" onSubmit={submit}>

          <h3>Verify your purchase</h3>

          <p>
            Enter the order number and phone used
            for your delivered purchase.
          </p>

          <div className="rv-form-grid">

            <label>
              Order Number
              <input
                required
                maxLength={27}
                placeholder="NM-..."
                value={form.orderNumber}
                onChange={e=>change("orderNumber",e.target.value)}
              />
            </label>

            <label>
              Phone Number
              <input
                required
                type="tel"
                maxLength={14}
                placeholder="01XXXXXXXXX"
                value={form.phone}
                onChange={e=>change("phone",e.target.value)}
              />
            </label>

          </div>

          <fieldset className="rv-rating-field">
            <legend>Your rating</legend>

            <div className="rv-stars">

              {[1,2,3,4,5].map(value=>(
                <button
                  key={value}
                  type="button"
                  aria-label={value+" stars"}
                  aria-pressed={form.rating===value}
                  onClick={()=>change("rating",value)}
                >
                  <Star
                    size={29}
                    fill={value<=form.rating?"#f59e0b":"none"}
                    color="#f59e0b"
                  />
                </button>
              ))}

            </div>
          </fieldset>

          <label>
            Your Review

            <textarea
              required
              minLength={10}
              maxLength={1000}
              rows={5}
              placeholder="Share your experience with this product..."
              value={form.comment}
              onChange={e=>change("comment",e.target.value)}
            />

          </label>

          <small>
            Your approved rating and comment will be public
            under Verified Buyer. Do not include personal
            or contact information in your review.
          </small>

          {error && (
            <p className="rv-error" role="alert">{error}</p>
          )}

          <button
            type="submit"
            className="primary-button"
            disabled={submitting}
          >
            {submitting?"Submitting...":"Submit Review"}
          </button>

        </form>
      )}

      {loading ? (
        <p>Loading reviews...</p>
      ) : loadError ? (
        <div role="alert">
          <p>{loadError}</p>
          <button
            type="button"
            className="outline-button"
            onClick={()=>setReload(v=>v+1)}
          >Retry</button>
        </div>
      ) : !data?.count ? (
        <div className="rv-empty">
          <Star size={36}/>
          <h3>No reviews yet</h3>
          <p>Be the first verified buyer to review this product.</p>
        </div>
      ) : (
        <>

          <div className="rv-summary">

            <div className="rv-score">
              <strong>{data.average.toFixed(1)}</strong>
              <span>out of 5</span>
              <p>{data.count} verified reviews</p>
            </div>

            <div className="rv-bars">

              {[5,4,3,2,1].map(rating=>{

                const count = data.distribution.find(
                  item=>item._id===rating
                )?.count || 0;

                return (
                  <div className="rv-bar-row" key={rating}>
                    <span>{rating} ★</span>
                    <div className="rv-bar">
                      <div style={{
                        width:(count/data.count*100)+"%"
                      }}/>
                    </div>
                    <span>{count}</span>
                  </div>
                );
              })}

            </div>

          </div>

          {data.reviews.map((review,index)=>(
            <article
              className="rv-review"
              key={review.createdAt+"-"+index}
            >

              <div className="rv-review-header">

                <span className="rv-verified">
                  <ShieldCheck size={18}/>
                  Verified Buyer
                </span>

                <small>
                  {new Date(review.createdAt).toLocaleDateString("en-BD",{
                    timeZone:"Asia/Dhaka"
                  })}
                </small>

              </div>

              <div className="rv-stars" aria-label={review.rating+" out of 5 stars"}>

                {[1,2,3,4,5].map(value=>(
                  <Star
                    key={value}
                    size={17}
                    color="#f59e0b"
                    fill={value<=review.rating?"#f59e0b":"none"}
                  />
                ))}

              </div>

              <p>{review.comment}</p>

            </article>
          ))}

          <div className="rv-pagination">

            <button
              type="button"
              disabled={page<=1}
              onClick={()=>setPage(v=>v-1)}
            >Previous</button>

            <span>{page} / {data.pages}</span>

            <button
              type="button"
              disabled={page>=data.pages}
              onClick={()=>setPage(v=>v+1)}
            >Next</button>

          </div>

        </>
      )}

    </section>
  );
}
