"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { cn } from '@/util/utils';

// Create a client-side only useLayoutEffect
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

// The button appears once the page is scrolled more than this many pixels
const SCROLL_THRESHOLD_PX = 400;

const BACK_TO_TOP_ANNOUNCEMENT = 'Back to top is now available.';

export interface BackToTopProps {
  className?: string;
}

export function BackToTop({ className }: BackToTopProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [liveRegionText, setLiveRegionText] = useState('');
  const buttonRef = useRef<HTMLButtonElement>(null);
  const prevVisibleRef = useRef(false);

  useIsomorphicLayoutEffect(() => {
    const updateVisibility = () => {
      const shouldShow = window.scrollY > SCROLL_THRESHOLD_PX;
      setIsVisible((prev) => (prev === shouldShow ? prev : shouldShow));
    };

    // Synchronize with the current scroll position on mount so restored
    // scroll positions are reflected immediately.
    updateVisibility();

    window.addEventListener('scroll', updateVisibility, { passive: true });

    return () => {
      window.removeEventListener('scroll', updateVisibility);
    };
  }, []);

  useEffect(() => {
    if (isVisible && !prevVisibleRef.current) {
      setLiveRegionText(BACK_TO_TOP_ANNOUNCEMENT);
    } else if (!isVisible && prevVisibleRef.current) {
      setLiveRegionText('');
    }
    prevVisibleRef.current = isVisible;
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible && document.activeElement === buttonRef.current) {
      buttonRef.current?.blur();
    }
  }, [isVisible]);

  const handleClick = useCallback(() => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, []);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        id="back-to-top"
        data-back-to-top
        aria-label="Back to top"
        aria-hidden={!isVisible}
        tabIndex={isVisible ? 0 : -1}
        onClick={handleClick}
        className={cn(
          'back-to-top grid h-12 w-12 place-items-center rounded-full border border-primary/20 bg-primary text-primary-foreground shadow-lg hover:bg-primary/90 active:translate-y-0.5',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          isVisible
            ? 'is-visible opacity-100 translate-y-0'
            : 'opacity-0 translate-y-3 pointer-events-none',
          className
        )}
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" />
        </svg>
        <span className="sr-only">Back to top</span>
      </button>
      <div id="back-to-top-status" aria-live="polite" className="sr-only">
        {liveRegionText}
      </div>
    </>
  );
}
