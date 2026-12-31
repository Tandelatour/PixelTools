import { Constants } from "@/Constants";
import { Events } from "@/Events";
import type { JQueryEvent } from "@/lib/jquery-1.8.0";
import type { Frame } from "@/model/Frame";
import { CachedFrameProcessor } from "@/model/frame/CachedFrameProcessor";
import type { RenderedFrame } from "@/model/frame/RenderedFrame";
import { CanvasRenderer } from "@/rendering/CanvasRenderer";
import { I18n } from "@/i18n/I18n";
import { CanvasUtils } from "@/utils/CanvasUtils";
import { Dom } from "@/utils/Dom";
import { TagUtils } from "@/utils/TagUtils";
import { UserSettings } from "@/utils/UserSettings";
import { Sortable } from "@/widgets/Sortable";
import { assertInitialized } from "@/utils/core";
import type { PublicPiskelController } from "./piskel/PublicPiskelController";

const ACTION = {
  SELECT: "select",
  CLONE: "clone",
  DELETE: "delete",
  NEW_FRAME: "newframe",
  TOGGLE: "toggle"
};

export class FramesListController {
  piskelController: PublicPiskelController;
  container: HTMLElement;
  previewList: HTMLElement;
  redrawFlag: boolean;
  regenerateDomFlag: boolean;
  justDropped: boolean;
  cachedFrameProcessor: CachedFrameProcessor<HTMLCanvasElement>;
  previewListScroller: HTMLElement | undefined;
  zoom: number | undefined;
  tiles: HTMLElement[] | undefined;
  addFrameTile: HTMLDivElement | null | undefined;
  resizeTimer: number | undefined;
  sortable: Sortable | undefined;
  /**
   * Frame range selected with shift+click, from the anchor to the clicked
   * frame. Null when a single frame is selected.
   */
  rangeAnchor: number | null = null;
  rangeEnd: number | null = null;
  rangeBar: HTMLElement;

  constructor(
    piskelController: PublicPiskelController,
    container: HTMLElement
  ) {
    this.piskelController = piskelController;
    this.container = container;
    this.previewList = Dom.getElement<HTMLElement>("#preview-list", container);
    this.rangeBar = Dom.getElement<HTMLElement>(".frame-range-bar", container);
    this.refreshZoom_();

    this.redrawFlag = true;
    this.regenerateDomFlag = true;
    this.justDropped = false;

    this.cachedFrameProcessor = new CachedFrameProcessor<HTMLCanvasElement>();
    this.cachedFrameProcessor.setFrameProcessor(
      this.frameToPreviewCanvas_.bind(this)
    );
    this.cachedFrameProcessor.setOutputCloner(
      this.clonePreviewCanvas_.bind(this)
    );

    this.initDragndropBehavior_();
  }

  init(): void {
    $.subscribe(Events.TOOL_RELEASED, this.flagForRedraw_.bind(this));
    $.subscribe(Events.PISKEL_RESET, () => this.flagForRedraw_(true));
    $.subscribe(Events.USER_SETTINGS_CHANGED, this.flagForRedraw_.bind(this));

    $.subscribe(Events.PISKEL_RESET, this.refreshZoom_.bind(this));

    this.previewListScroller = Dom.getElement<HTMLElement>(
      "#preview-list-scroller"
    );
    this.previewListScroller.addEventListener(
      "scroll",
      this.updateScrollerOverflows.bind(this)
    );
    this.container.addEventListener("click", this.onContainerClick_.bind(this));
    Dom.getElement<HTMLElement>("#timeline-actions").addEventListener(
      "click",
      this.onTimelineActionClick_.bind(this)
    );
    this.rangeBar.addEventListener("click", this.onRangeBarClick_.bind(this));
    this.updateScrollerOverflows();
  }

  flagForRedraw_(regenerateDom?: JQueryEvent | boolean): void {
    this.redrawFlag = true;

    if (regenerateDom) {
      this.regenerateDomFlag = true;
    }
  }

  refreshZoom_(): void {
    this.zoom = this.calculateZoom_();
  }

  render(): void {
    if (this.redrawFlag) {
      if (this.regenerateDomFlag) {
        this.tiles = [];
        this.addFrameTile = null;
        this.createPreviews_();

        this.regenerateDomFlag = false;
      }

      this.updatePreviews_();
      this.redrawFlag = false;
    }
  }

  updateScrollerOverflows(): void {
    const scroller = assertInitialized(
      this.previewListScroller,
      "previewListScroller"
    );
    const scrollerHeight = scroller.offsetHeight;
    const scrollTop = scroller.scrollTop;
    const scrollerContentHeight = this.previewList.offsetHeight;
    const treshold = Dom.getElement<HTMLElement>(
      ".top-overflow",
      this.container
    ).offsetHeight;
    let overflowTop = false;
    let overflowBottom = false;

    if (scrollerHeight < scrollerContentHeight) {
      if (scrollTop > treshold) {
        overflowTop = true;
      }
      const scrollBottom = scrollerContentHeight - scrollTop - scrollerHeight;
      if (scrollBottom > treshold) {
        overflowBottom = true;
      }
    }
    this.container.classList.toggle("top-overflow-visible", overflowTop);
    this.container.classList.toggle("bottom-overflow-visible", overflowBottom);
  }

  onContainerClick_(event: Event): void {
    const target = Dom.getParentWithData(
      event.target as HTMLElement,
      "tileAction"
    );
    if (!target) {
      return;
    }
    const action = target.dataset.tileAction;
    const index = parseInt(String(target.dataset.tileNumber), 10);
    if (action !== ACTION.SELECT) {
      // Adding, removing or moving frames shifts the indexes of the range.
      this.clearRange_();
    }

    if (action === ACTION.CLONE) {
      this.piskelController.duplicateFrameAt(index);
      const clonedTile = this.createPreviewTile_(index + 1);
      this.previewList.insertBefore(
        clonedTile,
        assertInitialized(this.tiles, "tiles")[index].nextSibling
      );
      assertInitialized(this.tiles, "tiles").splice(index, 0, clonedTile);
      this.updateScrollerOverflows();
    } else if (action === ACTION.DELETE) {
      this.piskelController.removeFrameAt(index);
      this.previewList.removeChild(
        assertInitialized(this.tiles, "tiles")[index]
      );
      assertInitialized(this.tiles, "tiles").splice(index, 1);
      this.updateScrollerOverflows();
    } else if (action === ACTION.SELECT && !this.justDropped) {
      if ((event as MouseEvent).shiftKey) {
        if (this.rangeAnchor === null) {
          this.rangeAnchor = this.piskelController.getCurrentFrameIndex();
        }
        this.rangeEnd = index;
      } else {
        this.clearRange_();
      }
      this.piskelController.setCurrentFrameIndex(index);
    } else if (action === ACTION.NEW_FRAME) {
      this.piskelController.addFrame();
      const newtile = this.createPreviewTile_(
        assertInitialized(this.tiles, "tiles").length
      );
      assertInitialized(this.tiles, "tiles").push(newtile);
      this.previewList.insertBefore(
        newtile,
        assertInitialized(this.addFrameTile, "addFrameTile")
      );
      this.updateScrollerOverflows();
    } else if (action == ACTION.TOGGLE) {
      this.piskelController.toggleFrameVisibilityAt(index);
    }

    this.flagForRedraw_();
  }

  /** The buttons beside the row of frames act on the selected one. */
  onTimelineActionClick_(event: Event): void {
    const button = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-timeline-action]"
    );
    const tiles = assertInitialized(this.tiles, "tiles");
    const tile = tiles[this.piskelController.getCurrentFrameIndex()];
    const action = button?.dataset.timelineAction;
    if (action === ACTION.NEW_FRAME) {
      this.addFrameTile?.click();
    } else if (action) {
      tile?.querySelector<HTMLElement>(`[data-tile-action=${action}]`)?.click();
    }
  }

  updateTimeline_(): void {
    const count = this.piskelController.getFrameCount();
    const index = this.piskelController.getCurrentFrameIndex();
    Dom.getElement<HTMLElement>("#timeline-count").textContent =
      `${index + 1} / ${count}`;
    Dom.getElement<HTMLButtonElement>(
      `#timeline-actions [data-timeline-action=${ACTION.DELETE}]`
    ).disabled = count < 2;
    // Follow the selection, without moving the page around it.
    const scroller = this.previewListScroller;
    const tile = assertInitialized(this.tiles, "tiles")[index];
    if (scroller && scroller.scrollWidth > scroller.clientWidth) {
      const left = tile.offsetLeft - scroller.offsetLeft;
      if (
        left < scroller.scrollLeft ||
        left + tile.offsetWidth > scroller.scrollLeft + scroller.clientWidth
      ) {
        scroller.scrollLeft = left - scroller.clientWidth / 2;
      }
    }
  }

  updatePreviews_(): void {
    let i;
    let length;

    for (
      i = 0, length = assertInitialized(this.tiles, "tiles").length;
      i < length;
      i++
    ) {
      // Remove selected class
      assertInitialized(this.tiles, "tiles")[i].classList.remove("selected");

      // Remove toggle class
      Dom.getElement<HTMLElement>(
        ".tile-count",
        assertInitialized(this.tiles, "tiles")[i]
      ).classList.remove("toggled");

      // Update tile numbers
      assertInitialized(this.tiles, "tiles")[i].setAttribute(
        "data-tile-number",
        String(i)
      );
      Dom.getElement<HTMLElement>(
        ".tile-count",
        assertInitialized(this.tiles, "tiles")[i]
      ).innerHTML = String(i + 1);
      Dom.getElement<HTMLInputElement>(
        ".frame-duration-input",
        assertInitialized(this.tiles, "tiles")[i]
      ).value = String(Math.round(this.piskelController.getFrameDuration(i)));

      // Update visibility
      if (this.piskelController.hasVisibleFrameAt(i)) {
        Dom.getElement<HTMLElement>(
          ".tile-count",
          assertInitialized(this.tiles, "tiles")[i]
        ).classList.add("toggled");
      }

      // Check if any tile is updated
      const hash = this.piskelController
        .getCurrentLayer()
        .getFrameAt(i)
        .getHash();
      if (
        assertInitialized(this.tiles, "tiles")[i].getAttribute(
          "data-tile-hash"
        ) !== hash
      ) {
        if (assertInitialized(this.tiles, "tiles")[i].querySelector("canvas")) {
          Dom.getElement<HTMLElement>(
            ".canvas-container",
            assertInitialized(this.tiles, "tiles")[i]
          ).replaceChild(
            this.getCanvasForFrame(
              this.piskelController.getCurrentLayer().getFrameAt(i)
            ),
            Dom.getElement("canvas", assertInitialized(this.tiles, "tiles")[i])
          );
        } else {
          Dom.getElement<HTMLElement>(
            ".canvas-container",
            assertInitialized(this.tiles, "tiles")[i]
          ).appendChild(
            this.getCanvasForFrame(
              this.piskelController.getCurrentLayer().getFrameAt(i)
            )
          );
        }
      }
    }

    this.updateRangeAndTags_();

    // Hide/Show buttons if needed
    const buttons = this.container.querySelectorAll<HTMLElement>(
      ".delete-frame-action, .dnd-action"
    );
    const display =
      this.piskelController.getFrameCount() > 1 ? "block" : "none";
    for (i = 0, length = buttons.length; i < length; i++) {
      buttons[i].style.display = display;
    }

    // Add selected class
    assertInitialized(this.tiles, "tiles")[
      this.piskelController.getCurrentFrameIndex()
    ].classList.add("selected");
    this.updateTimeline_();
  }

  createPreviews_(): void {
    this.previewList.innerHTML = "";

    // Manually remove tooltips since mouseout events were shortcut by the DOM refresh:
    const tooltips = document.querySelectorAll(".tooltip");
    Array.prototype.forEach.call(tooltips, function (tooltip) {
      tooltip.parentNode.removeChild(tooltip);
    });

    const frameCount = this.piskelController.getFrameCount();

    for (let i = 0; i < frameCount; i++) {
      const tile = this.createPreviewTile_(i);
      this.previewList.appendChild(tile);
      assertInitialized(this.tiles, "tiles")[i] = tile;
    }
    // Append 'new empty frame' button
    const newFrameButton = document.createElement("div");
    newFrameButton.id = "add-frame-action";
    newFrameButton.className = "add-frame-action";
    newFrameButton.setAttribute("data-tile-action", ACTION.NEW_FRAME);
    newFrameButton.setAttribute("data-test-id", "add-frame-button");
    newFrameButton.innerHTML =
      '<div class="add-frame-action-icon icon-frame-plus-white">' +
      '</div><div class="label">' +
      I18n.t("Add new frame") +
      "</div>";
    this.previewList.appendChild(newFrameButton);
    this.addFrameTile = newFrameButton;

    this.updateScrollerOverflows();
  }

  /**
   * Frames are reordered by dragging: from the handle with a finger, from
   * anywhere on the tile with a mouse.
   */
  initDragndropBehavior_(): void {
    this.sortable = new Sortable(this.previewList, {
      items: ".preview-tile",
      handle: ".dnd-action",
      placeholder: "preview-tile preview-tile-drop-proxy",
      // A row under the drawing, or a column in the phone drawer.
      layout: "grid",
      onUpdate: this.onUpdate_.bind(this),
      onStop: this.onSortableStop_.bind(this)
    });
  }

  onUpdate_(_item: HTMLElement, fromIndex: number, toIndex: number): void {
    this.clearRange_();
    this.piskelController.moveFrame(fromIndex, toIndex);
    this.piskelController.setCurrentFrameIndex(toIndex);

    const tile = assertInitialized(this.tiles, "tiles").splice(fromIndex, 1)[0];
    assertInitialized(this.tiles, "tiles").splice(toIndex, 0, tile);
    this.flagForRedraw_();
  }

  /**
   * @private
   */
  onSortableStop_(): void {
    this.justDropped = true;

    this.resizeTimer = window.setTimeout(() => {
      this.justDropped = false;
    }, 200);
  }

  /**
   * @private
   */
  createPreviewTile_(tileNumber: number): HTMLLIElement {
    const currentFrame = this.piskelController
      .getCurrentLayer()
      .getFrameAt(tileNumber);

    const previewTileRoot = document.createElement("li");
    previewTileRoot.setAttribute("data-tile-number", String(tileNumber));
    previewTileRoot.setAttribute("data-tile-hash", currentFrame.getHash());
    previewTileRoot.setAttribute("data-tile-action", ACTION.SELECT);
    previewTileRoot.classList.add("preview-tile");
    previewTileRoot.setAttribute("data-test-id", "frame-tile");
    if (this.piskelController.getCurrentFrame() == currentFrame) {
      previewTileRoot.classList.add("selected");
    }

    const canvasContainer = document.createElement("div");
    canvasContainer.classList.add(
      "canvas-container",
      UserSettings.get(UserSettings.CANVAS_BACKGROUND)
    );

    const height =
      assertInitialized(this.zoom, "zoom") *
      this.piskelController.getCurrentFrame().getHeight();
    const horizontalMargin = (Constants.PREVIEW_FILM_SIZE - height) / 2;
    canvasContainer.style.marginTop = horizontalMargin + "px";

    const width =
      assertInitialized(this.zoom, "zoom") *
      this.piskelController.getCurrentFrame().getWidth();
    const verticalMargin = (Constants.PREVIEW_FILM_SIZE - width) / 2;
    canvasContainer.style.marginLeft = verticalMargin + "px";
    canvasContainer.style.marginRight = verticalMargin + "px";

    // Add canvas background and canvas
    const canvasBackground = document.createElement("div");
    canvasBackground.className = "canvas-background";
    canvasContainer.appendChild(canvasBackground);
    canvasContainer.appendChild(this.getCanvasForFrame(currentFrame));
    previewTileRoot.appendChild(canvasContainer);

    // Add clone button
    const cloneFrameButton = document.createElement("button");
    cloneFrameButton.setAttribute("rel", "tooltip");
    cloneFrameButton.setAttribute("data-placement", "right");
    cloneFrameButton.setAttribute("data-tile-number", String(tileNumber));
    cloneFrameButton.setAttribute("data-tile-action", ACTION.CLONE);
    cloneFrameButton.setAttribute("title", "Duplicate this frame");
    cloneFrameButton.className =
      "tile-overlay duplicate-frame-action icon-frame-duplicate-white";
    cloneFrameButton.setAttribute("data-test-id", "duplicate-frame-button");
    previewTileRoot.appendChild(cloneFrameButton);

    // Add delete button
    const deleteButton = document.createElement("button");
    deleteButton.setAttribute("rel", "tooltip");
    deleteButton.setAttribute("data-placement", "right");
    deleteButton.setAttribute("title", "Delete this frame");
    deleteButton.setAttribute("data-tile-number", String(tileNumber));
    deleteButton.setAttribute("data-tile-action", ACTION.DELETE);
    deleteButton.className =
      "tile-overlay delete-frame-action icon-frame-recyclebin-white";
    deleteButton.setAttribute("data-test-id", "delete-frame-button");
    previewTileRoot.appendChild(deleteButton);

    // Add 'dragndrop handle'.
    const dndHandle = document.createElement("div");
    dndHandle.className = "tile-overlay dnd-action icon-frame-dragndrop-white";
    previewTileRoot.appendChild(dndHandle);

    // Add tile count
    const tileCount = document.createElement("button");
    tileCount.setAttribute("rel", "tooltip");
    tileCount.setAttribute("title", "Toggle for preview");
    tileCount.setAttribute("data-tile-number", String(tileNumber));
    tileCount.setAttribute("data-tile-action", ACTION.TOGGLE);
    tileCount.className = "tile-overlay tile-count toggle-frame-action";
    tileCount.setAttribute("data-test-id", "toggle-frame-button");
    tileCount.innerHTML = String(tileNumber + 1);
    previewTileRoot.appendChild(tileCount);

    const durationControl = document.createElement("label");
    durationControl.className = "frame-duration-control";
    durationControl.title = "Durée de cette frame en millisecondes";
    const durationInput = document.createElement("input");
    durationInput.type = "number";
    durationInput.min = "1";
    durationInput.step = "1";
    durationInput.className = "frame-duration-input";
    durationInput.value = String(
      Math.round(this.piskelController.getFrameDuration(tileNumber))
    );
    durationInput.setAttribute(
      "aria-label",
      "Durée de la frame en millisecondes"
    );
    durationInput.addEventListener("click", (event) => event.stopPropagation());
    durationInput.addEventListener("change", () => {
      const index = parseInt(String(previewTileRoot.dataset.tileNumber), 10);
      this.piskelController.setFrameDuration(
        index,
        parseInt(durationInput.value, 10)
      );
    });
    durationControl.appendChild(durationInput);
    const durationUnit = document.createElement("span");
    durationUnit.textContent = "ms";
    durationControl.appendChild(durationUnit);
    previewTileRoot.appendChild(durationControl);

    return previewTileRoot;
  }

  /** The selected frame range, ordered, or null for a single frame. */
  getSelectedRange(): { from: number; to: number } | null {
    if (this.rangeAnchor === null || this.rangeEnd === null) {
      return null;
    }
    const count = this.piskelController.getFrameCount();
    const from = Math.min(this.rangeAnchor, this.rangeEnd);
    const to = Math.max(this.rangeAnchor, this.rangeEnd);
    if (from === to || to >= count) {
      return null;
    }
    return { from, to };
  }

  clearRange_(): void {
    if (this.rangeAnchor !== null || this.rangeEnd !== null) {
      this.rangeAnchor = null;
      this.rangeEnd = null;
      this.flagForRedraw_();
    }
  }

  onRangeBarClick_(event: Event): void {
    const button = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-range-action]"
    );
    const range = this.getSelectedRange();
    if (!button || !range) {
      return;
    }
    const action = button.dataset.rangeAction;
    this.clearRange_();
    if (action === "duplicate") {
      this.piskelController.duplicateFrameRange(range.from, range.to);
    } else if (action === "delete") {
      this.piskelController.removeFrameRange(range.from, range.to);
    } else if (action === "tag") {
      const tags = TagUtils.clone(this.piskelController.getTags());
      tags.push({
        name: TagUtils.nextName(tags, I18n.t("Tag")),
        from: range.from,
        to: range.to,
        direction: "forward",
        color: TagUtils.nextColor(tags)
      });
      this.piskelController.setTags(tags);
    }
    this.flagForRedraw_(true);
  }

  /** Range highlight, range bar, and the strips of the tags on the tiles. */
  updateRangeAndTags_(): void {
    const tiles = assertInitialized(this.tiles, "tiles");
    const range = this.getSelectedRange();
    const tags = this.piskelController.getTags();

    tiles.forEach((tile, index) => {
      tile.classList.toggle(
        "in-range",
        range !== null && index >= range.from && index <= range.to
      );

      tile.querySelector(".frame-tag-strips")?.remove();
      tile.querySelector(".frame-tag-label")?.remove();
      const tileTags = TagUtils.getTagsAt(tags, index);
      if (!tileTags.length) {
        return;
      }
      const strips = document.createElement("div");
      strips.className = "frame-tag-strips";
      tileTags.forEach((tag) => {
        const strip = document.createElement("div");
        strip.className = "frame-tag-strip";
        strip.style.backgroundColor = tag.color;
        strip.title = tag.name;
        strips.appendChild(strip);
      });
      tile.appendChild(strips);

      const startingTag = tileTags.find((tag) => tag.from === index);
      if (startingTag) {
        const label = document.createElement("div");
        label.className = "frame-tag-label";
        label.setAttribute("data-test-id", "frame-tag-label");
        label.style.backgroundColor = startingTag.color;
        label.textContent = startingTag.name;
        tile.appendChild(label);
      }
    });

    this.rangeBar.hidden = range === null;
    if (range) {
      Dom.getElement<HTMLElement>(
        ".frame-range-label",
        this.rangeBar
      ).textContent =
        I18n.t("Frames") + " " + (range.from + 1) + "–" + (range.to + 1);
    }
  }

  getCanvasForFrame(frame: Frame): HTMLCanvasElement {
    const canvas = this.cachedFrameProcessor.get(frame, this.zoom);
    return canvas;
  }

  frameToPreviewCanvas_(frame: Frame | RenderedFrame): HTMLCanvasElement {
    const canvasRenderer = new CanvasRenderer(
      frame,
      assertInitialized(this.zoom, "zoom")
    );
    canvasRenderer.drawTransparentAs(Constants.TRANSPARENT_COLOR);
    const canvas = canvasRenderer.render();
    canvas.classList.add("tile-view", "canvas");
    return canvas;
  }

  clonePreviewCanvas_(canvas: HTMLCanvasElement): HTMLCanvasElement {
    const clone = CanvasUtils.clone(canvas);
    clone.classList.add("tile-view", "canvas");
    return clone;
  }

  /**
   * Calculate the preview zoom depending on the piskel size
   */
  calculateZoom_(): number {
    const frame = this.piskelController.getCurrentFrame();
    const frameSize = Math.max(frame.getHeight(), frame.getWidth());

    return Constants.PREVIEW_FILM_SIZE / frameSize;
  }
}
