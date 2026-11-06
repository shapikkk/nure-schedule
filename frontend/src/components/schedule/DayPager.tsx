import * as React from "react";

type Props = {
  dates: Date[];
  activeIndex: number;
  onActiveChange: (index: number) => void;
  renderDay: (date: Date, index: number) => React.ReactNode;
};

/**
 * Swipeable one-day-per-screen pager built on native scroll-snap rather than a
 * JS drag handler, so it keeps the platform's own momentum, rubber-banding and
 * accessibility. Height animates to the active page so short days don't leave a
 * tall void below them.
 */
export function DayPager({ dates, activeIndex, onActiveChange, renderDay }: Props) {
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const pageRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const [height, setHeight] = React.useState<number>();
  // Set while we drive the scroll ourselves, so passing over intermediate pages
  // doesn't feed a new active index back in and fight the animation.
  const locked = React.useRef(false);

  const scrollToIndex = React.useCallback((index: number, smooth: boolean) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const left = index * scroller.clientWidth;
    if (Math.abs(scroller.scrollLeft - left) < 2) return;

    locked.current = true;
    scroller.scrollTo({ left, behavior: smooth ? "smooth" : "auto" });

    const release = () => {
      locked.current = false;
      scroller.removeEventListener("scrollend", release);
    };
    scroller.addEventListener("scrollend", release);
    // Fallback for engines without `scrollend`.
    setTimeout(release, smooth ? 500 : 50);
  }, []);

  React.useEffect(() => {
    scrollToIndex(activeIndex, true);
  }, [activeIndex, scrollToIndex]);

  // A new date set (period change) starts over at the requested page, no glide.
  React.useEffect(() => {
    scrollToIndex(activeIndex, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dates.length, scrollToIndex]);

  const handleScroll = () => {
    const scroller = scrollerRef.current;
    if (!scroller || locked.current || scroller.clientWidth === 0) return;
    const index = Math.round(scroller.scrollLeft / scroller.clientWidth);
    const clamped = Math.min(dates.length - 1, Math.max(0, index));
    if (clamped !== activeIndex) onActiveChange(clamped);
  };

  // Track the active page's natural height, including async content growth.
  React.useLayoutEffect(() => {
    const page = pageRefs.current[activeIndex];
    if (!page) return;
    const measure = () => setHeight(page.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(page);
    return () => observer.disconnect();
  }, [activeIndex, dates]);

  return (
    <div
      ref={scrollerRef}
      onScroll={handleScroll}
      style={{ height }}
      className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain transition-[height] duration-300 ease-out"
    >
      {dates.map((date, i) => (
        <div key={date.getTime()} className="w-full shrink-0 snap-center snap-always px-4">
          <div
            ref={(el) => {
              pageRefs.current[i] = el;
            }}
            className="pb-3"
            // Inactive pages stay in the flow so the snap geometry and scroll
            // position hold, but `inert` keeps them out of the tab order and the
            // accessibility tree -- aria-hidden alone would leave focusable
            // links stranded inside a hidden subtree.
            inert={i !== activeIndex}
          >
            {renderDay(date, i)}
          </div>
        </div>
      ))}
    </div>
  );
}
