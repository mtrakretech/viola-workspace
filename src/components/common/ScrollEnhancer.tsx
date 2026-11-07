import React, { useEffect } from 'react';

/**
 * ScrollEnhancer:
 * 1. Removes all scroll lines visually while maintaining smooth, unrestricted scrolling.
 * 2. Allows mouse wheel scrolling on horizontal rows (e.g. tools cards row, stories row, filter chips).
 * 3. Enables mouse click-and-drag scrolling (drag-to-scroll) just like mobile touch gestures.
 * 4. Ensures native touch gesture responsiveness without scrollbar interference.
 */
export const ScrollEnhancer: React.FC = () => {
  useEffect(() => {
    // Helper to find the nearest horizontally scrollable ancestor
    const findHorizontalScrollContainer = (el: HTMLElement | null): HTMLElement | null => {
      let curr = el;
      while (curr && curr !== document.body && curr !== document.documentElement) {
        const style = window.getComputedStyle(curr);
        const overflowX = style.overflowX;
        const isHorizontalScrollable =
          (overflowX === 'auto' || overflowX === 'scroll') &&
          curr.scrollWidth > curr.clientWidth + 2;

        if (isHorizontalScrollable) {
          return curr;
        }
        curr = curr.parentElement;
      }
      return null;
    };

    // 1. MOUSE WHEEL SCROLLING FOR HORIZONTAL SECTIONS
    const handleWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      const container = findHorizontalScrollContainer(target);

      if (!container) return;

      // Check if this container is primarily horizontal (not vertical scrollable or at least horizontal is requested)
      const style = window.getComputedStyle(container);
      const isVerticalScrollable =
        (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
        container.scrollHeight > container.clientHeight + 4;

      // If user uses Shift+Wheel or trackpad horizontal delta
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        return; // Allow native horizontal delta
      }

      // If container is mainly horizontal (or vertical is not scrollable further)
      if (!isVerticalScrollable || Math.abs(e.deltaY) > 0) {
        const delta = e.deltaY;
        const canScrollLeft = container.scrollLeft > 0;
        const canScrollRight =
          container.scrollLeft < container.scrollWidth - container.clientWidth - 1;

        if ((delta < 0 && canScrollLeft) || (delta > 0 && canScrollRight)) {
          e.preventDefault();
          container.scrollLeft += delta;
        }
      }
    };

    // 2. MOUSE DRAG-TO-SCROLL (TOUCH-LIKE SWIPING WITH MOUSE)
    let isDown = false;
    let startX = 0;
    let startY = 0;
    let initialScrollLeft = 0;
    let activeContainer: HTMLElement | null = null;
    let hasDragged = false;

    const handleMouseDown = (e: MouseEvent) => {
      // Primary button only (left click)
      if (e.button !== 0) return;

      const target = e.target as HTMLElement | null;
      if (!target) return;

      // Skip inputs, textareas, or contenteditables
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable ||
        target.closest('input, textarea, [contenteditable="true"]')
      ) {
        return;
      }

      const container = findHorizontalScrollContainer(target);
      if (!container) return;

      isDown = true;
      activeContainer = container;
      startX = e.clientX;
      startY = e.clientY;
      initialScrollLeft = container.scrollLeft;
      hasDragged = false;
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDown || !activeContainer) return;

      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const distance = Math.hypot(dx, dy);

      // Threshold before considering it an actual drag gesture
      if (distance > 5) {
        hasDragged = true;
        activeContainer.scrollLeft = initialScrollLeft - dx;
        activeContainer.style.cursor = 'grabbing';
        activeContainer.style.userSelect = 'none';
      }
    };

    const handleMouseUp = () => {
      if (isDown && activeContainer) {
        if (hasDragged) {
          // If dragged, suppress the immediate click event so child buttons are not triggered
          const suppressClick = (clickEvent: MouseEvent) => {
            clickEvent.stopImmediatePropagation();
            clickEvent.preventDefault();
            window.removeEventListener('click', suppressClick, true);
          };
          window.addEventListener('click', suppressClick, true);
          setTimeout(() => {
            window.removeEventListener('click', suppressClick, true);
          }, 60);
        }

        activeContainer.style.cursor = '';
        activeContainer.style.userSelect = '';
      }

      isDown = false;
      activeContainer = null;
      hasDragged = false;
    };

    // Attach passive: false so we can preventDefault for horizontal wheel translation
    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  return null;
};

export default ScrollEnhancer;
