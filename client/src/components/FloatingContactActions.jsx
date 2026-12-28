import {
  ArrowUp,
  Phone,
  MessageCircle
} from "lucide-react";

import {
  normalizeContactNumber,
  normalizeWhatsApp
} from "../utils/productContact";

export default function FloatingContactActions({
  settings = {}
}) {

  const phone = normalizeContactNumber(settings?.phone);

  const whatsapp = settings?.whatsapp?.trim()
    ? normalizeWhatsApp(settings.whatsapp)
    : phone;

  const whatsappUrl = whatsapp
    ? "https://wa.me/" +
      whatsapp +
      "?text=" +
      encodeURIComponent(
        "Hello Nuurmart, I would like to know more about your products."
      )
    : "";

  function backToTop() {

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    window.scrollTo({
      top: 0,
      behavior: reduced ? "instant" : "smooth"
    });

  }

  return (

    <div
      className="floating-actions nm-floating-contact"
      aria-label="Store contact shortcuts"
    >

      <button
        type="button"
        className="nm-floating-top"
        aria-label="Back to top"
        onClick={backToTop}
      >
        <ArrowUp size={20}/>
      </button>

      {whatsappUrl && (

        <a
          className="nm-floating-whatsapp"
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Contact Nuurmart on WhatsApp"
        >

          <MessageCircle size={23}/>

          <span>WhatsApp</span>

        </a>

      )}

      {phone && (

        <a
          className="nm-floating-call"
          href={"tel:+" + phone}
          aria-label="Call Nuurmart"
        >

          <Phone size={21}/>

          <span>Call Now</span>

        </a>

      )}

    </div>

  );

}
