import MetaCapiSettings from "./components/MetaCapiSettings";
import {useEffect,useState} from "react";
import {
  Save,Store,Palette,Phone,
  Truck,Search,ExternalLink
} from "lucide-react";

import {adminApi} from "../services/admin";
import ImageUploader from "./components/ImageUploader";

import "../styles/image-upload.css";
import "../styles/website-settings.css";

const defaults = {
  websiteName:"Nuurmart",
  logo:"",
  footerLogo:"",
  favicon:"",
  primaryColor:"#FF851B",
  navigationColor:"#062321",
  backgroundColor:"#F9F7F2",
  phone:"",
  email:"",
  address:"",
  facebook:"",
  instagram:"",
  whatsapp:"",
  currency:"BDT",
  insideDhakaCharge:80,
  outsideDhakaCharge:130,
  cashOnDelivery:true,
  metaPixelId:"",
  metaPixelEnabled:false,
  seoTitle:"",
  seoDescription:""
};

function normalize(data) {

  return Object.fromEntries(
    Object.entries(defaults).map(([key,value]) => [
      key,data?.[key] ?? value
    ])
  );

}

export default function WebsiteSettings({
  initialTab="branding"
}) {

  const [form,setForm] = useState(defaults);
  const [tab,setTab] = useState(initialTab);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [loaded,setLoaded] = useState(false);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");

  function change(key,value) {

    setForm(old => ({
      ...old,
      [key]:value
    }));

    setMessage("");
  }

  useEffect(() => {

    let active = true;

    adminApi.get("/settings")
      .then(({data}) => {
        if (active) {
          setForm(normalize(data.settings));
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setError("Unable to load website settings. Reload and try again.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };

  },[]);

  async function save(event) {

    event.preventDefault();

    if (!loaded || saving) return;

    setSaving(true);
    setMessage("");
    setError("");

    try {

      if (
        form.metaPixelEnabled &&
        !/^[0-9]{5,25}$/.test(form.metaPixelId.trim())
      ) {
        setError("Enter a valid Meta Pixel ID");
        return;
      }

      const payload = {
        ...form,
        insideDhakaCharge:Number(form.insideDhakaCharge),
        outsideDhakaCharge:Number(form.outsideDhakaCharge)
      };

      const {data} = await adminApi.put(
        "/settings",
        payload
      );

      setForm(normalize(data.settings));
      setMessage("Website settings saved successfully.");

    } catch(err) {

      const details = err.response?.data?.errors;

      setError(
        details?.length
          ? details.map(item =>
              `${item.field}: ${item.message}`
            ).join(" | ")
          : err.response?.data?.message ||
            "Unable to save website settings."
      );

    } finally {
      setSaving(false);
    }
  }

  function field(label,key,type="text") {

    return (
      <label className="ws-field">
        <span>{label}</span>

        <input
          type={type}
          value={form[key]}
          required={
            key === "websiteName" ||
            type === "number"
          }
          min={type === "number" ? 0 : undefined}
          max={type === "number" ? 100000 : undefined}
          onChange={e=>change(key,e.target.value)}
        />
      </label>
    );

  }

  function imageField(label,key) {

    return (
      <div className="ws-field">
        <strong>{label}</strong>

        <ImageUploader
          value={form[key]}
          folder="branding"
          onChange={url=>change(key,url)}
        />

        <input
          aria-label={label+" URL"}
          type="url"
          placeholder="Image URL"
          value={form[key]}
          onChange={e=>change(key,e.target.value)}
        />
      </div>
    );

  }

  const tabs = [
    ["branding","Branding",Store],
    ["theme","Theme",Palette],
    ["contact","Contact & Social",Phone],
    ["delivery","Delivery",Truck],
    ["marketing","Marketing & Tracking",Search],
    ["seo","SEO",Search]
  ];

  if (loading) {
    return <div className="nm-panel">Loading settings...</div>;
  }

  return (
    <form onSubmit={save} className="ws-page">

      <div className="ws-heading">
        <div>
          <h1>Website Settings</h1>
          <p>Customize your Nuurmart storefront.</p>
        </div>

        <div className="ws-actions">
          <a href="/" target="_blank" rel="noreferrer">
            <ExternalLink size={16}/>
            View Store
          </a>

          <button
            type="submit"
            disabled={saving || !loaded}
            className="ws-save"
          >
            <Save size={17}/>
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>

      {message && (
        <div className="ws-success" role="status">
          {message}
        </div>
      )}

      {error && (
        <div className="ws-error" role="alert">
          {error}
        </div>
      )}

      <div className="ws-tabs">
        {tabs.map(([key,label,Icon])=>(
          <button
            key={key}
            type="button"
            className={tab===key ? "active" : ""}
            onClick={()=>setTab(key)}
          >
            <Icon size={17}/>
            {label}
          </button>
        ))}
      </div>

      <fieldset disabled={saving || !loaded}
        className="ws-fieldset"
      >

        {tab==="branding" && (
          <section className="ws-panel">

            <h2>Website Identity</h2>
            <p>Manage your name and brand assets.</p>

            {field("Website Name","websiteName")}

            <div className="ws-grid">
              {imageField("Website Logo","logo")}
              {imageField("Footer Logo","footerLogo")}
              {imageField("Website Favicon","favicon")}
            </div>

          </section>
        )}

        {tab==="theme" && (
          <section className="ws-panel">

            <h2>Website Theme</h2>
            <p>Customize your storefront colors.</p>

            <div className="ws-grid">

              {[
                ["Primary Color","primaryColor"],
                ["Navigation Color","navigationColor"],
                ["Background Color","backgroundColor"]
              ].map(([label,key])=>(
                <label className="ws-field" key={key}>
                  <span>{label}</span>

                  <div className="ws-color">
                    <input
                      type="color"
                      value={form[key]}
                      onChange={e=>change(key,e.target.value)}
                    />

                    <strong>{form[key].toUpperCase()}</strong>
                  </div>
                </label>
              ))}

            </div>

            <div className="ws-theme-preview"
              style={{background:form.backgroundColor}}
            >
              <div style={{
                background:form.navigationColor,
                color:"#ffffff",
                padding:"15px"
              }}>
                {form.websiteName} — Home | Shop | Offers
              </div>

              <div className="ws-theme-content">
                <h2>Discover our collection</h2>

                <span style={{
                  background:form.primaryColor,
                  color:"#fff",
                  padding:"12px 20px",
                  borderRadius:6
                }}>
                  Shop Now
                </span>
              </div>
            </div>

          </section>
        )}

        {tab==="contact" && (
          <section className="ws-panel">

            <h2>Contact Information</h2>

            <div className="ws-grid">
              {field("Phone Number","phone","tel")}
              {field("Email Address","email","email")}
              {field("WhatsApp Number or URL","whatsapp")}
            </div>

            <label className="ws-field">
              <span>Business Address</span>

              <textarea
                rows={4}
                value={form.address}
                onChange={e=>change("address",e.target.value)}
              />
            </label>

            <h2>Social Media</h2>

            <div className="ws-grid">
              {field("Facebook URL","facebook","url")}
              {field("Instagram URL","instagram","url")}
            </div>

          </section>
        )}

        {tab==="delivery" && (
          <section className="ws-panel">

            <h2>Delivery Settings</h2>

            <div className="ws-grid">

              {field(
                "Inside Dhaka Delivery Charge (BDT)",
                "insideDhakaCharge",
                "number"
              )}

              {field(
                "Outside Dhaka Delivery Charge (BDT)",
                "outsideDhakaCharge",
                "number"
              )}

            </div>

            <label className="ws-toggle">
              <div>
                <strong>Cash on Delivery</strong>
                <p>Allow customers to pay upon delivery.</p>
              </div>

              <input
                type="checkbox"
                checked={form.cashOnDelivery}
                onChange={e=>change(
                  "cashOnDelivery",e.target.checked
                )}
              />
            </label>

            <label className="ws-field">
              <span>Store Currency</span>
              <input value="BDT — Bangladeshi Taka" readOnly/>
            </label>

          </section>
        )}

        {tab==="marketing" && (
          <section className="ws-panel">

            <h2>Meta Pixel Integration</h2>

            {field("Meta Pixel ID","metaPixelId")}

            <label className="ws-toggle">
              <div>
                <strong>Enable Meta Pixel</strong>
                <p>Track consenting website visitors.</p>
              </div>

              <input
                type="checkbox"
                checked={form.metaPixelEnabled}
                onChange={e=>change(
                  "metaPixelEnabled",e.target.checked
                )}
              />
            </label>

            <MetaCapiSettings
              pixelId={form.metaPixelId}
              pixelEnabled={form.metaPixelEnabled}
            />

            <h2>Supported Events</h2>

            <div style={{
              display:"grid",
              gap:12
            }}>
              {[
                ["PageView",true],
                ["AddToCart",true],
                ["AddToWishlist",true],
                ["Search",true],
                ["ViewContent",false],
                ["InitiateCheckout",false],
                ["Purchase",false]
              ].map(([name,ready])=>(
                <div key={name} style={{
                  display:"flex",
                  justifyContent:"space-between",
                  padding:"12px",
                  background:"#f7f8fa",
                  borderRadius:6
                }}>
                  <strong>{name}</strong>
                  <span style={{
                    color:ready?"#168447":"#888"
                  }}>
                    {ready?"Supported":"Pending"}
                  </span>
                </div>
              ))}
            </div>

            <a
              href="https://business.facebook.com/events_manager2/"
              target="_blank"
              rel="noreferrer"
            >
              Open Meta Events Manager
            </a>

          </section>
        )}

        {tab==="seo" && (
          <section className="ws-panel">

            <h2>Search Engine Optimization</h2>

            {field("Website Meta Title","seoTitle")}

            <label className="ws-field">
              <span>Meta Description</span>

              <textarea
                rows={5}
                maxLength={500}
                value={form.seoDescription}
                onChange={e=>change(
                  "seoDescription",e.target.value
                )}
              />

              <small>{form.seoDescription.length}/500</small>
            </label>

            <div className="ws-seo-preview">
              <small>nuurmart.com</small>

              <h3>
                {form.seoTitle || form.websiteName}
              </h3>

              <p>
                {form.seoDescription ||
                  "Discover our collection."}
              </p>
            </div>

          </section>
        )}

      </fieldset>

    </form>
  );

}
