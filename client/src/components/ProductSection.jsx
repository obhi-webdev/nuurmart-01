import { ArrowRight, Gift } from "lucide-react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Pagination } from "swiper/modules";

import ProductCard from "./ProductCard";

export default function ProductSection({
  title,
  products,
  combo = false,
  showEmpty = false,
  layout = "slider",
  wishlist = [],
  onView,
  ...actions
}) {

  if (!products.length && !showEmpty) return null;

  return (
    <section className={
      `product-section ${combo ? "combo-section" : ""}`
    }>

      <div className="section-heading">

        <h2>
          {combo && <span className="gift-icon"><Gift size={20}/></span>}
          {title}
        </h2>

        {onView && (
          <button onClick={onView}>
            {combo ? "View All Combos" : "VIEW ALL ITEMS"}
            <ArrowRight size={17}/>
          </button>
        )}

      </div>

      {products.length ? (
        layout === "grid" || layout === "horizontal" ? (

          <div className={
            layout === "horizontal"
              ? "top-selling-grid"
              : "product-grid"
          }>
            {products.map(product=>(
              <ProductCard
                key={product._id}
                product={product}
                horizontal={layout==="horizontal"}
                wished={wishlist.includes(String(product._id))}
                {...actions}
              />
            ))}
          </div>

        ) : (

      <Swiper
        modules={[Pagination]}
        pagination={{clickable:true}}
        spaceBetween={18}
        slidesPerView={2}
        breakpoints={{
          640:{slidesPerView:3},
          900:{slidesPerView:4},
          1200:{slidesPerView:5}
        }}
      >
        {products.map(product => (
          <SwiperSlide key={product._id}>
            <ProductCard
              product={product}
              wished={wishlist.includes(String(product._id))}
              {...actions}
            />
          </SwiperSlide>
        ))}
      </Swiper>

        )

      ) : (

        <div className="nm-catalog-empty">
          Products coming soon.
        </div>

      )}

    </section>
  );
}
