import { Events } from "@/Events";
import { I18n } from "@/i18n/I18n";
import { app } from "@/app";
import { UserAgent } from "@/utils/UserAgent";
import { Environment } from "@/utils/Environment";
import { assertInitialized } from "@/utils/core";

/** The event Chromium browsers fire when the page can be installed. */
type InstallPromptEvent = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/** What the browser hands to the installed app for opened files. */
type LaunchParams = { files: FileSystemFileHandle[] };
type LaunchQueue = {
  setConsumer(consumer: (params: LaunchParams) => void): void;
};

/**
 * Files shared to the app wait in this cache: the service worker receives
 * them in a POST request, stores them, then opens the editor with
 * SHARE_TARGET_PARAM. Keep in sync with src/sw-template.js.
 */
const SHARE_TARGET_CACHE = "share-target-files";
const SHARE_TARGET_PARAM = "share-target";

const CAN_INSTALL_CLASS = "pwa-can-install";
const STANDALONE_CLASS = "pwa-standalone";
/** Set once the app can start without a connection. */
const READY_CLASS = "pwa-ready";
const OFFLINE_CLASS = "is-offline";

/**
 * Makes Piskel an installable app that works offline: registers the service
 * worker (dest/prod/sw.js), offers the install button, asks the browser to
 * keep the saved sprites, and says when the network comes and goes.
 */
export class PwaService {
  installPrompt: InstallPromptEvent | null = null;

  init(): void {
    if (!("serviceWorker" in navigator) || !this.isAppPage_()) {
      return;
    }

    if (window.__piskelLiveReload) {
      // A cache would serve stale builds to live reload: drop any left over.
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          registrations.forEach((registration) => registration.unregister())
        );
      return;
    }

    this.registerServiceWorker_();
    this.initInstallButton_();
    this.initFileHandling_();
    this.initNetworkStatus_();

    const standalone = UserAgent.isInstalledApp();
    document.body.classList.toggle(STANDALONE_CLASS, standalone);
    if (standalone) {
      this.persistStorage_();
    }
  }

  /**
   * The editor page of this repository, not the markup embedded in
   * piskelapp.com or the desktop build: only it links the manifest.
   */
  isAppPage_(): boolean {
    return (
      !Environment.detectNodeWebkit() &&
      document.querySelector('link[rel="manifest"]') !== null
    );
  }

  registerServiceWorker_(): void {
    const hadController = navigator.serviceWorker.controller !== null;

    navigator.serviceWorker.register("sw.js").catch(() => {
      // No service worker on this server (dev or test): online only.
    });
    // Resolves once every file of the app is on the device.
    void navigator.serviceWorker.ready.then(() =>
      document.body.classList.add(READY_CLASS)
    );

    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (hadController) {
        // A new build took over. The open page keeps working; the new one
        // loads on the next start, or now if the user wants.
        this.notify_(
          `${I18n.t("A new version of PixelTools is ready.")} ` +
            `<a href="#" class="pwa-reload-link">${I18n.t("Reload")}</a>`,
          undefined,
          true
        );
        document
          .querySelector(".pwa-reload-link")
          ?.addEventListener("click", (evt) => {
            evt.preventDefault();
            window.location.reload();
          });
      } else {
        this.notify_(I18n.t("PixelTools works offline now."), 4000);
      }
    });
  }

  /**
   * Files opened with the installed app (its file handlers) and files shared
   * to it from another app (its share target) open in the editor.
   */
  initFileHandling_(): void {
    const launchQueue: LaunchQueue | undefined = Reflect.get(
      window,
      "launchQueue"
    );
    if (launchQueue) {
      launchQueue.setConsumer((params: LaunchParams) => {
        if (params.files && params.files.length) {
          void Promise.all(params.files.map((handle) => handle.getFile())).then(
            (files) => this.openFiles_(files)
          );
        }
      });
    }

    const url = new URL(window.location.href);
    if (url.searchParams.has(SHARE_TARGET_PARAM)) {
      url.searchParams.delete(SHARE_TARGET_PARAM);
      window.history.replaceState(null, "", url.toString());
      void this.readSharedFiles_().then((files) => this.openFiles_(files));
    }
  }

  async readSharedFiles_(): Promise<File[]> {
    if (!("caches" in window)) {
      return [];
    }
    const cache = await caches.open(SHARE_TARGET_CACHE);
    const requests = await cache.keys();
    const files: File[] = [];
    for (const request of requests) {
      const response = await cache.match(request);
      if (response) {
        const blob = await response.blob();
        const name =
          new URL(request.url).searchParams.get("name") || "shared-file";
        files.push(new File([blob], name, { type: blob.type }));
      }
      await cache.delete(request);
    }
    return files;
  }

  openFiles_(files: File[]): void {
    if (files.length) {
      assertInitialized(app.fileDropperService, "fileDropperService").openFiles(
        files
      );
    }
  }

  initInstallButton_(): void {
    window.addEventListener("beforeinstallprompt", (evt) => {
      evt.preventDefault();
      this.installPrompt = evt as InstallPromptEvent;
      document.body.classList.add(CAN_INSTALL_CLASS);
    });

    window.addEventListener("appinstalled", () => {
      this.installPrompt = null;
      document.body.classList.remove(CAN_INSTALL_CLASS);
      this.persistStorage_();
    });

    for (const button of document.querySelectorAll("[data-pwa-install]")) {
      button.addEventListener("click", () => {
        void this.promptInstall_();
      });
    }
  }

  async promptInstall_(): Promise<void> {
    const prompt = this.installPrompt;
    if (!prompt) {
      return;
    }
    this.installPrompt = null;
    document.body.classList.remove(CAN_INSTALL_CLASS);
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") {
      this.persistStorage_();
    }
  }

  /**
   * Sprites are saved in the browser storage, which the browser may clear
   * when the device runs low on space, unless the app asked to keep it.
   */
  persistStorage_(): void {
    if (navigator.storage && navigator.storage.persist) {
      void navigator.storage.persist().catch(() => false);
    }
  }

  initNetworkStatus_(): void {
    document.body.classList.toggle(OFFLINE_CLASS, !navigator.onLine);
    window.addEventListener("offline", () => {
      document.body.classList.add(OFFLINE_CLASS);
      this.notify_(
        I18n.t("You are offline. Your work stays saved on this device."),
        5000
      );
    });
    window.addEventListener("online", () => {
      document.body.classList.remove(OFFLINE_CLASS);
      this.notify_(I18n.t("Back online."), 2500);
    });
  }

  notify_(content: string, hideDelay?: number, html?: boolean): void {
    $.publish(Events.SHOW_NOTIFICATION, [{ content, hideDelay, html }]);
  }
}
