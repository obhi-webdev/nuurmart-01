import ImageUploader from "./components/ImageUploader";
import "../styles/image-upload.css";
import { useEffect, useState } from "react";

import {
  Plus, Pencil, Trash2, Search,
  RefreshCw, X, Package, Save,
  ChevronLeft, ChevronRight
} from "lucide-react";

import { adminApi } from "../services/admin";
import "../styles/catalog-admin.css";

const titles = {
  products:"Products",
  categories:"Categories",
  brands:"Brands"
};

const emptyForms = {
  products:{
    name:"",
    slug:"",
    sku:"",
    category:"",
    brand:"",
    regularPrice:"",
    salePrice:"",
    stock:0,
    mainImage:"",
    images:"",
    shortDescription:"",
    description:"",
    badge:"",
    tags:"",
    variants:[],
    isFeatured:false,
    isBestSelling:false,
    isActive:true,
    seoTitle:"",
    seoDescription:""
  },
  categories:{
    name:"",
    slug:"",
    description:"",
    image:"",
    parent:"",
    sortOrder:0,
    isFeatured:false,
    isActive:true
  },
  brands:{
    name:"",
    slug:"",
    logo:"",
    description:"",
    sortOrder:0,
    isActive:true
  }
};

function makeSlug(value) {
  return value.toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g,"-")
    .replace(/^-+|-+$/g,"");
}

function getError(error) {
  return error.response?.data?.message ||
    error.message ||
    "Something went wrong";
}

async function fetchOptions(resource) {

  let page = 1;
  let items = [];

  while (true) {

    const {data} = await adminApi.get(
      `/catalog/${resource}`,
      {params:{page,limit:100}}
    );

    items.push(...data.items);

    if (page >= data.pagination.pages) break;

    page++;
  }

  return items;
}

export default function CatalogManager({ resource }) {

  const [items,setItems] = useState([]);
  const [categories,setCategories] = useState([]);
  const [brands,setBrands] = useState([]);
  const [form,setForm] = useState(null);
  const [editing,setEditing] = useState(null);
  const [editingStock,setEditingStock] = useState(null);
  const [search,setSearch] = useState("");
  const [page,setPage] = useState(1);
  const [pages,setPages] = useState(1);
  const [total,setTotal] = useState(0);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");
  const [reload,setReload] = useState(0);

  const isProduct = resource === "products";
  const isCategory = resource === "categories";

  useEffect(() => {

    let active = true;

    setLoading(true);
    setError("");

    const timer = setTimeout(async () => {

      try {

        const {data} = await adminApi.get(
          `/catalog/${resource}`,
          {params:{page,search,limit:25}}
        );

        if (!active) return;

        setItems(data.items);
        setTotal(data.pagination.total);
        setPages(Math.max(1,data.pagination.pages));

        if (page > Math.max(1,data.pagination.pages)) {
          setPage(Math.max(1,data.pagination.pages));
        }

      } catch(error) {

        if (active) setError(getError(error));

      } finally {

        if (active) setLoading(false);

      }

    },250);

    return () => {
      active = false;
      clearTimeout(timer);
    };

  },[resource,page,search,reload]);

  useEffect(() => {

    let active = true;

    Promise.all([
      fetchOptions("categories"),
      fetchOptions("brands")
    ]).then(([cats,brs]) => {

      if (!active) return;

      setCategories(cats);
      setBrands(brs);

    }).catch(error => {

      if (active) setError(getError(error));

    });

    return () => {active = false;};

  },[reload]);

  function change(key,value) {

    setForm(old => ({
      ...old,
      [key]:value,
      ...(key === "name" && !editing
        ? {slug:makeSlug(value)}
        : {})
    }));
  }

  function addNew() {

    setEditing(null);
    setEditingStock(null);

    setForm(structuredClone(emptyForms[resource]));

    setError("");
    setMessage("");
  }

  function edit(item) {

    const values = {};

    for (const key of Object.keys(emptyForms[resource])) {
      values[key] = item[key] ??
        emptyForms[resource][key];
    }

    if (isProduct) {
      values.images = (item.images||[]).join("\n");
      values.tags = (item.tags||[]).join(", ");
    }

    setEditingStock(isProduct ? {

      stock:Number(item.stock || 0),

      variants:Object.fromEntries(
        (item.variants || []).map(v=>[
          String(v._id),
          Number(v.stock)
        ])
      )

    } : null);

    setEditing(item._id);
    setForm(values);
    setError("");
    setMessage("");
  }

  function closeForm() {
    if (saving) return;

    setForm(null);
    setEditing(null);
    setError("");
  }

  async function save(event) {

    event.preventDefault();

    if (saving) return;

    setSaving(true);
    setError("");

    try {

      const payload = {...form};

      if (isProduct) {

        payload.regularPrice = Number(form.regularPrice);

        payload.salePrice = form.salePrice === ""
          ? null
          : Number(form.salePrice);

        payload.stock = Number(form.stock);

        if(editing && editingStock) {

          const changedBaseStock =
            payload.stock !== editingStock.stock;

          const changedVariantStock =
            form.variants.some(v=>
              v._id &&
              Object.hasOwn(
                editingStock.variants,
                String(v._id)
              ) &&
              Number(v.stock) !==
                editingStock.variants[String(v._id)]
            );

          if(changedBaseStock || changedVariantStock) {
            throw new Error(
              "Existing stock must be updated from Inventory > Adjust Stock."
            );
          }
        }

        payload.brand = form.brand || null;

        payload.images = form.images
          .split("\n")
          .map(s => s.trim())
          .filter(Boolean);

        payload.tags = form.tags
          .split(",")
          .map(s => s.trim())
          .filter(Boolean);

        payload.variants = form.variants.map(v => ({
          ...(v._id ? {_id:String(v._id)} : {}),
          name:v.name,
          sku:v.sku || "",
          regularPrice:Number(v.regularPrice),
          salePrice:v.salePrice === "" ||
            v.salePrice == null
              ? null
              : Number(v.salePrice),
          stock:Number(v.stock)
        }));

      } else {

        payload.sortOrder = Number(form.sortOrder);

        if (isCategory) {
          payload.parent = form.parent || null;
        }
      }

      if (editing) {

        await adminApi.put(
          `/catalog/${resource}/${editing}`,
          payload
        );

      } else {

        await adminApi.post(
          `/catalog/${resource}`,
          payload
        );
      }

      setForm(null);
      setEditing(null);
      setMessage("Record saved successfully");
      setReload(v => v+1);

    } catch(error) {

      setError(getError(error));

    } finally {

      setSaving(false);

    }
  }

  async function remove(item) {

    const action = isProduct ? "archive" : "delete";

    if (!window.confirm(
      `Are you sure you want to ${action} "${item.name}"?`
    )) return;

    setError("");

    try {

      const {data} = await adminApi.delete(
        `/catalog/${resource}/${item._id}`
      );

      setMessage(data.message);
      setReload(v => v+1);

    } catch(error) {

      setError(getError(error));

    }
  }

  function field(label,key,type="text",required=false) {
    return (
      <label className="nm-field">
        <span>{label}{required ? " *" : ""}</span>
        <input
          type={type}
          value={form[key] ?? ""}
          required={required}
          min={type==="number" ? 0 : undefined}
          step={
            ["regularPrice","salePrice"].includes(key)
              ? "0.01"
              : type==="number" ? 1 : undefined
          }
          onChange={e => change(key,e.target.value)}
        />
      </label>
    );
  }

  function textarea(label,key,rows=4) {
    return (
      <label className="nm-field nm-full">
        <span>{label}</span>
        <textarea
          rows={rows}
          value={form[key]||""}
          onChange={e => change(key,e.target.value)}
        />
      </label>
    );
  }

  function checkbox(label,key) {
    return (
      <label className="nm-check-field">
        <input
          type="checkbox"
          checked={Boolean(form[key])}
          onChange={e => change(key,e.target.checked)}
        />
        {label}
      </label>
    );
  }

  function updateVariant(index,key,value) {
    setForm(old => ({
      ...old,
      variants:old.variants.map(
        (item,i) => i===index
          ? {...item,[key]:value}
          : item
      )
    }));
  }

  const categoryName = id =>
    categories.find(c => c._id===id)?.name || "—";

  return (
    <div className="nm-catalog">

      <div className="nm-page-heading">
        <div>
          <h1>{titles[resource]}</h1>
          <p>{total} records in your store</p>
        </div>

        <button className="nm-primary" onClick={addNew}>
          <Plus size={18}/> Add New
        </button>
      </div>

      {message && (
        <div className="nm-success">{message}</div>
      )}

      {error && !form && (
        <div className="nm-error">{error}</div>
      )}

      <section className="nm-panel">

        <div className="nm-catalog-toolbar">

          <div className="nm-catalog-search">
            <Search size={18}/>

            <input
              placeholder={`Search ${resource}...`}
              value={search}
              onChange={e => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <button
            className="nm-secondary-button"
            onClick={() => setReload(v=>v+1)}
          >
            <RefreshCw size={16}/> Refresh
          </button>

        </div>

        <div className="nm-table-scroll">

          <table className="nm-catalog-table">

            <thead>
              <tr>
                <th>{isProduct ? "Product" : "Name"}</th>
                <th>Slug</th>

                {isProduct && <>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                </>}

                {!isProduct && <th>Display Order</th>}

                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>

              {items.map(item => (
                <tr key={item._id}>

                  <td>

                    <div className="nm-record-name">

                      {item.mainImage || item.image || item.logo ? (
                        <img
                          src={item.mainImage || item.image || item.logo}
                          alt={item.name}
                          loading="lazy"
                        />
                      ) : (
                        <div className="nm-record-placeholder">
                          <Package size={22}/>
                        </div>
                      )}

                      <div>
                        <strong>{item.name}</strong>
                        {item.sku && <small>{item.sku}</small>}
                      </div>

                    </div>

                  </td>

                  <td>{item.slug}</td>

                  {isProduct && <>

                    <td>{categoryName(item.category)}</td>

                    <td>
                      <strong>
                        ৳{Number(
                          item.salePrice ?? item.regularPrice
                        ).toLocaleString()}
                      </strong>
                    </td>

                    <td>{
                      item.variants?.length
                        ? item.variants.reduce(
                            (sum,v)=>sum+v.stock,0
                          )
                        : item.stock
                    }</td>

                  </>}

                  {!isProduct && (
                    <td>{item.sortOrder}</td>
                  )}

                  <td>
                    <span className={
                      `nm-status ${item.isActive ? "on" : "off"}`
                    }>
                      {item.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>

                  <td>
                    <div className="nm-table-actions">

                      <button
                        title="Edit"
                        onClick={() => edit(item)}
                      >
                        <Pencil size={17}/>
                      </button>

                      <button
                        title={isProduct ? "Archive" : "Delete"}
                        className="nm-delete"
                        onClick={() => remove(item)}
                      >
                        <Trash2 size={17}/>
                      </button>

                    </div>
                  </td>

                </tr>
              ))}

            </tbody>

          </table>

        </div>

        {loading && <div className="nm-empty">Loading...</div>}

        {!loading && !items.length && (
          <div className="nm-empty">
            <Package size={40}/>
            <h3>No records found</h3>
            <p>Add your first record to get started.</p>
          </div>
        )}

        <div className="nm-pagination">

          <button
            disabled={page<=1}
            onClick={() => setPage(v=>v-1)}
          >
            <ChevronLeft size={18}/> Previous
          </button>

          <span>Page {page} of {pages}</span>

          <button
            disabled={page>=pages}
            onClick={() => setPage(v=>v+1)}
          >
            Next <ChevronRight size={18}/>
          </button>

        </div>

      </section>

      {form && (
        <div className="nm-modal-overlay">

          <section
            className="nm-catalog-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Catalog editor"
          >

            <header className="nm-modal-header">

              <div>
                <h2>{editing ? "Edit" : "Add"} {
                  isProduct
                    ? "Product"
                    : isCategory ? "Category" : "Brand"
                }</h2>

                <p>Configure your store information</p>
              </div>

              <button
                aria-label="Close editor"
                onClick={closeForm}
              >
                <X size={23}/>
              </button>

            </header>

            <form onSubmit={save}>

              <div className="nm-modal-body">

                {error && (
                  <div className="nm-error">{error}</div>
                )}

                <div className="nm-form-grid">

                  {field("Name","name","text",true)}
                  {field("URL Slug","slug","text",true)}

                  {isProduct ? <>

                    {field("SKU","sku","text",true)}

                    <label className="nm-field">
                      <span>Category *</span>
                      <select
                        value={form.category}
                        onChange={e=>change("category",e.target.value)}
                        required
                      >
                        <option value="">Select Category</option>
                        {categories.map(c=>(
                          <option key={c._id} value={c._id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="nm-field">
                      <span>Brand</span>
                      <select
                        value={form.brand}
                        onChange={e=>change("brand",e.target.value)}
                      >
                        <option value="">No Brand</option>
                        {brands.map(b=>(
                          <option key={b._id} value={b._id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    {field("Regular Price (৳)","regularPrice","number",true)}
                    {field("Sale Price (৳)","salePrice","number")}
                    {field("Stock Quantity","stock","number",true)}

                    <label className="nm-field">
                      <span>Product Flag</span>
                      <select
                        value={form.badge}
                        onChange={e=>change("badge",e.target.value)}
                      >
                        {[
                          "",
                          "Best Selling",
                          "New Arrival",
                          "Free Delivery",
                          "PRE ORDER",
                          "Offered Items"
                        ].map(value=>(
                          <option key={value} value={value}>
                            {value || "None"}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="nm-field nm-full">
                      <span>Product Main Image</span>
                      <ImageUploader
                        value={form.mainImage}
                        folder="products"
                        onChange={url=>change("mainImage",url)}
                      />
                      {field("Main Image URL","mainImage","url")}
                    </div>

                    <div className="nm-field nm-full">
                      <span>Product Gallery</span>
                      <ImageUploader
                        value={form.images}
                        multiple
                        folder="products"
                        onChange={urls=>change("images",urls)}
                      />
                    </div>

                    {textarea("Additional Image URLs — one per line","images",3)}

                    {textarea("Short Description","shortDescription",3)}

                    {field("Tags — comma separated","tags")}

                    {field("SEO Title","seoTitle")}

                    {textarea("SEO Description","seoDescription",3)}

                  </> : <>

                    <div className="nm-field nm-full">

                      <span>
                        {isCategory ? "Category Image" : "Brand Logo"}
                      </span>

                      <ImageUploader
                        value={form[isCategory ? "image" : "logo"]}
                        folder={isCategory ? "categories" : "brands"}
                        onChange={url=>change(
                          isCategory ? "image" : "logo",
                          url
                        )}
                      />

                      {field(
                        isCategory ? "Category Image URL" : "Brand Logo URL",
                        isCategory ? "image" : "logo",
                        "url"
                      )}

                    </div>

                    {field("Display Order","sortOrder","number")}

                    {isCategory && (
                      <label className="nm-field">
                        <span>Parent Category</span>
                        <select
                          value={form.parent}
                          onChange={e=>change("parent",e.target.value)}
                        >
                          <option value="">Main Category</option>
                          {categories
                            .filter(c=>c._id!==editing)
                            .map(c=>(
                              <option key={c._id} value={c._id}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                      </label>
                    )}

                  </>}

                  {textarea("Description","description",5)}

                </div>

                {isProduct && (

                  <div className="nm-variant-section">

                    <div className="nm-variant-heading">
                      <h3>Product Variations</h3>

                      <button
                        type="button"
                        className="nm-secondary-button"
                        onClick={()=>setForm(old=>({
                          ...old,
                          variants:[
                            ...old.variants,
                            {
                              name:"",
                              sku:"",
                              regularPrice:"",
                              salePrice:"",
                              stock:0
                            }
                          ]
                        }))}
                      >
                        <Plus size={16}/> Add Variant
                      </button>
                    </div>

                    {form.variants.map((variant,index)=>(
                      <div className="nm-variant-row" key={index}>

                        {[
                          ["Name","name","text"],
                          ["SKU","sku","text"],
                          ["Regular Price","regularPrice","number"],
                          ["Sale Price","salePrice","number"],
                          ["Stock","stock","number"]
                        ].map(([label,key,type])=>(
                          <label className="nm-field" key={key}>
                            <span>{label}</span>
                            <input
                              type={type}
                              value={variant[key]??""}
                              min={type==="number" ? 0 : undefined}
                              step={key==="stock" ? 1 : "0.01"}
                              required={["name","regularPrice","stock"].includes(key)}
                              onChange={e=>updateVariant(
                                index,key,e.target.value
                              )}
                            />
                          </label>
                        ))}

                        <button
                          type="button"
                          className="nm-delete"
                          title="Remove variant"
                          onClick={()=>setForm(old=>({
                            ...old,
                            variants:old.variants.filter(
                              (_,i)=>i!==index
                            )
                          }))}
                        >
                          <Trash2 size={18}/>
                        </button>

                      </div>
                    ))}

                  </div>
                )}

                <div className="nm-checkbox-row">

                  {checkbox("Active / Published","isActive")}

                  {(isProduct || isCategory) &&
                    checkbox("Featured","isFeatured")}

                  {isProduct &&
                    checkbox("Best Selling","isBestSelling")}

                </div>

              </div>

              <footer className="nm-modal-footer">

                <button
                  type="button"
                  className="nm-secondary-button"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="nm-primary"
                  disabled={saving}
                >
                  <Save size={17}/>
                  {saving ? "Saving..." : "Save Changes"}
                </button>

              </footer>

            </form>

          </section>

        </div>
      )}

    </div>
  );
}
