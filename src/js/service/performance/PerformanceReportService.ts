import { Events } from "@/Events";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import type { CurrentColorsService } from "@/service/CurrentColorsService";
import { PerformanceReport } from "./PerformanceReport";

export class PerformanceReportService {
  piskelController: PublicPiskelController;
  currentColorsService: CurrentColorsService;
  currentReport: PerformanceReport | null;

  constructor(
    piskelController: PublicPiskelController,
    currentColorsService: CurrentColorsService
  ) {
    this.piskelController = piskelController;
    this.currentColorsService = currentColorsService;

    this.currentReport = null;
  }

  init(): void {
    $.subscribe(Events.HISTORY_STATE_SAVED, this.createReport_.bind(this));
    // The used colors are counted asynchronously after each change: check
    // again once they are known, or the report would use the previous count.
    $.subscribe(Events.CURRENT_COLORS_UPDATED, this.createReport_.bind(this));
  }

  createReport_(): void {
    const report = new PerformanceReport(
      this.piskelController.getPiskel(),
      this.currentColorsService.getCurrentColors().length
    );

    const changed = !report.equals(this.currentReport);
    // Always keep the latest counts, shown in the performance dialog.
    this.currentReport = report;
    if (changed) {
      $.publish(Events.PERFORMANCE_REPORT_CHANGED, [report]);
    }
  }

  getCurrentReport(): PerformanceReport | null {
    return this.currentReport;
  }

  hasProblem(): boolean | null {
    return this.currentReport && this.currentReport.hasProblem();
  }
}
