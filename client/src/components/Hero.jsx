import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Pagination } from "swiper/modules";
import { ArrowRight } from "lucide-react";

import "swiper/css";
import "swiper/css/pagination";

const slides = [
  {
    eyebrow:"PURE & NATURAL",
    title:"Good Food.\nBetter Living.",
    description:"Discover wholesome essentials for your family.",
    icon:"🍯",
    category:"honey",
    color:"gold"
  },
  {
    eyebrow:"FRESH COLLECTION",
    title:"Premium\nNatural Dates",
    description:"Discover our carefully selected collection.",
    icon:"🌴",
    category:"dates",
    color:"green"
  },
  {
    eyebrow:"EVERYDAY ESSENTIALS",
    title:"Naturally\nDelicious.",
    description:"Bring natural goodness to your kitchen.",
    icon:"🫒",
    category:"oil-ghee",
    color:"gold"
  }
];

export function BannerImage({banner}) {
  const image = (
    <picture>
      {banner.mobileImage && (
        <source
          media="(max-width: 600px)"
          srcSet={banner.mobileImage}
        />
      )}
      <img
        src={banner.desktopImage}
        alt={banner.title}
        className="banner-image"
      />
    </picture>
  );

  let safeLink = null;

  try {

    if (
      banner.link?.startsWith("/") &&
      !banner.link.startsWith("//") &&
      !banner.link.includes("\\\\")
    ) {

      const target = new URL(
        banner.link,
        window.location.origin
      );

      if (target.origin === window.location.origin) {
        safeLink = target.pathname +
          target.search + target.hash;
      }

    }

  } catch {
    safeLink = null;
  }

  return safeLink
    ? <a href={safeLink}>{image}</a>
    : image;
}

export default function Hero({ banners, onCategory, demo }) {
  const heroBanners = banners.filter(b => b.position === "hero");
  const sideBanner = banners.find(b => b.position === "hero-side");

  return (
    <section className="hero-layout">

      <div className="hero-main">

        {heroBanners.length ? (
          <Swiper
            modules={[Autoplay, Pagination]}
            pagination={{clickable:true}}
            autoplay={{delay:5000,disableOnInteraction:false}}
            loop={heroBanners.length > 1}
          >
            {heroBanners.map(b => (
              <SwiperSlide key={b._id}>
                <BannerImage banner={b}/>
              </SwiperSlide>
            ))}
          </Swiper>
        ) : demo ? (
          <Swiper
            modules={[Autoplay, Pagination]}
            pagination={{clickable:true}}
            autoplay={{delay:5000,disableOnInteraction:false}}
            loop
          >
            {slides.map(slide => (
              <SwiperSlide key={slide.title}>
                <div className={`demo-hero ${slide.color}`}>
                  <div className="hero-copy">
                    <small>{slide.eyebrow}</small>
                    <h1>{slide.title}</h1>
                    <p>{slide.description}</p>

                    <button
                      onClick={() => onCategory(slide.category)}
                    >
                      Shop Now <ArrowRight size={17}/>
                    </button>
                  </div>

                  <div className="hero-art">{slide.icon}</div>
                </div>
              </SwiperSlide>
            ))}
          </Swiper>
        ) : (
          <div className="demo-hero gold">
            <div className="hero-copy">
              <h1>Welcome to Nuurmart</h1>
              <p>Discover our collection.</p>
            </div>
          </div>
        )}

      </div>

      <div className="hero-side">
        {sideBanner ? (
          <BannerImage banner={sideBanner}/>
        ) : (
          <div className="side-promotion">
            <small>NUURMART COLLECTION</small>
            <h2>Natural Goodness<br/>Every Day</h2>
            <span className="side-art">🌾</span>
            <button onClick={() => onCategory("combo")}>
              Explore Collection <ArrowRight size={15}/>
            </button>
          </div>
        )}
      </div>

    </section>
  );
}
