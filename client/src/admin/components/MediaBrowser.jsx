import {useEffect,useState} from "react";

import {
  Image as ImageIcon,
  Search,
  RefreshCw,
  Copy,
  ExternalLink,
  ChevronLeft,
  ChevronRight
} from "lucide-react";

import {adminApi} from "../../services/admin";

import "../../styles/media-library.css";

export const MEDIA_FOLDERS = [
  ["products","Products"],
  ["categories","Categories"],
  ["brands","Brands"],
  ["banners","Banners"],
  ["branding","Branding"],
  ["reviews","Reviews"],
  ["media","General Media"]
];

export default function MediaBrowser({
  initialFolder="media",
  onSelect,
  refreshKey=0
}){

  const [folder,setFolder]=useState(initialFolder);
  const [search,setSearch]=useState("");
  const [keyword,setKeyword]=useState("");
  const [sort,setSort]=useState("newest");
  const [page,setPage]=useState(1);
  const [revision,setRevision]=useState(0);

  const [files,setFiles]=useState([]);
  const [hasMore,setHasMore]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  useEffect(()=>{

    const controller=new AbortController();

    setLoading(true);
    setError("");
    setNotice("");
    setFiles([]);
    setHasMore(false);

    adminApi.get("/media/files",{

      params:{
        folder,
        page:String(page),
        search:keyword,
        sort
      },

      signal:controller.signal,
      timeout:30000

    }).then(({data})=>{

      if(controller.signal.aborted)return;

      setFiles(
        Array.isArray(data.files)?data.files:[]
      );

      setHasMore(Boolean(data.hasMore));

    }).catch(err=>{

      if(controller.signal.aborted)return;

      setError(
        err.response?.data?.message ||
        "Unable to load images"
      );

    }).finally(()=>{

      if(!controller.signal.aborted){
        setLoading(false);
      }

    });

    return ()=>controller.abort();

  },[
    folder,page,keyword,sort,
    revision,refreshKey
  ]);

  function applySearch(){

    if(!/^[a-zA-Z0-9_. -]*$/.test(search)){

      return setError(
        "Use valid English filename characters"
      );

    }

    setPage(1);
    setKeyword(search.trim());
    setRevision(v=>v+1);

  }

  async function copyUrl(url){

    try{

      await navigator.clipboard.writeText(url);
      setNotice("Image URL copied.");

    }catch{

      setNotice(
        "Copy the URL from the text field."
      );

    }

  }

  return (

    <div className="nml-browser">

      <div className="nml-toolbar">

        <select
          aria-label="Media folder"
          value={folder}
          onChange={e=>{
            setFolder(e.target.value);
            setPage(1);
          }}
        >
          {MEDIA_FOLDERS.map(([key,label])=>(
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>

        <div className="nml-search">

          <input
            aria-label="Search filename"
            placeholder="Search filename..."
            value={search}
            maxLength={100}
            onChange={e=>setSearch(e.target.value)}
            onKeyDown={e=>{

              if(e.key==="Enter"){
                e.preventDefault();
                applySearch();
              }

            }}
          />

          <button
            type="button"
            aria-label="Search"
            onClick={applySearch}
          >
            <Search size={17}/>
          </button>

        </div>

        <select
          aria-label="Sort images"
          value={sort}
          onChange={e=>{
            setSort(e.target.value);
            setPage(1);
          }}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="name">File name</option>
        </select>

        <button
          type="button"
          aria-label="Refresh images"
          onClick={()=>setRevision(v=>v+1)}
        >
          <RefreshCw size={17}/>
        </button>

      </div>

      {notice && (
        <p role="status" className="nml-notice">
          {notice}
        </p>
      )}

      {error && (
        <div role="alert" className="nm-error">
          {error}
        </div>
      )}

      {loading ? (

        <div className="nml-empty">
          Loading images...
        </div>

      ) : !files.length ? (

        <div className="nml-empty">
          <ImageIcon size={38}/>
          {error?"Media unavailable":"No images found"}
        </div>

      ) : (

        <div className="nml-grid">

          {files.map(file=>(

            <article
              className="nml-card"
              key={file.fileId}
            >

              <a
                href={file.url}
                target="_blank"
                rel="noopener noreferrer"
                className="nml-preview"
              >
                <img
                  src={file.thumbnail}
                  alt={file.name}
                  loading="lazy"
                />
              </a>

              <div className="nml-card-body">

                <strong title={file.name}>
                  {file.name}
                </strong>

                <small>

                  {file.width>0 && file.height>0
                    ? `${file.width} × ${file.height} · `
                    : ""}

                  {file.size>=1048576
                    ? `${(file.size/1048576).toFixed(2)} MB`
                    : `${Math.ceil(file.size/1024)} KB`}

                </small>

                <input
                  className="nml-url"
                  aria-label="Image URL"
                  readOnly
                  value={file.url}
                  onFocus={e=>e.target.select()}
                />

                <div className="nml-actions">

                  {onSelect ? (

                    <button
                      type="button"
                      className="nml-primary"
                      onClick={()=>onSelect(file.url)}
                    >
                      Use image
                    </button>

                  ) : (

                    <button
                      type="button"
                      onClick={()=>copyUrl(file.url)}
                    >
                      <Copy size={15}/>
                      Copy URL
                    </button>

                  )}

                  <a
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Open image"
                  >
                    <ExternalLink size={15}/>
                  </a>

                </div>

              </div>

            </article>

          ))}

        </div>

      )}

      <div className="nml-pagination">

        <button
          type="button"
          disabled={page===1 || loading}
          onClick={()=>setPage(v=>v-1)}
        >
          <ChevronLeft size={16}/>
          Previous
        </button>

        <span>Page {page}</span>

        <button
          type="button"
          disabled={!hasMore || loading}
          onClick={()=>setPage(v=>v+1)}
        >
          Next
          <ChevronRight size={16}/>
        </button>

      </div>

    </div>

  );
}
