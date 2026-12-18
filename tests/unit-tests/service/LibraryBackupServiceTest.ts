import { describe, expect, it } from "vitest";
import { isOverdue, REMIND_AFTER_DAYS } from "@/service/LibraryBackupService";

const day = 86400000;
const now = new Date("2026-12-18T12:00:00Z");
const ago = (days: number) => new Date(now.getTime() - days * day);

describe("LibraryBackupService.isOverdue", () => {
  it("is not overdue when the library never changed", () => {
    expect(isOverdue(null, null, now)).toBe(false);
  });

  it("is not overdue when backed up after the last change", () => {
    expect(isOverdue(ago(30), ago(20), now)).toBe(false);
  });

  it("is overdue when changed and never backed up", () => {
    expect(isOverdue(ago(0), null, now)).toBe(true);
  });

  it("waits a few days after the last backup", () => {
    expect(isOverdue(ago(0), ago(REMIND_AFTER_DAYS - 1), now)).toBe(false);
    expect(isOverdue(ago(0), ago(REMIND_AFTER_DAYS), now)).toBe(true);
  });
});
