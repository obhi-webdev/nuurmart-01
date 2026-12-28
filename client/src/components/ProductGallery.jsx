import {useRef} from "react";

import {
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight
} from "lucide-react";

export default function ProductGallery({
  images = [],
  selectedImage = 0,
  onSelect,
  name,
  discount = 0,
  children
}) {

  const dialogRef = useRef(null);

  const index = images[selectedImage]
    ? selectedImage
    : 0;

  const image = images[index];

  function navigate(direction) {

    if (images.length < 2) return;

    onSelect(
      (index + direction + images.length) % images.length
    );

  }

  function openViewer() {

    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

  }

  return (

    <div className={
      "nm-product-gallery " +
      (images.length > 1 ? "has-thumbnails" : "")
    }>

      <div className="nm-product-main-image">

        {image ? (

          <button
            type="button"
            className="nm-product-zoom-trigger"
            aria-label={"View full image of " + name}
            onClick={openViewer}
          >

            <img
              src={image}
              alt={name}
              decoding="async"
            />

            <span className="nm-image-zoom-label">
              <Maximize2 size={16}/>
              View image
            </span>

          </button>

        ) : (

          <div className="nm-product-fallback">
            {children}
          </div>

        )}

        {discount > 0 && (
          <span className="nm-product-discount">
            Save {discount}%
          </span>
        )}

        {images.length > 1 && (

          <span className="nm-image-count">
            {index + 1} / {images.length}
          </span>

        )}

      </div>

      {images.length > 1 && (

        <div
          className="nm-product-thumbnails"
          aria-label="Product images"
        >

          {images.map((url, i) => (

            <button
              key={url}
              type="button"
              className={index === i ? "active" : ""}
              aria-label={"Show image " + (i + 1)}
              aria-pressed={index === i}
              onClick={() => onSelect(i)}
            >

              <img
                src={url}
                alt=""
                loading="lazy"
              />

            </button>

          ))}

        </div>

      )}

      {image && (

        <dialog
          ref={dialogRef}
          className="nm-image-viewer"
          aria-label={"Product image gallery: " + name}
          onClick={event => {
            if (event.target === event.currentTarget) {
              dialogRef.current?.close();
            }
          }}
          onKeyDown={event => {

            if (event.key === "ArrowLeft") {
              event.preventDefault();
              navigate(-1);
            }

            if (event.key === "ArrowRight") {
              event.preventDefault();
              navigate(1);
            }

          }}
        >

          <div className="nm-viewer-content">

            <div className="nm-viewer-header">

              <strong>{name}</strong>

              <button
                type="button"
                aria-label="Close image viewer"
                onClick={() => dialogRef.current?.close()}
              >
                <X size={24}/>
              </button>

            </div>

            <div className="nm-viewer-image">

              <img src={image} alt={name}/>

            </div>

            {images.length > 1 && (

              <div className="nm-viewer-controls">

                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={() => navigate(-1)}
                >
                  <ChevronLeft size={22}/>
                </button>

                <span>
                  {index + 1} / {images.length}
                </span>

                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() => navigate(1)}
                >
                  <ChevronRight size={22}/>
                </button>

              </div>

            )}

          </div>

        </dialog>

      )}

    </div>

  );

}
