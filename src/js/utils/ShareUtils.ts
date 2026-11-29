import { Events } from "@/Events";
import { I18n } from "@/i18n/I18n";

/**
 * Sends a file to another app (messaging, gallery, Discord...) through the
 * share sheet of the device: the Web Share API, mostly on phones and tablets.
 */
export const ShareUtils = {
  /** True when this browser can share files: show the share buttons. */
  canShareFiles(): boolean {
    if (
      typeof navigator.share !== "function" ||
      typeof navigator.canShare !== "function"
    ) {
      return false;
    }
    try {
      const probe = new File([""], "piskel.png", { type: "image/png" });
      return navigator.canShare({ files: [probe] });
    } catch {
      return false;
    }
  },

  /**
   * Opens the share sheet with the file. Resolves to false when the browser
   * refused because the click that started it is too old (a long GIF render):
   * the caller then asks for another tap. A cancelled share is not an error.
   */
  async shareFile(blob: Blob, fileName: string): Promise<boolean> {
    const file = new File([blob], fileName, { type: blob.type });
    try {
      await navigator.share({ files: [file], title: fileName });
      return true;
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError") {
        return false;
      }
      if (name !== "AbortError") {
        $.publish(Events.SHOW_NOTIFICATION, [
          { content: I18n.t("Sharing failed."), hideDelay: 3000 }
        ]);
      }
      return true;
    }
  }
};
