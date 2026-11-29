/**
 * Drag and drop reordering of the items of a list, with a mouse, a finger or
 * a stylus (pointer events). Replaces jQuery UI's sortable, which doesn't
 * support touch screens.
 *
 * The dragged item follows the pointer; a placeholder shows where it will be
 * dropped. The drop index is the number of other items placed before the
 * pointer:
 * - "vertical" lists: items whose middle is above the pointer;
 * - "grid" lists, wrapping in rows: items on rows above the pointer, and
 *   items left of it on its row.
 */
export type SortableOptions = {
  /** Items that can be dragged, and among which they are dropped. */
  items: string;
  /**
   * Where a drag can start in an item. Optional with a mouse: then the whole
   * item. Touch drags start from the handle only, so that a finger can still
   * scroll the list; without a handle, a touch drag starts anywhere.
   */
  handle?: string;
  /** Class of the placeholder that shows where the item will be dropped. */
  placeholder: string;
  layout: "vertical" | "grid";
  /** The item moved from fromIndex to toIndex. Not called if it didn't move. */
  onUpdate: (item: HTMLElement, fromIndex: number, toIndex: number) => void;
  /** A drag ended, whether the item moved or not. */
  onStop?: () => void;
};

/** Screen pixels a mouse moves before a press turns into a drag. */
const MOUSE_DRAG_DISTANCE = 4;

type DragState = {
  pointerId: number;
  item: HTMLElement;
  fromIndex: number;
  startX: number;
  startY: number;
  /** Pointer position in the item when the drag started. */
  grabX: number;
  grabY: number;
  started: boolean;
  placeholder: HTMLElement | null;
};

export class Sortable {
  container: HTMLElement;
  options: SortableOptions;
  drag: DragState | null = null;

  constructor(container: HTMLElement, options: SortableOptions) {
    this.container = container;
    this.options = options;
    this.onPointerDown_ = this.onPointerDown_.bind(this);
    this.onPointerMove_ = this.onPointerMove_.bind(this);
    this.onPointerUp_ = this.onPointerUp_.bind(this);
    this.onPointerCancel_ = this.onPointerCancel_.bind(this);
    container.addEventListener("pointerdown", this.onPointerDown_);
  }

  destroy(): void {
    this.cancel_();
    this.container.removeEventListener("pointerdown", this.onPointerDown_);
  }

  getItems_(): HTMLElement[] {
    // The placeholder may share the class of the items: leave it out.
    return Array.from(
      this.container.querySelectorAll<HTMLElement>(this.options.items)
    ).filter((item) => !item.hasAttribute("data-sortable-placeholder"));
  }

  onPointerDown_(event: PointerEvent): void {
    if (this.drag || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }
    const target = event.target as HTMLElement;
    const item = target.closest<HTMLElement>(this.options.items);
    if (!item || !this.container.contains(item)) {
      return;
    }
    const handle = this.options.handle
      ? target.closest(this.options.handle)
      : null;
    const isTouch = event.pointerType !== "mouse";
    if (this.options.handle && isTouch && !handle) {
      return;
    }
    if (!handle && target.closest("input, select, textarea, button, a")) {
      // Let form controls and buttons inside items work.
      return;
    }

    const rect = item.getBoundingClientRect();
    this.drag = {
      pointerId: event.pointerId,
      item,
      fromIndex: this.getItems_().indexOf(item),
      startX: event.clientX,
      startY: event.clientY,
      grabX: event.clientX - rect.left,
      grabY: event.clientY - rect.top,
      started: false,
      placeholder: null
    };
    window.addEventListener("pointermove", this.onPointerMove_);
    window.addEventListener("pointerup", this.onPointerUp_);
    window.addEventListener("pointercancel", this.onPointerCancel_);

    if (isTouch) {
      // A finger on a handle drags at once; no text selection or scrolling.
      event.preventDefault();
      this.start_(event);
    }
  }

  onPointerMove_(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }
    if (!drag.started) {
      const distance = Math.hypot(
        event.clientX - drag.startX,
        event.clientY - drag.startY
      );
      if (distance < MOUSE_DRAG_DISTANCE) {
        return;
      }
      this.start_(event);
    }
    event.preventDefault();
    this.moveTo_(event.clientX, event.clientY);
  }

  start_(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag) {
      return;
    }
    drag.started = true;
    const item = drag.item;
    const rect = item.getBoundingClientRect();

    const placeholder = document.createElement(item.tagName);
    placeholder.className = this.options.placeholder;
    placeholder.setAttribute("data-sortable-placeholder", "true");
    placeholder.style.width = rect.width + "px";
    placeholder.style.height = rect.height + "px";
    item.parentNode?.insertBefore(placeholder, item);
    drag.placeholder = placeholder;

    // The item leaves the flow and follows the pointer.
    item.classList.add("sortable-dragging");
    item.style.position = "fixed";
    item.style.zIndex = "10000";
    item.style.width = rect.width + "px";
    item.style.height = rect.height + "px";
    item.style.pointerEvents = "none";
    document.body.classList.add("sortable-active");
    this.moveTo_(event.clientX, event.clientY);
  }

  moveTo_(clientX: number, clientY: number): void {
    const drag = this.drag;
    if (!drag || !drag.placeholder) {
      return;
    }
    drag.item.style.left = clientX - drag.grabX + "px";
    drag.item.style.top = clientY - drag.grabY + "px";

    const others = this.getItems_().filter((item) => item !== drag.item);
    const index = this.getDropIndex_(others, clientX, clientY);
    const reference = others[index];
    const parent = drag.placeholder.parentNode;
    if (!parent) {
      return;
    }
    if (reference) {
      if (drag.placeholder.nextSibling !== reference) {
        reference.parentNode?.insertBefore(drag.placeholder, reference);
      }
    } else if (others.length) {
      const last = others[others.length - 1];
      last.parentNode?.insertBefore(drag.placeholder, last.nextSibling);
    }
  }

  /** How many of the other items are before the pointer. */
  getDropIndex_(others: HTMLElement[], x: number, y: number): number {
    let count = 0;
    for (const item of others) {
      const rect = item.getBoundingClientRect();
      if (this.options.layout === "vertical") {
        if (rect.top + rect.height / 2 < y) {
          count++;
        }
      } else if (
        y > rect.bottom ||
        (y >= rect.top && x > rect.left + rect.width / 2)
      ) {
        count++;
      }
    }
    return count;
  }

  onPointerUp_(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }
    this.removeListeners_();
    this.drag = null;
    if (!drag.started || !drag.placeholder) {
      return;
    }
    const placeholder = drag.placeholder;
    placeholder.parentNode?.insertBefore(drag.item, placeholder);
    placeholder.remove();
    this.resetItem_(drag.item);

    const toIndex = this.getItems_().indexOf(drag.item);
    if (toIndex !== drag.fromIndex && toIndex !== -1) {
      this.options.onUpdate(drag.item, drag.fromIndex, toIndex);
    }
    this.options.onStop?.();
  }

  onPointerCancel_(event: PointerEvent): void {
    if (this.drag && event.pointerId === this.drag.pointerId) {
      this.cancel_();
    }
  }

  /** Puts the item back where it was. */
  cancel_(): void {
    const drag = this.drag;
    this.removeListeners_();
    this.drag = null;
    if (drag && drag.placeholder) {
      drag.placeholder.parentNode?.insertBefore(drag.item, drag.placeholder);
      drag.placeholder.remove();
      this.resetItem_(drag.item);
      this.options.onStop?.();
    }
  }

  resetItem_(item: HTMLElement): void {
    item.classList.remove("sortable-dragging");
    item.style.position = "";
    item.style.zIndex = "";
    item.style.width = "";
    item.style.height = "";
    item.style.left = "";
    item.style.top = "";
    item.style.pointerEvents = "";
    document.body.classList.remove("sortable-active");
  }

  removeListeners_(): void {
    window.removeEventListener("pointermove", this.onPointerMove_);
    window.removeEventListener("pointerup", this.onPointerUp_);
    window.removeEventListener("pointercancel", this.onPointerCancel_);
  }
}
