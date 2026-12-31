import { Events } from "@/Events";
import { app } from "@/app";
import { I18n } from "@/i18n/I18n";
import type { JQueryEvent } from "@/lib/jquery-1.8.0";
import { ToolIconBuilder } from "@/tools/ToolIconBuilder";
import { Shortcuts } from "@/service/keyboard/Shortcuts";
import type { BaseTool } from "@/tools/drawing/BaseTool";
import { Blur } from "@/tools/drawing/Blur";
import { Circle } from "@/tools/drawing/Circle";
import { ColorPicker } from "@/tools/drawing/ColorPicker";
import { ColorSwap } from "@/tools/drawing/ColorSwap";
import { DitheringTool } from "@/tools/drawing/DitheringTool";
import { Eraser } from "@/tools/drawing/Eraser";
import { GuideTool } from "@/tools/drawing/GuideTool";
import { Lighten } from "@/tools/drawing/Lighten";
import { PaletteShade } from "@/tools/drawing/PaletteShade";
import { Move } from "@/tools/drawing/Move";
import { PaintBucket } from "@/tools/drawing/PaintBucket";
import { PlantShapeTool } from "@/tools/drawing/PlantShapeTool";
import { Rectangle } from "@/tools/drawing/Rectangle";
import { SimplePen } from "@/tools/drawing/SimplePen";
import { Stroke } from "@/tools/drawing/Stroke";
import { LassoSelect } from "@/tools/drawing/selection/LassoSelect";
import { RectangleSelect } from "@/tools/drawing/selection/RectangleSelect";
import { ShapeSelect } from "@/tools/drawing/selection/ShapeSelect";
import { ArrayUtils } from "@/utils/Array";
import { Dom } from "@/utils/Dom";
import { assertInitialized } from "@/utils/core";

/**
 * The tools, by family. The tool column shows one tool per family, the last
 * one used; the bar over the drawing shows the others of its family.
 */
const TOOL_GROUPS: (new () => BaseTool)[][] = [
  [SimplePen],
  [Eraser],
  [PaintBucket, ColorSwap],
  [Stroke, Rectangle, Circle, PlantShapeTool],
  [Lighten, PaletteShade, DitheringTool, Blur],
  [RectangleSelect, LassoSelect, ShapeSelect],
  [Move],
  [ColorPicker],
  [GuideTool]
];

export class ToolController {
  tools: BaseTool[];
  /** The tool the column shows for each family. */
  shownTools_: Set<string> = new Set();
  toolIconBuilder: ToolIconBuilder;
  currentSelectedTool: BaseTool | undefined;

  constructor() {
    this.tools = TOOL_GROUPS.flatMap((group) =>
      group.map((Tool) => new Tool())
    );

    this.toolIconBuilder = new ToolIconBuilder();
  }

  /**
   * @public
   */
  init(): void {
    this.createToolsDom_();
    this.addKeyboardShortcuts_();

    // Initialize tool:
    // Set SimplePen as default selected tool:
    this.selectTool_(this.tools[0]);
    // Activate listener on tool panel:
    const toolSection = Dom.getElement<HTMLElement>("#tool-section");
    toolSection.addEventListener(
      "mousedown",
      this.onToolIconClicked_.bind(this)
    );

    // The other tools of the family, in the bar over the drawing.
    Dom.getElement<HTMLElement>("#tool-options").addEventListener(
      "click",
      this.onToolIconClicked_.bind(this)
    );

    $.subscribe(Events.SELECT_TOOL, this.onSelectToolEvent_.bind(this));
    $.subscribe(Events.SHORTCUTS_CHANGED, this.createToolsDom_.bind(this));
    $.subscribe(
      Events.MIRROR_MODE_CHANGED,
      this.updateMirrorModeUi_.bind(this)
    );
  }

  /**
   * @private
   */
  activateToolOnStage_(tool: BaseTool): void {
    const stage = document.body;
    const previousSelectedToolClass = stage.dataset.selectedToolClass;
    if (previousSelectedToolClass) {
      stage.classList.remove(previousSelectedToolClass);
      stage.classList.remove(Move.TOOL_ID);
    }
    const toolId = assertInitialized(tool.toolId, "toolId");
    stage.classList.add(toolId);
    stage.dataset.selectedToolClass = toolId;
  }

  onSelectToolEvent_(_event: JQueryEvent, toolId: string): void {
    const tool = this.getToolById_(toolId);
    if (tool) {
      this.selectTool_(tool);
    }
  }

  /**
   * @private
   */
  selectTool_(tool: BaseTool): void {
    if (tool instanceof PaletteShade && this.currentSelectedTool !== tool) {
      tool.resetDirection();
    }
    this.currentSelectedTool = tool;
    this.activateToolOnStage_(this.currentSelectedTool);

    const selectedToolElement = document.querySelector(
      "#tool-section .tool-icon.selected"
    );
    if (selectedToolElement) {
      selectedToolElement.classList.remove("selected");
      selectedToolElement.classList.remove("palette-shade-darken");
    }

    const toolElement = Dom.getElement<HTMLElement>(
      "#tools-container [data-tool-id=" + tool.toolId + "]"
    );
    toolElement.classList.add("selected");
    toolElement.classList.toggle(
      "palette-shade-darken",
      tool instanceof PaletteShade && tool.darkenMode
    );

    this.updateToolOptions_(tool);

    $.publish(Events.TOOL_SELECTED, [tool]);
  }

  /** The name of the tool, its family and the pen size over the drawing. */
  updateToolOptions_(tool: BaseTool): void {
    const group = this.getGroup_(tool);
    const ids = group.map((other) => String(other.toolId));
    ids.forEach((id) => this.shownTools_.delete(id));
    this.shownTools_.add(String(tool.toolId));
    this.updateShownTools_();

    const options = Dom.getElement<HTMLElement>("#tool-options");
    Dom.getElement<HTMLElement>(".tool-options-name", options).textContent =
      I18n.t(tool.getHelpText() ?? "");
    const family = Dom.getElement<HTMLElement>(".tool-options-family", options);
    family.hidden = group.length < 2;
    family.innerHTML =
      group.length < 2
        ? ""
        : group
            .map((other) => this.toolIconBuilder.createIcon(other, "bottom"))
            .join("");
    family.querySelectorAll<HTMLElement>("[data-tool-id]").forEach((icon) => {
      icon.removeAttribute("data-test-id");
      icon.classList.toggle("selected", icon.dataset.toolId === tool.toolId);
      icon.classList.toggle(
        "palette-shade-darken",
        icon.dataset.toolId === tool.toolId &&
          tool instanceof PaletteShade &&
          tool.darkenMode
      );
    });
    options.classList.toggle("no-pen-size", !tool.supportsDynamicPenSize());
  }

  getGroup_(tool: BaseTool): BaseTool[] {
    // Some tools extend others: compare the classes themselves.
    const classes =
      TOOL_GROUPS.find((group) =>
        group.some((Tool) => tool.constructor === Tool)
      ) ?? [];
    return this.tools.filter((other) =>
      classes.some((Tool) => other.constructor === Tool)
    );
  }

  /** Mark the tools left out of the column (the phone shows them all). */
  updateShownTools_(): void {
    document
      .querySelectorAll<HTMLElement>("#tools-container [data-tool-id]")
      .forEach((icon) =>
        icon.classList.toggle(
          "tool-in-family",
          !this.shownTools_.has(String(icon.dataset.toolId))
        )
      );
  }

  /**
   * @private
   */
  onToolIconClicked_(evt: Event): void {
    const target = evt.target as HTMLElement;
    if (Dom.getParentWithData(target, "mirrorMode")) {
      app.mirrorModeService?.toggle();
      return;
    }
    const clickedTool = Dom.getParentWithData(target, "toolId");

    if (clickedTool) {
      const toolId = String(clickedTool.dataset.toolId);
      const tool = this.getToolById_(toolId);
      if (tool) {
        if (tool instanceof PaletteShade && this.currentSelectedTool === tool) {
          tool.toggleDirection();
        }
        this.selectTool_(tool);
      }
    }
  }

  onKeyboardShortcut_(toolId: string): void {
    const tool = this.getToolById_(toolId);
    if (tool !== null) {
      this.selectTool_(tool);
    }
  }

  getToolById_(toolId: string): BaseTool | null {
    return ArrayUtils.find(this.tools, function (tool: BaseTool) {
      return tool.toolId == toolId;
    });
  }

  /**
   * @private
   */
  createToolsDom_(): void {
    let html = "";
    for (let i = 0; i < this.tools.length; i++) {
      const tool = this.tools[i];
      html += this.toolIconBuilder.createIcon(tool);
    }
    const container = Dom.getElement<HTMLElement>("#tools-container");
    container.innerHTML = html + this.createMirrorModeDom_();
    if (!this.shownTools_.size) {
      TOOL_GROUPS.forEach(([First]) => {
        const tool = this.tools.find((t) => t.constructor === First);
        this.shownTools_.add(String(tool?.toolId));
      });
    }
    this.updateShownTools_();
    this.updateMirrorModeUi_();
  }

  createMirrorModeDom_(): string {
    return [
      '<li class="tool-icon icon-tool-vertical-mirror-pen mirror-mode-toggle"',
      ' data-mirror-mode="true" title="Vertical symmetry mode (V)"',
      ' rel="tooltip" data-placement="right"></li>'
    ].join("");
  }

  updateMirrorModeUi_(): void {
    document
      .querySelector(".mirror-mode-toggle")
      ?.classList.toggle("selected", !!app.mirrorModeService?.enabled);
  }

  addKeyboardShortcuts_(): void {
    for (let i = 0; i < this.tools.length; i++) {
      const tool = this.tools[i];
      assertInitialized(
        app.shortcutService,
        "shortcutService"
      ).registerShortcut(
        assertInitialized(tool.shortcut, "shortcut"),
        this.onKeyboardShortcut_.bind(
          this,
          assertInitialized(tool.toolId, "toolId")
        )
      );
    }
    assertInitialized(app.shortcutService, "shortcutService").registerShortcut(
      Shortcuts.TOOL.MIRROR_PEN,
      () => {
        app.mirrorModeService?.toggle();
      }
    );
  }
}
