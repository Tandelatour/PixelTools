import { app } from "@/app";
import { I18n } from "@/i18n/I18n";
import {
  PERFORMANCE_LIMITS,
  type PerformanceReport
} from "@/service/performance/PerformanceReport";
import { AbstractDialogController } from "./AbstractDialogController";

type Factor = "resolution" | "layers" | "frames" | "colors";

export class PerformanceInfoController extends AbstractDialogController {
  init(): void {
    super.init();
    const report = app.performanceReportService?.getCurrentReport();
    if (report) {
      this.showReport_(report);
    }
  }

  /** Writes the sprite's values next to each factor and flags the ones over the limit. */
  showReport_(report: PerformanceReport): void {
    const side = Math.sqrt(PERFORMANCE_LIMITS.pixels);
    const max = "max.";
    const values: Record<Factor, string> = {
      resolution: `${report.width}×${report.height} (${max} ${side}×${side})`,
      layers: `${report.layersCount} (${max} ${PERFORMANCE_LIMITS.layers})`,
      frames: `${report.framesCount} (${max} ${PERFORMANCE_LIMITS.frames})`,
      colors: `${report.colorsCount} (${max} ${PERFORMANCE_LIMITS.colors})`
    };
    (Object.keys(values) as Factor[]).forEach((factor) => {
      const item = document.querySelector<HTMLElement>(
        `.performance-factors [data-factor="${factor}"]`
      );
      if (!item) {
        return;
      }
      item.classList.toggle("exceeded", report[factor]);
      const value = item.querySelector<HTMLElement>(
        ".performance-factor-value"
      );
      if (value) {
        value.textContent = values[factor];
      }
    });
    const overall = document.querySelector<HTMLElement>(
      ".performance-overall-message"
    );
    if (overall) {
      overall.style.display = report.overall ? "" : "none";
    }
  }
}
