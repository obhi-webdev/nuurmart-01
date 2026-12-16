import {useEffect,useState,useRef} from "react";

import {
  Plus,Image,Monitor,Smartphone,
  Pencil,Trash2,GripVertical,
  RefreshCw,Save,X,ExternalLink
} from "lucide-react";

import {adminApi} from "../services/admin";
import ImageUploader from "./components/ImageUploader";

import "../styles/image-upload.css";
import "../styles/banner-admin.css";

const groups = [
  ["hero","Main Hero Slider"],
  ["hero-side","Side Hero Banner"],
  ["promotional","Promotional Banners"]
];

const defaults = {
  title:"",
  desktopImage:"",
  mobileImage:"",
  position:"hero",
  link:"",
  sortOrder:10,
  isActive:false
};

function normalize(item) {

  return Object.fromEntries(
    Object.entries(defaults).map(
      ([key,value])=>[
        key,item?.[key] ?? value
      ]
    )
  );

}

export default function BannerManager() {

  const [items,setItems] = useState([]);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);

  const [form,setForm] = useState(null);
  const [editing,setEditing] = useState(null);

  const [preview,setPreview] = useState("desktop");

  const [uploading,setUploading] = useState({});

  const [error,setError] = useState("");
  const [message,setMessage] = useState("");

  const dragId = useRef(null);

  const hasUpload = Object.values(uploading)
    .some(Boolean);

  function change(key,value) {

    setForm(old=>old ? {
      ...old,[key]:value
    } : old);

  }

  async function load() {

    setLoading(true);

    try {

      const {data} = await adminApi.get("/banners");

      setItems(data.items || []);

    } catch(err) {

      setError(
        err.response?.data?.message ||
        "Unable to load banners"
      );

    } finally {
      setLoading(false);
    }

  }

  useEffect(()=>{
    load();
  },[]);

  function open(item=null,position="hero") {

    setError("");
    setMessage("");
    setPreview("desktop");
    setUploading({});

    setEditing(item?._id || null);

    setForm(
      item
        ? normalize(item)
        : {
            ...defaults,
            position,
            sortOrder:Math.max(
              0,
              ...items
                .filter(b=>b.position===position)
                .map(b=>b.sortOrder)
            )+10
          }
    );

  }

  function close() {

    if (busy || hasUpload) return;

    setForm(null);
    setEditing(null);

  }

  async function save(event) {

    event.preventDefault();

    if (busy || hasUpload) return;

    if (!form.desktopImage) {

      setError("Upload a desktop banner first");
      return;

    }

    setBusy(true);
    setError("");
    setMessage("");

    try {

      const payload = {
        ...form,
        sortOrder:Number(form.sortOrder)
      };

      if (editing) {

        await adminApi.put(
          "/banners/"+editing,
          payload
        );

      } else {

        await adminApi.post(
          "/banners",
          payload
        );

      }

      setForm(null);
      setEditing(null);

      await load();

      setMessage("Banner saved successfully.");

    } catch(err) {

      setError(

        err.response?.data?.errors
          ?.map(e=>`${e.field}: ${e.message}`)
          .join(" | ")

        || err.response?.data?.message

        || "Unable to save banner"

      );

    } finally {
      setBusy(false);
    }

  }

  async function toggle(item) {

    if (busy) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {

      await adminApi.patch(
        `/banners/${item._id}/status`,
        {isActive:!item.isActive}
      );

      await load();

      setMessage(
        item.isActive
          ? "Banner unpublished."
          : "Banner published."
      );

    } catch(err) {

      setError(
        err.response?.data?.message ||
        "Unable to update banner"
      );

    } finally {
      setBusy(false);
    }

  }

  async function remove(item) {

    if (
      busy ||
      !window.confirm(
        `Delete "${item.title}"?`
      )
    ) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {

      await adminApi.delete(
        "/banners/"+item._id
      );

      await load();

      setMessage("Banner deleted.");

    } catch(err) {

      setError(
        err.response?.data?.message ||
        "Unable to delete banner"
      );

    } finally {
      setBusy(false);
    }

  }

  async function reorder(sourceId,targetId,position) {

    if (
      busy ||
      loading ||
      form ||
      !sourceId ||
      sourceId===targetId
    ) return;

    const ids = items
      .filter(item=>item.position===position)
      .map(item=>item._id);

    const from = ids.indexOf(sourceId);
    const to = ids.indexOf(targetId);

    if (from<0 || to<0) return;

    ids.splice(from,1);
    ids.splice(to,0,sourceId);

    setBusy(true);
    setError("");
    setMessage("");

    try {

      await adminApi.put("/banners/order",{
        position,ids
      });

      await load();

      setMessage("Banner order updated.");

    } catch(err) {

      setError(
        err.response?.data?.message ||
        "Unable to reorder banners"
      );

    } finally {
      setBusy(false);
    }

  }

  function imageField(label,key) {

    return (
      <div className="bm-field">

        <strong>{label}</strong>

        <ImageUploader
          value={form[key]}
          folder="banners"
          onChange={url=>change(key,url)}
          onUploadingChange={value=>
            setUploading(old=>({
              ...old,[key]:value
            }))
          }
        />

        <input
          type="url"
          placeholder="Image URL"
          aria-label={label+" URL"}
          value={form[key]}
          onChange={e=>change(key,e.target.value)}
        />

      </div>
    );

  }

  return (

    <div className="bm-page">

      <div className="bm-heading">

        <div>
          <h1>Banner Management</h1>
          <p>Manage your Nuurmart storefront promotions.</p>
        </div>

        <div className="bm-actions">

          <a href="/" target="_blank" rel="noreferrer">
            <ExternalLink size={16}/>
            View Store
          </a>

          <button
            type="button"
            onClick={load}
            disabled={busy || loading}
          >
            <RefreshCw size={16}/>
            Refresh
          </button>

          <button
            className="bm-primary"
            type="button"
            disabled={busy || loading || Boolean(form)}
            onClick={()=>open()}
          >
            <Plus size={18}/>
            Add Banner
          </button>

        </div>

      </div>

      {message && (
        <div className="bm-success" role="status">
          {message}
        </div>
      )}

      {error && (
        <div className="bm-error" role="alert">
          {error}
        </div>
      )}

      <div className="bm-stat-grid">

        {groups.map(([key,label])=>(

          <div className="bm-stat" key={key}>

            <Image size={24}/>

            <p>{label}</p>

            <h2>
              {items.filter(b=>b.position===key).length}
            </h2>

            <small>
              {items.filter(
                b=>b.position===key && b.isActive
              ).length} published
            </small>

          </div>

        ))}

      </div>

      {form && (

        <form className="bm-panel bm-editor"
          onSubmit={save}
        >

          <div className="bm-heading">

            <h2>
              {editing ? "Edit Banner" : "Create Banner"}
            </h2>

            <button
              type="button"
              disabled={busy || hasUpload}
              onClick={close}
              aria-label="Close banner editor"
            >
              <X size={20}/>
            </button>

          </div>

          <fieldset disabled={busy}
            className="bm-fieldset"
          >

            <div className="bm-grid">

              <label className="bm-field">

                <strong>Banner Title</strong>

                <input
                  required
                  maxLength={150}
                  value={form.title}
                  onChange={e=>change("title",e.target.value)}
                />

              </label>

              <label className="bm-field">

                <strong>Banner Position</strong>

                <select
                  value={form.position}
                  onChange={e=>change(
                    "position",e.target.value
                  )}
                >

                  {groups.map(([key,label])=>(
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}

                </select>

              </label>

              <label className="bm-field">

                <strong>Click Link</strong>

                <input
                  placeholder="/collections/honey"
                  value={form.link}
                  onChange={e=>change(
                    "link",e.target.value
                  )}
                />

              </label>

              <label className="bm-field">

                <strong>Sort Order</strong>

                <input
                  type="number"
                  required
                  min={0}
                  max={100000}
                  step={1}
                  value={form.sortOrder}
                  onChange={e=>change(
                    "sortOrder",e.target.value
                  )}
                />

              </label>

              {imageField("Desktop Banner","desktopImage")}

              {imageField("Mobile Banner (Optional)","mobileImage")}

            </div>

            <div className="bm-preview">

              <div className="bm-heading">

                <strong>Banner Preview</strong>

                <div className="bm-actions">

                  <button
                    type="button"
                    className={
                      preview==="desktop" ? "selected" : ""
                    }
                    onClick={()=>setPreview("desktop")}
                  >
                    <Monitor size={16}/> Desktop
                  </button>

                  <button
                    type="button"
                    className={
                      preview==="mobile" ? "selected" : ""
                    }
                    onClick={()=>setPreview("mobile")}
                  >
                    <Smartphone size={16}/> Mobile
                  </button>

                </div>

              </div>

              <div className={
                `bm-preview-image ${preview}`
              }>

                {form.desktopImage || form.mobileImage ? (

                  <img
                    src={
                      preview==="mobile"
                        ? form.mobileImage || form.desktopImage
                        : form.desktopImage || form.mobileImage
                    }
                    alt={form.title || "Banner preview"}
                  />

                ) : (

                  <span>No image uploaded</span>

                )}

              </div>

            </div>

            <label className="bm-publish">

              <input
                type="checkbox"
                checked={form.isActive}
                onChange={e=>change(
                  "isActive",e.target.checked
                )}
              />

              <div>
                <strong>Publish Banner</strong>
                <p>Display this banner on the customer website.</p>
              </div>

            </label>

            <div className="bm-actions">

              <button
                type="submit"
                className="bm-primary"
                disabled={busy || hasUpload}
              >
                <Save size={17}/>

                {hasUpload
                  ? "Uploading image..."
                  : busy
                    ? "Saving..."
                    : "Save Banner"}
              </button>

              <button
                type="button"
                onClick={close}
                disabled={busy || hasUpload}
              >
                Cancel
              </button>

            </div>

          </fieldset>

        </form>

      )}

      {loading ? (

        <div className="bm-panel">Loading banners...</div>

      ) : groups.map(([position,label])=>{

        const banners = items.filter(
          b=>b.position===position
        );

        return (

          <section className="bm-panel" key={position}>

            <div className="bm-heading">

              <div>
                <h2>{label}</h2>
                <p>{banners.length} banners</p>
              </div>

              <button
                type="button"
                disabled={busy || Boolean(form)}
                onClick={()=>open(null,position)}
              >
                <Plus size={16}/> Add Banner
              </button>

            </div>

            {!banners.length && (

              <div className="bm-empty">
                <Image size={35}/>
                <p>No banners added yet.</p>
              </div>

            )}

            {banners.map((item,index)=>(

              <article
                key={item._id}
                className="bm-card"
                draggable={!busy && !form}
                onDragStart={e=>{
                  dragId.current=item._id;
                  e.dataTransfer.effectAllowed="move";
                  e.dataTransfer.setData(
                    "text/plain",item._id
                  );
                }}
                onDragOver={e=>e.preventDefault()}
                onDrop={e=>{
                  e.preventDefault();
                  reorder(
                    dragId.current,
                    item._id,
                    position
                  );
                  dragId.current=null;
                }}
                onDragEnd={()=>{
                  dragId.current=null;
                }}
              >

                <GripVertical
                  className="bm-grip"
                  size={20}
                />

                <img
                  className="bm-thumb"
                  src={item.desktopImage}
                  alt={item.title}
                  draggable={false}
                />

                <div className="bm-info">

                  <strong>{item.title}</strong>

                  <small>Order: {item.sortOrder}</small>

                  <small>
                    {item.mobileImage
                      ? "Desktop & mobile"
                      : "Desktop image"}
                  </small>

                  <span className={
                    item.isActive
                      ? "bm-status published"
                      : "bm-status"
                  }>

                    {item.isActive
                      ? "Published"
                      : "Draft"}

                  </span>

                </div>

                <div className="bm-card-actions">

                  <button
                    type="button"
                    disabled={busy || Boolean(form) || index===0}
                    aria-label="Move banner up"
                    onClick={()=>reorder(
                      item._id,
                      banners[index-1]._id,
                      position
                    )}
                  >↑</button>

                  <button
                    type="button"
                    disabled={
                      busy || Boolean(form) ||
                      index===banners.length-1
                    }
                    aria-label="Move banner down"
                    onClick={()=>reorder(
                      item._id,
                      banners[index+1]._id,
                      position
                    )}
                  >↓</button>

                  <button
                    type="button"
                    disabled={busy || Boolean(form)}
                    onClick={()=>toggle(item)}
                  >
                    {item.isActive
                      ? "Unpublish"
                      : "Publish"}
                  </button>

                  <button
                    type="button"
                    disabled={busy || Boolean(form)}
                    onClick={()=>open(item)}
                    aria-label="Edit banner"
                  >
                    <Pencil size={16}/>
                  </button>

                  <button
                    type="button"
                    disabled={busy || Boolean(form)}
                    onClick={()=>remove(item)}
                    aria-label="Delete banner"
                    className="bm-delete"
                  >
                    <Trash2 size={16}/>
                  </button>

                </div>

              </article>

            ))}

          </section>

        );

      })}

    </div>

  );

}
