import { UserAgent } from "@/utils/UserAgent";

const stopPropagation = function (e: Event) {
  e.stopPropagation();
};

export const FileUtils = {
  readFile(file: Blob, callback: (content: string) => void): void {
    const reader = new FileReader();
    reader.addEventListener("loadend", function () {
      // readAsDataURL always produces a string
      callback(String(reader.result));
    });
    reader.readAsDataURL(file);
  },

  readFileAsArrayBuffer(
    file: File,
    callback: (arg0: string | ArrayBuffer | null) => void
  ): void {
    const reader = new FileReader();
    reader.addEventListener("loadend", function () {
      callback(reader.result);
    });
    reader.readAsArrayBuffer(file);
  },

  readImageFile(file: File, callback: (image: HTMLImageElement) => void): void {
    FileUtils.readFile(file, function (content: string) {
      const image = new Image();
      image.onload = callback.bind(null, image);
      image.src = content;
    });
  },

  /**
   * Give a file to the user. On an iPad or an iPhone, the share sheet offers
   * to save it in Files or Photos, or to send it to another app such as
   * Procreate; elsewhere it is downloaded.
   */
  downloadAsFile(content: Blob, filename: string): void {
    if (UserAgent.isAppleTouch() && navigator.canShare) {
      const file = new File([content], filename, { type: content.type });
      if (navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file] }).catch((error: DOMException) => {
          // Closing the sheet is a choice. The rest is not: a long export can
          // end too late after the tap for the sheet to open.
          if (error.name !== "AbortError") {
            FileUtils.saveAsDownload_(content, filename);
          }
        });
        return;
      }
    }
    FileUtils.saveAsDownload_(content, filename);
  },

  saveAsDownload_(content: Blob, filename: string): void {
    const downloadLink = document.createElement("a");
    const url = window.URL.createObjectURL(content);
    downloadLink.setAttribute("href", url);
    downloadLink.setAttribute("download", filename);
    document.body.appendChild(downloadLink);
    downloadLink.addEventListener("click", stopPropagation);
    downloadLink.click();
    downloadLink.removeEventListener("click", stopPropagation);
    document.body.removeChild(downloadLink);
  }
};
