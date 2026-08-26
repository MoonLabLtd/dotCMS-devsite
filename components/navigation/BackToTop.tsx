"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/util/utils";
import { Config } from "@/util/config";

const SHOW_THRESHOLD = 400;
const HIDE_THRESHOLD = 200;

type BackToTopProps = {
  showThreshold?: number;
  hideThreshold?: number;
};

/**
 * Pure visibility transition helper. Returns the next visibility state after
 * applying the 400px show / 200px hide hysteresis gap so the button never
 * flickers near the threshold.
 */
export function shouldShow(
  scrollY: number,
  showThreshold: number,
  hideThreshold: number,
  current: boolean
): boolean {
  if (!current && scrollY >= showThreshold) return true;
  if (current && scrollY <= hideThreshold) return false;
  return current;
}

export function BackToTop({
  showThreshold = SHOW_THRESHOLD,
  hideThreshold = HIDE_THRESHOLD,
}: BackToTopProps) {
  const pathname = usePathname();
  const [isVisible, setIsVisible] = useState(false);
  const rafId = useRef<number | null>(null);

  useEffect(() => {
    if (!Config.BackToTopEnabled || pathname !== "/") return;

    const update = () => {
      rafId.current = null;
      const y = window.scrollY || window.pageYOffset || 0;
      setIsVisible((prev) => shouldShow(y, showThreshold, hideThreshold, prev));
    };

    const schedule = () => {
      if (rafId.current === null) {
        rafId.current = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    return () => {
      if (rafId.current !== null) {
        window.cancelAnimationFrame(rafId.current);
      }
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pathname, showThreshold, hideThreshold]);

  const handleBackToTop = () => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    window.scrollTo({
      top: 0,
      behavior: reduceMotion ? "instant" : "smooth",
    });
  };

  if (!Config.BackToTopEnabled || pathname !== "/") return null;

  return (
    <Button
      type="button"
      aria-label="Back to top"
      onClick={handleBackToTop}
      tabIndex={isVisible ? undefined : -1}
      variant="outline"
      className={cn(
        "fixed bottom-6 right-6 z-30 min-h-11 rounded-full px-4 shadow-md",
        "gap-2 transition-[opacity,transform] duration-200",
        "max-md:bottom-4 max-md:right-4",
        isVisible
          ? "translate-y-0 opacity-100"
          : "pointer-events-none translate-y-3 opacity-0"
      )}
      data-visible={isVisible}
    >
      <ArrowUp aria-hidden="true" className="size-4 text-primary" />
      <span>Back to top</span>
    </Button>
  );
}