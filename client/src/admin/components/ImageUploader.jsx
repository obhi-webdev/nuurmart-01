import { useRef, useState } from "react";

import {
  UploadCloud,
  Image as ImageIcon,
  X
} from "lucide-react";

import { adminApi } from "../../services/admin";
import MediaBrowser from "./MediaBrowser";

export default function ImageUploader({
  value = "",
  onChange,
  folder = "media",
  multiple = false,
  onUploadingChange,
  showLibrary = true
}) {

  const input = useRef(null);
  const uploadLock = useRef(false);
  const [libraryOpen,setLibraryOpen]=useState(false);

  const [uploading,setUploading] = useState(false);
  const [progress,setProgress] = useState(0);
  const [error,setError] = useState("");
  const [dragging,setDragging] = useState(false);

  const images = multiple
    ? (Array.isArray(value)
        ? value
        : String(value || "").split("\n")
      )
        .filter(v => typeof v === "string")
        .map(v => v.trim())
        .filter(Boolean)
    : typeof value === "string" && value
      ? [value]
      : [];

  async function uploadFiles(fileList) {

    if (uploadLock.current) return;

    const files = Array.from(fileList || []);

    if (input.current) {
      input.current.value = "";
    }

    if (!files.length) return;

    setError("");

    const selected = multiple
      ? files
      : files.slice(0,1);

    if (
      multiple &&
      images.length + selected.length > 20
    ) {
      return setError("Maximum 20 gallery images");
    }

    for (const file of selected) {

      if (![
        "image/jpeg",
        "image/png",
        "image/webp"
      ].includes(file.type)) {
        return setError(
          "Only JPG, PNG and WEBP images are supported"
        );
      }

      if (file.size > 8 * 1024 * 1024) {
        return setError("Maximum image size is 8 MB");
      }
    }

    setLibraryOpen(false);
    uploadLock.current = true;
    setUploading(true);
    onUploadingChange?.(true);
    setProgress(0);

    const uploaded = multiple ? [...images] : [];

    try {

      for (let i=0;i<selected.length;i++) {

        const form = new FormData();

        form.append("folder",folder);
        form.append("file",selected[i]);

        const {data} = await adminApi.post(
          "/media/upload",
          form,
          {
            timeout:90000,
            onUploadProgress:event => {

              if (!event.total) return;

              const fraction =
                event.loaded / event.total;

              setProgress(Math.min(
                99,
                Math.round(
                  ((i+fraction)/selected.length)*100
                )
              ));
            }
          }
        );

        const url = data?.image?.url;

        if (typeof url !== "string" || !url) {
          throw new Error("Uploaded image URL missing");
        }

        uploaded.push(url);

        onChange(
          multiple
            ? uploaded.join("\n")
            : uploaded[0]
        );
      }

      setProgress(100);

    } catch(err) {

      const status = err.response?.status;
      const serverMessage = err.response?.data?.message;

      const messages = {
        400: "Invalid image or upload request",
        401: "Session expired. Please log in again",
        403: "Upload permission or website origin rejected",
        404: "Upload API not available",
        413: "Image exceeds hosting upload limit",
        429: "Too many uploads. Please wait",
        500: "Internal server error",
        502: "Image hosting service unavailable",
        503: "Service temporarily unavailable"
      };

      const message =
        typeof serverMessage === "string" && serverMessage
          ? serverMessage
          : messages[status] ||
            (err.code === "ECONNABORTED"
              ? "Upload timed out"
              : err.message === "Uploaded image URL missing"
                ? err.message
                : "Network or image upload error");

      setError(
        status ? `${message} (HTTP ${status})` : message
      );

      console.warn("Nuurmart upload failure", {
        status: status || null,
        code: err.code || null
      });

    } finally {

      uploadLock.current = false;
      setUploading(false);
      onUploadingChange?.(false);

      if (input.current) {
        input.current.value = "";
      }
    }
  }

  function remove(index) {

    if (uploading) return;

    const remaining = images.filter(
      (_,i)=>i!==index
    );

    onChange(
      multiple
        ? remaining.join("\n")
        : ""
    );
  }

  return (
    <div className="nm-uploader">

      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        onChange={e=>uploadFiles(e.target.files)}
        hidden
      />

      {images.length>0 && (
        <div className="nm-upload-preview">

          {images.map((url,index)=>(
            <div
              className="nm-upload-image"
              key={`${url}-${index}`}
            >
              <img
                src={url}
                alt={`Uploaded image ${index+1}`}
              />

              <button
                type="button"
                disabled={uploading}
                aria-label="Remove image"
                onClick={()=>remove(index)}
              >
                <X size={15}/>
              </button>
            </div>
          ))}

        </div>
      )}

      <button
        type="button"
        disabled={uploading}
        className={
          `nm-upload-zone ${dragging ? "dragging" : ""}`
        }
        onClick={()=>input.current?.click()}
        onDragOver={e=>{
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={()=>setDragging(false)}
        onDrop={e=>{
          e.preventDefault();
          setDragging(false);
          uploadFiles(e.dataTransfer.files);
        }}
      >

        <UploadCloud size={30}/>

        <strong>
          {uploading
            ? `Uploading... ${progress}%`
            : "Click or drag images here"
          }
        </strong>

        <small>JPG, PNG, WEBP — Max 8 MB per image</small>

      </button>


      {showLibrary && (

        <>

          <button
            type="button"
            className="nml-library-button"
            disabled={uploading}
            onClick={()=>setLibraryOpen(v=>!v)}
          >
            <ImageIcon size={18}/>

            {libraryOpen
              ? "Close Media Library"
              : "Choose from Media Library"}

          </button>

          {libraryOpen && !uploading && (

            <MediaBrowser
              initialFolder={folder}
              onSelect={url=>{

                if(uploadLock.current)return;

                if(multiple){

                  if(images.includes(url)){
                    return setError(
                      "Image already selected"
                    );
                  }

                  if(images.length>=20){
                    return setError(
                      "Maximum 20 gallery images"
                    );
                  }

                  onChange(
                    [...images,url].join("\n")
                  );

                }else{

                  onChange(url);

                }

                setError("");
                setLibraryOpen(false);

              }}
            />

          )}

        </>

      )}

      {uploading && (
        <div className="nm-upload-progress">
          <div style={{width:`${progress}%`}}/>
        </div>
      )}

      {error && (
        <div className="nm-upload-error">{error}</div>
      )}

    </div>
  );
}
