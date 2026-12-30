import { Events } from "@/Events";
import { app } from "@/app";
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

export class ToolController {
  tools: BaseTool[];
  toolIconBuilder: ToolIconBuilder;
  currentSelectedTool: BaseTool | undefined;

  constructor() {
    this.tools = [
      new SimplePen(),
      new PaintBucket(),
      new ColorSwap(),
      new Eraser(),
      new Stroke(),
      new Rectangle(),
      new Circle(),
      new PlantShapeTool(),
      new Move(),
      new ShapeSelect(),
      new RectangleSelect(),
      new LassoSelect(),
      new Lighten(),
      new PaletteShade(),
      new DitheringTool(),
      new Blur(),
      new ColorPicker(),
      new GuideTool()
    ];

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
      "[data-tool-id=" + tool.toolId + "]"
    );
    toolElement.classList.add("selected");
    toolElement.classList.toggle(
      "palette-shade-darken",
      tool instanceof PaletteShade && tool.darkenMode
    );

    $.publish(Events.TOOL_SELECTED, [tool]);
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
