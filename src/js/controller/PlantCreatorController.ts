import { Events } from "@/Events";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import { I18n } from "@/i18n/I18n";
import {
  BARK_COLORS,
  DEFAULT_PLANT,
  DETAIL_AMOUNTS,
  DETAIL_COLORS,
  LEAF_COLORS,
  PLANT_MODELS,
  PLANT_SIZES,
  type PlantColor,
  type PlantState,
  createPlantPiskel,
  drawPlant,
  fixPlant,
  getModel,
  getPlantSize,
  pickModel
} from "@/model/plant/PlantCreator";
import { BlobUtils } from "@/utils/BlobUtils";
import { CanvasUtils } from "@/utils/CanvasUtils";
import { Dom } from "@/utils/Dom";
import { FileUtils } from "@/utils/FileUtils";
import { escapeHtml } from "@/utils/core";

const STATE_KEY = "pixeltools.plant.state";
/** Variants offered under the preview. */
const VARIANT_COUNT = 6;

const pickRandom = <T>(choices: T[]): T =>
  choices[Math.floor(Math.random() * choices.length)];
const createSeed = (): number => Math.floor(Math.random() * 1e6);

/** The plant creator of the Studio: trees and bushes ready to use. */
export class PlantCreatorController {
  piskelController: PublicPiskelController;
  root: HTMLElement;
  state: PlantState;
  variants: number[] = [];
  /** Closes the Studio, back to the editor. */
  onDone: () => void;

  constructor(
    piskelController: PublicPiskelController,
    root: HTMLElement,
    onDone: () => void
  ) {
    this.piskelController = piskelController;
    this.root = root;
    this.onDone = onDone;
    this.state = readState();
    root.addEventListener("click", this.onClick_.bind(this));
  }

  /** Called each time the screen opens. */
  show(): void {
    if (!this.variants.length) {
      this.createVariants_();
      this.renderOptions_();
    }
    this.update_();
  }

  drawPreview(canvas: HTMLCanvasElement): void {
    drawOn(canvas, { ...this.state, size: "medium", shadow: "no" });
  }

  onClick_(evt: MouseEvent): void {
    const button = (evt.target as HTMLElement).closest<HTMLElement>("button");
    if (!button) {
      return;
    }
    const { plantAction, plantKey, plantValue, plantSeed } = button.dataset;
    if (plantAction) {
      this.onAction_(plantAction);
    } else if (plantSeed) {
      this.setState_({ ...this.state, seed: Number(plantSeed) });
    } else if (plantKey === "model") {
      this.state = pickModel(this.state, getModel(plantValue || ""));
      this.createVariants_();
      this.setState_(this.state);
    } else if (plantKey) {
      this.setState_(fixPlant({ ...this.state, [plantKey]: plantValue }));
    }
  }

  onAction_(action: string): void {
    if (action === "variants") {
      this.state = { ...this.state, seed: createSeed() };
      this.createVariants_();
      this.setState_(this.state);
    } else if (action === "random") {
      const model = pickRandom(PLANT_MODELS);
      this.state = {
        ...pickModel(this.state, model),
        leaf: pickRandom(LEAF_COLORS).id,
        amount: pickRandom(DETAIL_AMOUNTS).id,
        detail: pickRandom(DETAIL_COLORS).id,
        seed: createSeed()
      };
      this.createVariants_();
      this.setState_(this.state);
    } else if (action === "open") {
      this.openInEditor_();
    } else if (action === "export") {
      this.exportPng_();
    }
  }

  setState_(state: PlantState): void {
    this.state = state;
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
      // Private browsing: the plant is simply not kept.
    }
    this.update_();
  }

  /** The current plant first, then others with the same settings. */
  createVariants_(): void {
    this.variants = [this.state.seed];
    while (this.variants.length < VARIANT_COUNT) {
      this.variants.push(createSeed());
    }
  }

  el_<T extends HTMLElement>(selector: string): T {
    return Dom.getElement<T>(selector, this.root);
  }

  renderOptions_(): void {
    const chips = (key: string, choices: { id: string; label: string }[]) =>
      `<div class="studio-choice-row">${choices
        .map(
          ({ id, label }) =>
            `<button type="button" class="studio-chip" data-plant-key="${key}" data-plant-value="${id}">${escapeHtml(I18n.t(label))}</button>`
        )
        .join("")}</div>`;
    const swatches = (key: string, choices: PlantColor[]) =>
      `<div class="studio-choice-row">${choices
        .map(({ id, label, colors }) => {
          const name = escapeHtml(I18n.t(label));
          return `<button type="button" class="studio-swatch" data-plant-key="${key}" data-plant-value="${id}" title="${name}" aria-label="${name}" style="background: linear-gradient(135deg, ${colors[3]} 50%, ${colors[1]} 50%)"></button>`;
        })
        .join("")}</div>`;
    const group = (key: string, title: string, content: string) =>
      `<div class="studio-group" data-plant-group="${key}"><h3 class="studio-group-title">${escapeHtml(I18n.t(title))}</h3>${content}</div>`;
    const models = PLANT_MODELS.map(
      ({ id, label }) =>
        `<button type="button" class="studio-piece" data-plant-key="model" data-plant-value="${id}"><canvas></canvas><span>${escapeHtml(I18n.t(label))}</span></button>`
    ).join("");

    this.el_(".plant-options").innerHTML = `<div class="studio-panel">${[
      group(
        "model",
        "Model",
        `<div class="studio-pieces plant-models">${models}</div>`
      ),
      group("leaf", "Foliage", swatches("leaf", LEAF_COLORS)),
      group("bark", "Trunk", swatches("bark", BARK_COLORS)),
      group(
        "amount",
        "Fruits or flowers",
        chips("amount", DETAIL_AMOUNTS) + swatches("detail", DETAIL_COLORS)
      ),
      group("size", "Size", chips("size", PLANT_SIZES)),
      group(
        "shadow",
        "Shadow on the ground",
        chips("shadow", [
          { id: "yes", label: "Yes" },
          { id: "no", label: "No" }
        ])
      )
    ].join("")}</div>`;
    this.root
      .querySelectorAll<HTMLElement>('[data-plant-key="model"]')
      .forEach((button) => {
        const canvas = button.querySelector("canvas");
        const model = getModel(button.dataset.plantValue || "");
        if (canvas) {
          drawOn(canvas, pickModel({ size: "medium", shadow: "no" }, model));
        }
      });
  }

  update_(): void {
    drawOn(this.el_<HTMLCanvasElement>(".plant-big"), this.state);
    const [width, height] = getPlantSize(this.state);
    this.el_(".plant-size").textContent = `${width} × ${height} px`;

    const strip = this.el_(".plant-variants");
    strip.textContent = "";
    this.variants.forEach((seed, i) => {
      const button = document.createElement("button");
      const canvas = document.createElement("canvas");
      button.type = "button";
      button.dataset.plantSeed = String(seed);
      button.setAttribute("aria-label", `${I18n.t("Variant")} ${i + 1}`);
      button.setAttribute("aria-pressed", String(seed === this.state.seed));
      drawOn(canvas, { ...this.state, seed });
      button.appendChild(canvas);
      strip.appendChild(button);
    });

    const values: Record<string, string | number> = this.state;
    this.root
      .querySelectorAll<HTMLElement>("[data-plant-key]")
      .forEach((button) => {
        const isChosen =
          values[button.dataset.plantKey || ""] === button.dataset.plantValue;
        button.setAttribute("aria-pressed", String(isChosen));
      });
    // A bush has no trunk to color.
    const { kind } = getModel(this.state.model);
    this.el_('[data-plant-group="bark"]').hidden =
      kind === "bush" || kind === "hedge";
  }

  exportPng_(): void {
    const canvas = CanvasUtils.createCanvas(1, 1);
    drawOn(canvas, this.state);
    const [width, height] = getPlantSize(this.state);
    const fileName = `${this.state.model}-${width}x${height}.png`;
    BlobUtils.canvasToBlob(canvas, (blob) =>
      FileUtils.downloadAsFile(blob, fileName)
    );
    $.publish(Events.SHOW_NOTIFICATION, [
      { content: I18n.t("Plant exported: ") + fileName, hideDelay: 3000 }
    ]);
  }

  openInEditor_(): void {
    const warning =
      "This will replace your current animation, are you sure you want to continue?";
    if (!window.confirm(I18n.t(warning))) {
      return;
    }
    const name = I18n.t(getModel(this.state.model).label);
    this.piskelController.setPiskel(
      createPlantPiskel(this.state, name, {
        shadow: I18n.t("Shadow"),
        leaf: I18n.t("Foliage"),
        bark: I18n.t("Trunk"),
        detail: I18n.t("Fruits or flowers")
      })
    );
    this.onDone();
    $.publish(Events.SHOW_NOTIFICATION, [
      {
        content: I18n.t("The plant is in the editor: one layer per part."),
        hideDelay: 3000
      }
    ]);
  }
}

const readState = (): PlantState => {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(STATE_KEY) ?? "null"
    );
    return saved && typeof saved === "object" ? fixPlant(saved) : DEFAULT_PLANT;
  } catch {
    return DEFAULT_PLANT;
  }
};

const drawOn = (canvas: HTMLCanvasElement, state: PlantState): void => {
  const [width, height] = getPlantSize(state);
  canvas.width = width;
  canvas.height = height;
  const context = Dom.getContext2d(canvas);
  drawPlant(state).forEach(({ x, y, color }) => {
    context.fillStyle = color;
    context.fillRect(x, y, 1, 1);
  });
};
