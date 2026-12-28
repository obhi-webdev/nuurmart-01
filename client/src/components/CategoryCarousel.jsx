import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from "react";

import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play
} from "lucide-react";

const SPEED = 36;

export default function CategoryCarousel({
  categories = [],
  onCategory
}) {

  const trackRef = useRef(null);
  const cycleRef = useRef(0);
  const hoverRef = useRef(false);
  const focusRef = useRef(false);
  const pointerRef = useRef(false);
  const holdUntil = useRef(0);

  const [loop, setLoop] = useState(false);
  const [paused, setPaused] = useState(false);

  const signature = categories.map(
    item => item._id || item.slug
  ).join("|");

  useLayoutEffect(() => {

    const track = trackRef.current;

    if (!track) return;

    function measure() {

      const originals = track.querySelectorAll(
        '[data-category-original="true"]'
      );

      if (!originals.length) return;

      const first = originals[0];
      const last = originals[originals.length - 1];

      const width =
        last.getBoundingClientRect().right -
        first.getBoundingClientRect().left;

      const canLoop =
        originals.length > 1 &&
        width > track.clientWidth + 2;

      if (canLoop !== loop) {
        setLoop(canLoop);
        return;
      }

      if (!canLoop) {
        cycleRef.current = 0;
        track.scrollLeft = 0;
        return;
      }

      const cycle =
        first.getBoundingClientRect().left -
        track.firstElementChild.getBoundingClientRect().left;

      if (cycle > 0 && cycle !== cycleRef.current) {
        cycleRef.current = cycle;
        track.scrollLeft = cycle;
      }

    }

    measure();

    const observer = new ResizeObserver(measure);

    observer.observe(track);

    if (track.firstElementChild) {
      observer.observe(track.firstElementChild);
    }

    return () => {
      observer.disconnect();
      cycleRef.current = 0;
    };

  }, [signature, loop]);

  useEffect(() => {

    if (!loop || paused) return;

    const track = trackRef.current;

    if (!track) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    let frame;
    let previous = performance.now();
    let remainder = 0;

    function animate(now) {

      const elapsed = Math.min(now - previous, 50);

      previous = now;

      const canMove =
        !document.hidden &&
        !reducedMotion.matches &&
        !hoverRef.current &&
        !focusRef.current &&
        !pointerRef.current &&
        now >= holdUntil.current;

      const cycle = cycleRef.current;

      if (canMove && cycle > 0) {

        if (track.scrollLeft >= cycle * 2) {
          track.scrollLeft -= cycle;
        } else if (track.scrollLeft < cycle) {
          track.scrollLeft += cycle;
        }

        remainder += SPEED * elapsed / 1000;

        const distance = Math.floor(remainder);

        if (distance > 0) {
          track.scrollLeft += distance;
          remainder -= distance;
        }

      } else {

        remainder = 0;

      }

      frame = requestAnimationFrame(animate);

    }

    frame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(frame);

  }, [loop, paused, signature]);

  useEffect(() => {

    function release() {
      pointerRef.current = false;
      holdUntil.current = performance.now() + 2200;
    }

    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);

    return () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
    };

  }, []);

  function move(direction) {

    const track = trackRef.current;
    const cycle = cycleRef.current;

    if (!track || !cycle) return;

    holdUntil.current = performance.now() + 2400;

    if (track.scrollLeft >= cycle * 2) {
      track.scrollLeft -= cycle;
    } else if (track.scrollLeft < cycle) {
      track.scrollLeft += cycle;
    }

    const distance = cycle / categories.length * 2;

    track.scrollBy({

      left: direction * distance,

      behavior: window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches ? "auto" : "smooth"

    });

  }

  if (!categories.length) return null;

  const groups = loop ? [0, 1, 2] : [1];

  return (

    <section className="featured-categories">

      <h2 className="center-heading">
        Shop by Category
      </h2>

      <div
        className="category-wrapper"
        onPointerEnter={event => {
          if (event.pointerType !== "touch") {
            hoverRef.current = true;
          }
        }}
        onPointerLeave={() => {
          hoverRef.current = false;
        }}
      >

        {loop && (

          <button
            type="button"
            className="category-arrow left"
            aria-label="Previous categories"
            onClick={() => move(-1)}
          >
            <ChevronLeft size={18}/>
          </button>

        )}

        <div
          className="category-track nm-auto-category-track"
          ref={trackRef}
          aria-label="Product categories"
          onPointerDown={() => {
            pointerRef.current = true;
          }}
          onWheel={() => {
            holdUntil.current = performance.now() + 2200;
          }}
          onFocusCapture={() => {
            focusRef.current = true;
          }}
          onBlurCapture={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              focusRef.current = false;
            }
          }}
        >

          {groups.map(group =>
            categories.map(item => (

              <button
                type="button"
                className="category-item"
                key={group + "-" + (item._id || item.slug)}
                data-category-original={
                  group === 1 ? "true" : "false"
                }
                aria-hidden={group !== 1 ? true : undefined}
                tabIndex={group === 1 ? 0 : -1}
                onClick={() => onCategory(item.slug)}
              >

                <div className="category-image">

                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                    />
                  ) : (
                    <span>{item.icon || "🌿"}</span>
                  )}

                </div>

                <span>{item.name}</span>

              </button>

            ))
          )}

        </div>

        {loop && (

          <button
            type="button"
            className="category-arrow right"
            aria-label="Next categories"
            onClick={() => move(1)}
          >
            <ChevronRight size={18}/>
          </button>

        )}

      </div>

      {loop && (

        <div className="nm-category-controls">

          <button
            type="button"
            className="nm-category-pause"
            aria-label={
              paused ? "Play category slider" : "Pause category slider"
            }
            onClick={() => setPaused(value => !value)}
          >
            {paused ? <Play size={14}/> : <Pause size={14}/>}
            {paused ? "Play" : "Pause"}
          </button>

        </div>

      )}

    </section>

  );

}
