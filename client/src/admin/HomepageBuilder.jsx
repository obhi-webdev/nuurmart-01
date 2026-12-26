import {useEffect,useRef,useState} from "react";
import {
  Plus,
  ArrowUp,
  ArrowDown,
  PanelsTopLeft
} from "lucide-react";

import {adminApi} from "../services/admin";
import ImageUploader from "./components/ImageUploader";
import "../styles/homepage-builder.css";

const empty = {
  title:"",
  type:"products",
  source:"featured",
  layout:"slider",
  products:[],
  category:null,
  bannerImage:"",
  viewAllLink:"",
  productLimit:10,
  sortOrder:0,
  isActive:true
};

export default function HomepageBuilder() {

  const [sections,setSections] = useState([]);
  const [form,setForm] = useState(null);
  const [editing,setEditing] = useState(null);
  const [options,setOptions] = useState([]);
  const [names,setNames] = useState({});
  const [search,setSearch] = useState("");
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [uploading,setUploading] = useState(false);
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");
  const lock = useRef(false);

  async function load() {

    setLoading(true);

    try {

      const {data} = await adminApi.get("/homepage-sections");

      setSections(data.sections);

    } catch(error) {

      setError(
        error.response?.data?.message ||
        "Unable to load sections"
      );

    } finally {
      setLoading(false);
    }

  }

  useEffect(()=>{
    load();
  },[]);

  const resource = form?.type==="products"
    ? form.source==="category"
      ? "categories"
      : form.source==="manual"
        ? "products"
        : ""
    : "";

  useEffect(()=>{

    if(!resource) {
      setOptions([]);
      return;
    }

    const controller = new AbortController();

    setOptions([]);

    adminApi.get("/catalog/"+resource,{
      params:{limit:100,search},
      signal:controller.signal
    }).then(({data})=>{

      if(controller.signal.aborted) return;

      const items = data.items.filter(
        item=>item.isActive===true
      );

      setOptions(items);

      setNames(old=>({
        ...old,
        ...Object.fromEntries(
          items.map(item=>[item._id,item.name])
        )
      }));

    }).catch(()=>{

      if(!controller.signal.aborted) {
        setError("Unable to load catalog choices");
      }

    });

    return ()=>controller.abort();

  },[resource,search]);

  function change(key,value) {

    setForm(old=>({...old,[key]:value}));

  }

  function startNew() {

    setEditing(null);
    setSearch("");
    setError("");
    setMessage("");

    setForm({
      ...empty,
      sortOrder:sections.length
        ? Math.min(
            10000,
            Math.max(...sections.map(s=>s.sortOrder||0))+10
          )
        : 0
    });

  }

  function edit(section) {

    const products = (section.products||[]).map(
      item=>String(item._id||item)
    );

    setNames(old=>({
      ...old,
      ...Object.fromEntries(
        (section.products||[]).map(item=>[
          String(item._id||item),
          item.name||String(item)
        ])
      ),
      ...(section.category?._id ? {
        [section.category._id]:section.category.name
      } : {})
    }));

    setEditing(section._id);
    setSearch("");
    setError("");

    setForm({
      ...empty,
      title:section.title,
      type:section.type,

      source:section.source || (
        products.length?"manual":"category"
      ),

      layout:section.type==="banner"
        ?"banner"
        : ["slider","grid","horizontal"].includes(section.layout)
          ? section.layout
          : "slider",

      products,

      category:section.category
        ? String(section.category._id||section.category)
        : null,

      bannerImage:section.bannerImage||"",
      viewAllLink:section.viewAllLink||"",
      productLimit:section.productLimit||10,
      sortOrder:section.sortOrder||0,
      isActive:section.isActive===true
    });

  }

  async function action(callback,success) {

    if(lock.current || uploading) return;

    lock.current = true;

    setSaving(true);
    setError("");
    setMessage("");

    try {

      await callback();

      setMessage(success);

      await load();

    } catch(error) {

      setError(
        error.response?.data?.message ||
        "Unable to save changes"
      );

    } finally {

      lock.current = false;
      setSaving(false);

    }
  }

  async function save(event) {

    event.preventDefault();

    if(!form) return;

    const banner = form.type==="banner";

    const payload = {
      ...form,

      layout:banner?"banner":form.layout,

      products:!banner && form.source==="manual"
        ? form.products
        : [],

      category:!banner && form.source==="category"
        ? form.category
        : null,

      bannerImage:banner?form.bannerImage:"",

      productLimit:Number(form.productLimit),
      sortOrder:Number(form.sortOrder)
    };

    await action(async()=>{

      if(editing) {

        await adminApi.put(
          "/homepage-sections/"+editing,
          payload
        );

      } else {

        await adminApi.post(
          "/homepage-sections",
          payload
        );

      }

      setForm(null);

    },"Homepage section saved");

  }

  async function move(index,direction) {

    const target = index+direction;

    if(target<0 || target>=sections.length) return;

    const expected = sections.map(item=>item._id);
    const ids = [...expected];

    [ids[index],ids[target]] = [ids[target],ids[index]];

    await action(
      ()=>adminApi.post("/homepage-sections/reorder",{
        expected,
        ids
      }),
      "Homepage section order updated"
    );

  }

  return (
    <section className="nm-panel hb-panel">

      <div className="nm-page-heading">

        <div>
          <h1>Homepage Builder</h1>
          <p>Manage product collections and promotional sections.</p>
        </div>

        <button
          type="button"
          className="primary-button"
          disabled={saving||uploading}
          onClick={startNew}
        >
          <Plus size={18}/> Add Section
        </button>

      </div>

      {message && <p className="rv-success" role="status">{message}</p>}
      {error && <p className="rv-error" role="alert">{error}</p>}

      {form && (

        <form className="hb-form" onSubmit={save}>

          <h2>{editing?"Edit Section":"Create Section"}</h2>

          <label>
            Section Title
            <input
              required
              maxLength={100}
              value={form.title}
              onChange={e=>change("title",e.target.value)}
            />
          </label>

          <div className="hb-grid">

            <label>
              Section Type

              <select
                value={form.type}
                onChange={e=>{

                  const type=e.target.value;

                  setForm(old=>({
                    ...old,
                    type,
                    layout:type==="banner"?"banner":"slider"
                  }));

                  setSearch("");

                }}
              >
                <option value="products">Product Collection</option>
                <option value="banner">Promotional Banner</option>
              </select>
            </label>

            <label>
              Display Position
              <input
                required
                type="number"
                min={0}
                max={10000}
                value={form.sortOrder}
                onChange={e=>change("sortOrder",e.target.value)}
              />
            </label>

          </div>

          {form.type==="banner" ? (

            <div>

              <strong>Banner Image</strong>

              <ImageUploader
                value={form.bannerImage}
                folder="banners"
                onChange={value=>change("bannerImage",value)}
                onUploadingChange={setUploading}
              />

              <label>
                Image URL
                <input
                  type="url"
                  value={form.bannerImage}
                  onChange={e=>change("bannerImage",e.target.value)}
                />
              </label>

            </div>

          ) : (

            <>

              <div className="hb-grid">

                <label>
                  Product Source

                  <select
                    value={form.source}
                    onChange={e=>{
                      change("source",e.target.value);
                      setSearch("");
                    }}
                  >
                    <option value="manual">Manually Selected</option>
                    <option value="category">Category Products</option>
                    <option value="featured">Featured Products</option>
                    <option value="best-selling">Best Selling</option>
                    <option value="latest">Latest Products</option>
                  </select>

                </label>

                <label>
                  Layout

                  <select
                    value={form.layout}
                    onChange={e=>change("layout",e.target.value)}
                  >
                    <option value="slider">Slider</option>
                    <option value="grid">Grid</option>
                    <option value="horizontal">Horizontal Cards</option>
                  </select>

                </label>

                <label>
                  Product Limit

                  <input
                    type="number"
                    required
                    min={1}
                    max={100}
                    value={form.productLimit}
                    onChange={e=>change("productLimit",e.target.value)}
                  />

                </label>

              </div>

              {resource && (
                <label>
                  Search {resource}
                  <input
                    value={search}
                    onChange={e=>setSearch(e.target.value)}
                    placeholder={"Search "+resource+"..."}
                  />
                </label>
              )}

              {form.source==="category" && (

                <label>
                  Select Category

                  <select
                    value={form.category||""}
                    required
                    onChange={e=>change(
                      "category",
                      e.target.value||null
                    )}
                  >

                    <option value="">Choose category</option>

                    {form.category &&
                      !options.some(item=>item._id===form.category) && (
                        <option value={form.category}>
                          {names[form.category]||"Selected category"}
                        </option>
                      )}

                    {options.map(item=>(
                      <option key={item._id} value={item._id}>
                        {item.name}
                      </option>
                    ))}

                  </select>

                </label>

              )}

              {form.source==="manual" && (

                <>

                  <div className="hb-selected">

                    {form.products.map((id,index)=>(
                      <span key={id}>

                        {index+1}. {names[id]||id}

                        <button
                          type="button"
                          onClick={()=>change(
                            "products",
                            form.products.filter(value=>value!==id)
                          )}
                          aria-label="Remove selected product"
                        >×</button>

                      </span>
                    ))}

                  </div>

                  <div className="hb-options">

                    {options.map(item=>(
                      <label key={item._id}>

                        <input
                          type="checkbox"
                          checked={form.products.includes(item._id)}
                          onChange={e=>change(
                            "products",
                            e.target.checked
                              ? [...form.products,item._id]
                              : form.products.filter(
                                  id=>id!==item._id
                                )
                          )}
                        />

                        {item.name}

                      </label>
                    ))}

                    {!options.length && (
                      <p>No matching active products.</p>
                    )}

                  </div>

                </>

              )}

            </>

          )}

          <label>
            Optional Collection Link

            <input
              value={form.viewAllLink}
              placeholder="/collections/honey"
              onChange={e=>change("viewAllLink",e.target.value)}
            />
          </label>

          <label className="hb-check">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={e=>change("isActive",e.target.checked)}
            />

            Show section on homepage
          </label>

          <div className="hb-actions">

            <button
              type="submit"
              className="primary-button"
              disabled={saving||uploading}
            >
              {saving?"Saving...":"Save Section"}
            </button>

            <button
              type="button"
              className="outline-button"
              disabled={saving||uploading}
              onClick={()=>setForm(null)}
            >
              Cancel
            </button>

          </div>

        </form>

      )}

      {loading ? (
        <p>Loading homepage sections...</p>
      ) : !sections.length ? (
        <div className="hb-empty">
          <PanelsTopLeft size={42}/>
          <h3>No custom sections configured</h3>
          <p>The default storefront remains visible until a section is created.</p>
        </div>
      ) : sections.map((section,index)=>(

        <article className="hb-card" key={section._id}>

          {section.type==="banner" && section.bannerImage && (
            <img
              className="hb-banner"
              src={section.bannerImage}
              alt={section.title}
            />
          )}

          <div className="hb-card-info">

            <div>
              <h3>{section.title}</h3>
              <p>
                {section.type} · {section.source||"Legacy"} · {section.layout}
              </p>
            </div>

            <span className={
              "hb-status "+(section.isActive?"active":"")
            }>
              {section.isActive?"Visible":"Hidden"}
            </span>

          </div>

          <div className="hb-actions">

            <button
              type="button"
              aria-label="Move section up"
              disabled={saving||uploading||index===0}
              onClick={()=>move(index,-1)}
            >
              <ArrowUp size={18}/>
            </button>

            <button
              type="button"
              aria-label="Move section down"
              disabled={saving||uploading||index===sections.length-1}
              onClick={()=>move(index,1)}
            >
              <ArrowDown size={18}/>
            </button>

            {["products","banner"].includes(section.type) && (
              <button
                type="button"
                disabled={saving||uploading}
                onClick={()=>edit(section)}
              >Edit</button>
            )}

            <button
              type="button"
              disabled={saving||uploading}
              onClick={()=>action(
                ()=>adminApi.patch(
                  "/homepage-sections/"+section._id+"/visibility",
                  {isActive:!section.isActive}
                ),
                "Section visibility updated"
              )}
            >
              {section.isActive?"Disable":"Enable"}
            </button>

          </div>

        </article>

      ))}

    </section>
  );

}
