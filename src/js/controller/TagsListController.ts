import { Events } from "@/Events";
import { app } from "@/app";
import { I18n } from "@/i18n/I18n";
import { Dom } from "@/utils/Dom";
import {
  type FrameTag,
  TAG_DIRECTIONS,
  type TagDirection,
  TagUtils
} from "@/utils/TagUtils";
import type { PublicPiskelController } from "./piskel/PublicPiskelController";

const DIRECTION_LABELS: Record<TagDirection, string> = {
  forward: "→ Forward",
  reverse: "← Reverse",
  pingpong: "↔ Ping-pong"
};

/**
 * The tags panel: create, rename and delete tags, change their frames and
 * direction, and pick the tag the animated preview plays.
 */
export class TagsListController {
  piskelController: PublicPiskelController;
  container: HTMLElement;
  list: HTMLElement;
  previewSelect: HTMLSelectElement;
  emptyMessage: HTMLElement;
  /** Index of the tag the preview plays, null for all frames. */
  previewTagIndex: number | null = null;
  renderedKey = "";

  constructor(piskelController: PublicPiskelController) {
    this.piskelController = piskelController;
    this.container = Dom.getElement<HTMLElement>(".tags-list-container");
    this.list = Dom.getElement<HTMLElement>(".tags-list", this.container);
    this.previewSelect = Dom.getElement<HTMLSelectElement>(
      ".tags-preview-select",
      this.container
    );
    this.emptyMessage = Dom.getElement<HTMLElement>(
      ".tags-empty",
      this.container
    );
  }

  init(): void {
    Dom.getElement<HTMLElement>(
      ".tags-add-button",
      this.container
    ).addEventListener("click", () => this.addTag_());
    this.previewSelect.addEventListener("change", () => {
      const value = this.previewSelect.value;
      this.setPreviewTag_(value === "" ? null : parseInt(value, 10));
    });
    this.list.addEventListener("change", this.onListChange_.bind(this));
    this.list.addEventListener("click", this.onListClick_.bind(this));

    $.subscribe(Events.PISKEL_RESET, () => this.render_());
    this.render_();
  }

  getTags_(): FrameTag[] {
    return this.piskelController.getTags();
  }

  /** New tag on the selected frame range, or on the current frame. */
  addTag_(): void {
    const tags = TagUtils.clone(this.getTags_());
    const range = app.framesListController?.getSelectedRange() || null;
    const current = this.piskelController.getCurrentFrameIndex();
    tags.push({
      name: TagUtils.nextName(tags, I18n.t("Tag")),
      from: range ? range.from : current,
      to: range ? range.to : current,
      direction: "forward",
      color: TagUtils.nextColor(tags)
    });
    this.piskelController.setTags(tags);
    // Rename it at once.
    const inputs =
      this.list.querySelectorAll<HTMLInputElement>(".tag-name-input");
    const input = inputs[inputs.length - 1];
    if (input) {
      input.focus();
      input.select();
    }
  }

  onListChange_(event: Event): void {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    const row = target.closest<HTMLElement>("[data-tag-index]");
    if (!row) {
      return;
    }
    const index = parseInt(String(row.dataset.tagIndex), 10);
    const tags = TagUtils.clone(this.getTags_());
    const tag = tags[index];
    if (!tag) {
      return;
    }
    const frameCount = this.piskelController.getFrameCount();
    if (target.classList.contains("tag-name-input")) {
      const name = TagUtils.cleanName(target.value);
      if (!name) {
        target.value = tag.name;
        return;
      }
      tag.name = name;
    } else if (
      target.classList.contains("tag-from-input") ||
      target.classList.contains("tag-to-input")
    ) {
      const value = parseInt(target.value, 10);
      if (!Number.isFinite(value)) {
        this.renderedKey = "";
        this.render_();
        return;
      }
      const frame = Math.min(frameCount, Math.max(1, value)) - 1;
      if (target.classList.contains("tag-from-input")) {
        tag.from = frame;
      } else {
        tag.to = frame;
      }
      const from = Math.min(tag.from, tag.to);
      tag.to = Math.max(tag.from, tag.to);
      tag.from = from;
    } else if (target.classList.contains("tag-direction-select")) {
      const direction = TAG_DIRECTIONS.find((d) => d === target.value);
      if (direction) {
        tag.direction = direction;
      }
    }
    this.piskelController.setTags(tags);
  }

  onListClick_(event: Event): void {
    const target = event.target as HTMLElement;
    const row = target.closest<HTMLElement>("[data-tag-index]");
    if (!row) {
      return;
    }
    const index = parseInt(String(row.dataset.tagIndex), 10);
    const tag = this.getTags_()[index];
    if (!tag) {
      return;
    }
    if (target.closest(".tag-delete-button")) {
      const tags = this.getTags_().filter((_tag, i) => i !== index);
      if (this.previewTagIndex !== null) {
        if (this.previewTagIndex === index) {
          this.setPreviewTag_(null);
        } else if (this.previewTagIndex > index) {
          this.setPreviewTag_(this.previewTagIndex - 1);
        }
      }
      this.piskelController.setTags(tags);
    } else if (target.closest(".tag-play-button")) {
      this.setPreviewTag_(this.previewTagIndex === index ? null : index);
    } else if (target.closest(".tag-color")) {
      this.piskelController.setCurrentFrameIndex(tag.from);
    }
  }

  setPreviewTag_(index: number | null): void {
    this.previewTagIndex = index;
    $.publish(Events.PREVIEW_TAG_CHANGED, [index]);
    this.renderedKey = "";
    this.render_();
  }

  render_(): void {
    const tags = this.getTags_();
    if (this.previewTagIndex !== null && !tags[this.previewTagIndex]) {
      this.previewTagIndex = null;
      $.publish(Events.PREVIEW_TAG_CHANGED, [null]);
    }
    const frameCount = this.piskelController.getFrameCount();
    const key = JSON.stringify([tags, frameCount, this.previewTagIndex]);
    if (key === this.renderedKey) {
      return;
    }
    this.renderedKey = key;

    this.list.textContent = "";
    tags.forEach((tag, index) => {
      this.list.appendChild(this.createRow_(tag, index, frameCount));
    });
    this.emptyMessage.hidden = tags.length > 0;

    this.previewSelect.textContent = "";
    const all = document.createElement("option");
    all.value = "";
    all.textContent = I18n.t("All frames");
    this.previewSelect.appendChild(all);
    tags.forEach((tag, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = tag.name;
      this.previewSelect.appendChild(option);
    });
    this.previewSelect.value =
      this.previewTagIndex === null ? "" : String(this.previewTagIndex);
  }

  createRow_(tag: FrameTag, index: number, frameCount: number): HTMLElement {
    const row = document.createElement("li");
    row.className = "tags-list-item";
    row.dataset.tagIndex = String(index);
    row.setAttribute("data-test-id", "tag-item");
    row.classList.toggle("previewing", this.previewTagIndex === index);

    const header = document.createElement("div");
    header.className = "tag-header";

    const color = document.createElement("button");
    color.type = "button";
    color.className = "tag-color";
    color.style.backgroundColor = tag.color;
    color.title = I18n.t("Go to the first frame of this tag");
    header.appendChild(color);

    const name = document.createElement("input");
    name.type = "text";
    name.className = "tag-name-input";
    name.value = tag.name;
    name.maxLength = 64;
    name.setAttribute("aria-label", I18n.t("Tag name"));
    name.setAttribute("data-test-id", "tag-name-input");
    header.appendChild(name);

    const play = document.createElement("button");
    play.type = "button";
    play.className = "tag-play-button";
    play.textContent = this.previewTagIndex === index ? "■" : "▶";
    play.title = I18n.t("Play only this tag in the preview");
    play.setAttribute("data-test-id", "tag-play-button");
    header.appendChild(play);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "tag-delete-button";
    remove.textContent = "×";
    remove.title = I18n.t("Delete this tag");
    remove.setAttribute("data-test-id", "tag-delete-button");
    header.appendChild(remove);
    row.appendChild(header);

    const details = document.createElement("div");
    details.className = "tag-details";
    details.appendChild(
      this.createFrameInput_("tag-from-input", tag.from, frameCount, "From")
    );
    const dash = document.createElement("span");
    dash.textContent = "–";
    details.appendChild(dash);
    details.appendChild(
      this.createFrameInput_("tag-to-input", tag.to, frameCount, "To")
    );

    const direction = document.createElement("select");
    direction.className = "tag-direction-select";
    direction.setAttribute("aria-label", I18n.t("Direction"));
    direction.setAttribute("data-test-id", "tag-direction-select");
    for (const value of TAG_DIRECTIONS) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = I18n.t(DIRECTION_LABELS[value]);
      direction.appendChild(option);
    }
    direction.value = tag.direction;
    details.appendChild(direction);
    row.appendChild(details);

    return row;
  }

  createFrameInput_(
    className: string,
    frame: number,
    frameCount: number,
    label: string
  ): HTMLInputElement {
    const input = document.createElement("input");
    input.type = "number";
    input.className = "tag-frame-input " + className;
    input.min = "1";
    input.max = String(frameCount);
    input.step = "1";
    input.value = String(frame + 1);
    input.setAttribute("aria-label", I18n.t(label));
    input.setAttribute("data-test-id", className);
    return input;
  }
}
