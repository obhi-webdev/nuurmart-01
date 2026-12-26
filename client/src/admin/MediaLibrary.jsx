import {useState} from "react";

import ImageUploader
  from "./components/ImageUploader";

import MediaBrowser,{
  MEDIA_FOLDERS
} from "./components/MediaBrowser";

export default function MediaLibrary(){

  const [folder,setFolder]=useState("products");
  const [uploads,setUploads]=useState("");
  const [uploading,setUploading]=useState(false);
  const [revision,setRevision]=useState(0);

  return (

    <section className="nm-panel nml-page">

      <div className="nm-page-heading">

        <div>
          <h1>Media Library</h1>
          <p>Upload and reuse website images.</p>
        </div>

      </div>

      <div className="nml-upload-panel">

        <h3>Upload images</h3>

        <label>

          Upload folder

          <select
            value={folder}
            disabled={uploading}
            onChange={e=>{
              setFolder(e.target.value);
              setUploads("");
            }}
          >
            {MEDIA_FOLDERS.map(([key,label])=>(
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

        </label>

        <ImageUploader
          folder={folder}
          multiple
          showLibrary={false}
          value={uploads}
          onChange={setUploads}
          onUploadingChange={active=>{

            setUploading(active);

            if(!active){
              setRevision(v=>v+1);
            }

          }}
        />

        {uploads && (

          <button
            type="button"
            disabled={uploading}
            onClick={()=>setUploads("")}
          >
            Clear uploaded previews
          </button>

        )}

        <small>
          Clearing previews does not delete images.
        </small>

      </div>

      <h3>Uploaded media</h3>

      <MediaBrowser
        key={folder}
        initialFolder={folder}
        refreshKey={revision}
      />

    </section>

  );
}
