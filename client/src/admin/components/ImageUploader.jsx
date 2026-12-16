import { useRef, useState } from "react";

import {
  UploadCloud,
  Image as ImageIcon,
  X
} from "lucide-react";

import { adminApi } from "../../services/admin";

export default function ImageUploader({
  value = "",
  onChange,
  folder = "media",
  multiple = false,
  onUploadingChange
}) {

  const input = useRef(null);

  const [uploading,setUploading] = useState(false);
  const [progress,setProgress] = useState(0);
  const [error,setError] = useState("");
  const [dragging,setDragging] = useState(false);

  const images = multiple
    ? value.split("\n").map(v=>v.trim()).filter(Boolean)
    : value ? [value] : [];

  async function uploadFiles(fileList) {

    if (uploading) return;

    const files = Array.from(fileList);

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

        uploaded.push(data.image.url);

        onChange(
          multiple
            ? uploaded.join("\n")
            : uploaded[0]
        );
      }

      setProgress(100);

    } catch(err) {

      setError(
        err.response?.data?.message ||
        "Image upload failed. Please try again."
      );

    } finally {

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
