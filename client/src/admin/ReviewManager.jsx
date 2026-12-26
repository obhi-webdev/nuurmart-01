import {useEffect,useRef,useState} from "react";
import {Star,CheckCircle,XCircle} from "lucide-react";
import {adminApi} from "../services/admin";

import "../styles/reviews.css";

export default function ReviewManager() {

  const [status,setStatus] = useState("pending");
  const [rating,setRating] = useState("all");
  const [page,setPage] = useState(1);
  const [data,setData] = useState(null);
  const [loading,setLoading] = useState(true);
  const [reload,setReload] = useState(0);
  const [busy,setBusy] = useState("");
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");

  const lock = useRef(false);

  useEffect(()=>{

    const controller = new AbortController();

    setLoading(true);
    setError("");

    adminApi.get("/reviews",{
      params:{status,rating,page},
      signal:controller.signal
    }).then(response=>{

      if (!controller.signal.aborted) {
        setData(response.data);

        if (page > response.data.pages) {
          setPage(response.data.pages);
        }
      }

    }).catch(()=>{

      if (!controller.signal.aborted) {
        setError("Unable to load reviews.");
      }

    }).finally(()=>{

      if (!controller.signal.aborted) {
        setLoading(false);
      }

    });

    return ()=>controller.abort();

  },[status,rating,page,reload]);

  async function moderate(review,nextStatus) {

    if (lock.current) return;

    lock.current = true;

    setBusy(review._id);
    setError("");
    setMessage("");

    try {

      await adminApi.patch(
        "/reviews/"+review._id+"/status",
        {
          status:nextStatus,
          expectedStatus:review.status
        }
      );

      setMessage("Review "+nextStatus+" successfully.");

    } catch(error) {

      setError(
        error.response?.data?.message ||
        "Unable to update review."
      );

    } finally {

      lock.current = false;
      setBusy("");
      setReload(v=>v+1);

    }
  }

  function count(key) {
    return data?.summary?.find(
      item=>item._id===key
    )?.count || 0;
  }

  return (
    <section className="nm-panel rv-admin">

      <div className="nm-page-heading">
        <div>
          <h1>Product Reviews</h1>
          <p>Manage verified customer feedback.</p>
        </div>
      </div>

      <div className="rv-stats">

        {["pending","approved","rejected"].map(key=>(
          <button
            key={key}
            type="button"
            className={status===key?"selected":""}
            onClick={()=>{setStatus(key);setPage(1);}}
          >
            <span>{key}</span>
            <strong>{data ? count(key) : "—"}</strong>
          </button>
        ))}

      </div>

      <div className="rv-filters">

        <label>
          Status
          <select
            value={status}
            onChange={e=>{
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Reviews</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>

        <label>
          Rating
          <select
            value={rating}
            onChange={e=>{
              setRating(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Ratings</option>

            {[5,4,3,2,1].map(n=>(
              <option key={n} value={n}>{n} Stars</option>
            ))}

          </select>
        </label>

        <button
          type="button"
          onClick={()=>setReload(v=>v+1)}
          className="outline-button"
        >
          Refresh
        </button>

      </div>

      {error && (
        <p role="alert" className="rv-error">{error}</p>
      )}

      {message && (
        <p role="status" className="rv-success">{message}</p>
      )}

      {loading ? (
        <p>Loading reviews...</p>
      ) : data?.reviews?.length ? (
        <>

          {data.reviews.map(review=>(
            <article className="rv-admin-card" key={review._id}>

              <div className="rv-review-header">

                <strong>{review.productName}</strong>

                <span className={"rv-status "+review.status}>
                  {review.status}
                </span>

              </div>

              <div className="rv-stars">

                {[1,2,3,4,5].map(n=>(
                  <Star
                    key={n}
                    size={18}
                    color="#f59e0b"
                    fill={n<=review.rating?"#f59e0b":"none"}
                  />
                ))}

              </div>

              <p>{review.comment}</p>

              <small>
                Verified purchase · {new Date(review.createdAt)
                  .toLocaleDateString("en-BD",{
                    timeZone:"Asia/Dhaka"
                  })}
              </small>

              <div className="rv-admin-actions">

                {review.status!=="approved" && (
                  <button
                    type="button"
                    disabled={!!busy}
                    className="rv-approve"
                    onClick={()=>moderate(review,"approved")}
                  >
                    <CheckCircle size={17}/> Approve
                  </button>
                )}

                {review.status!=="rejected" && (
                  <button
                    type="button"
                    disabled={!!busy}
                    className="rv-reject"
                    onClick={()=>moderate(review,"rejected")}
                  >
                    <XCircle size={17}/> Reject / Hide
                  </button>
                )}

              </div>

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
      ) : !error && (
        <div className="rv-empty">
          <Star size={40}/>
          <h3>No matching reviews</h3>
        </div>
      )}

    </section>
  );
}
