import { app } from "@/app";
import type { PublicPiskelController } from "@/controller/piskel/PublicPiskelController";
import {
  BackupDatabase,
  type Session,
  type Snapshot
} from "@/database/BackupDatabase";
import { I18n } from "@/i18n/I18n";
import type { Piskel } from "@/model/Piskel";
import { assertInitialized } from "@/utils/core";
import { Deserializer } from "@/utils/serialization/Deserializer";
import { Serializer } from "@/utils/serialization/Serializer";

const ONE_SECOND = 1000;

const ONE_MINUTE = 60 * ONE_SECOND;

// Save every minute = 1000 * 60
const BACKUP_INTERVAL = ONE_MINUTE;

// Store a new snapshot every 5 minutes.
const SNAPSHOT_INTERVAL = ONE_MINUTE * 5;

// Store up to 12 snapshots for a piskel session, min. 1 hour of work
const MAX_SNAPSHOTS_PER_SESSION = 12;

const MAX_SESSIONS = 10;

/** Date of the snapshot whose resume offer was declined. */
const RESUME_DISMISSED_KEY = "piskel.resume.dismissed";

export class BackupService {
  piskelController: PublicPiskelController;
  lastHash: string;
  /** The sprite at startup: the resume offer is only for an untouched one. */
  startHash: string;
  resumeBanner: HTMLElement | null = null;
  nextSnapshotDate: number;
  backupDatabase: BackupDatabase;

  constructor(
    piskelController: PublicPiskelController,
    backupDatabase?: BackupDatabase
  ) {
    this.piskelController = piskelController;
    // Immediately store the current when initializing the Service to avoid storing
    // empty sessions.
    this.lastHash = this.getBackupHash_(this.piskelController.getPiskel());
    this.startHash = this.lastHash;
    this.nextSnapshotDate = -1;

    // backupDatabase can be provided for testing purposes.
    this.backupDatabase = backupDatabase || new BackupDatabase();
  }

  init(): void {
    this.backupDatabase.init().then(() => {
      window.setInterval(this.backup.bind(this), BACKUP_INTERVAL);
      void this.offerResume_();
    });
    // Phones close hidden tabs and apps without warning: back up as soon as
    // the page is hidden, as when switching apps or locking the screen.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        void this.backup();
      }
    });
    window.addEventListener("pagehide", () => {
      void this.backup();
    });
  }

  /** Pixels, frame durations, guides and tags: what a backup restores. */
  getBackupHash_(piskel: Piskel): string {
    return (
      piskel.getHash() +
      JSON.stringify([piskel.frameDurations, piskel.guides, piskel.tags])
    );
  }

  /**
   * At startup, offers to reopen the sprite of the previous session, saved
   * by the backups. Only while the new sprite is untouched, and not again
   * for a backup whose offer was declined.
   */
  async offerResume_(): Promise<void> {
    let snapshot: Snapshot | null = null;
    try {
      snapshot = await this.getPreviousPiskelInfo();
    } catch {
      return;
    }
    if (
      !snapshot ||
      this.isResumeDismissed_(snapshot) ||
      !this.isUntouched_()
    ) {
      return;
    }
    this.showResumeBanner_(snapshot);
  }

  isUntouched_(): boolean {
    return (
      this.getBackupHash_(this.piskelController.getPiskel()) === this.startHash
    );
  }

  isResumeDismissed_(snapshot: Snapshot): boolean {
    try {
      return (
        localStorage.getItem(RESUME_DISMISSED_KEY) === String(snapshot.date)
      );
    } catch {
      return false;
    }
  }

  showResumeBanner_(snapshot: Snapshot): void {
    const banner = document.createElement("div");
    banner.className = "resume-banner";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("data-test-id", "resume-banner");

    const text = document.createElement("div");
    text.className = "resume-banner-text";
    const title = document.createElement("strong");
    title.textContent = I18n.t("Resume your last drawing?");
    const details = document.createElement("span");
    details.className = "resume-banner-details";
    details.textContent =
      snapshot.name +
      " · " +
      snapshot.width +
      "×" +
      snapshot.height +
      " · " +
      new Date(snapshot.date).toLocaleString();
    text.appendChild(title);
    text.appendChild(details);
    banner.appendChild(text);

    const resume = document.createElement("button");
    resume.type = "button";
    resume.className = "button button-primary";
    resume.textContent = I18n.t("Resume");
    resume.setAttribute("data-test-id", "resume-banner-resume");
    resume.addEventListener("click", () => {
      this.hideResumeBanner_();
      if (
        this.isUntouched_() ||
        window.confirm(
          I18n.t("This will erase your current workspace. Continue ?")
        )
      ) {
        void this.load();
      }
    });
    banner.appendChild(resume);

    const dismiss = document.createElement("button");
    dismiss.type = "button";
    dismiss.className = "button";
    dismiss.textContent = I18n.t("Not now");
    dismiss.setAttribute("data-test-id", "resume-banner-dismiss");
    dismiss.addEventListener("click", () => {
      try {
        localStorage.setItem(RESUME_DISMISSED_KEY, String(snapshot.date));
      } catch {
        // Private browsing: the offer comes back next time.
      }
      this.hideResumeBanner_();
    });
    banner.appendChild(dismiss);

    document.body.appendChild(banner);
    this.resumeBanner = banner;
  }

  hideResumeBanner_(): void {
    if (this.resumeBanner) {
      this.resumeBanner.remove();
      this.resumeBanner = null;
    }
  }

  // This is purely exposed for testing, so that backup dates can be set programmatically.
  currentDate_(): number {
    return Date.now();
  }

  backup(): Promise<unknown> {
    const piskel = this.piskelController.getPiskel();
    const hash = this.getBackupHash_(piskel);

    // Do not save an unchanged piskel
    if (hash === this.lastHash) {
      return Promise.resolve();
    }

    // Update the hash
    // TODO: should only be done after a successful save.
    this.lastHash = hash;

    // Prepare the backup snapshot.
    const descriptor = piskel.getDescriptor();
    const date = this.currentDate_();
    const snapshot: Snapshot = {
      session_id: assertInitialized(app.sessionId, "sessionId"),
      date: date,
      name: descriptor.name,
      description: descriptor.description,
      frames: piskel.getFrameCount(),
      width: piskel.getWidth(),
      height: piskel.getHeight(),
      fps: piskel.getFPS(),
      serialized: Serializer.serialize(piskel)
    };

    return this.getSnapshotsBySessionId(
      assertInitialized(app.sessionId, "sessionId")
    )
      .then((snapshots: Snapshot[]): Promise<unknown> => {
        const latest = snapshots[0];

        if (latest && date < this.nextSnapshotDate) {
          // update the latest snapshot
          snapshot.id = latest.id;
          return this.backupDatabase.updateSnapshot(snapshot);
        } else {
          // add a new snapshot
          this.nextSnapshotDate = date + SNAPSHOT_INTERVAL;
          return this.backupDatabase
            .createSnapshot(snapshot)
            .then(() => {
              if (snapshots.length >= MAX_SNAPSHOTS_PER_SESSION) {
                // remove oldest snapshot
                return this.backupDatabase.deleteSnapshot(
                  snapshots[snapshots.length - 1]
                );
              }
            })
            .then(() => {
              const isNewSession = !latest;
              if (!isNewSession) {
                return;
              }
              return this.backupDatabase.getSessions().then((sessions) => {
                if (sessions.length <= MAX_SESSIONS) {
                  // If MAX_SESSIONS has not been reached, no need to delete
                  // previous sessions.
                  return;
                }

                // Prepare an array containing all the ids of the sessions to be deleted.
                const sessionIdsToDelete = sessions
                  .sort(function (s1, s2) {
                    return s1.startDate - s2.startDate;
                  })
                  .map(function (s) {
                    return s.id;
                  })
                  .slice(0, sessions.length - MAX_SESSIONS);

                // Delete all the extra sessions.
                return Promise.all(
                  sessionIdsToDelete.map((id: string) => {
                    return this.deleteSession(id);
                  })
                );
              });
            });
        }
      })
      .catch(function (e: Event) {
        console.error(e);
      });
  }

  getSnapshotsBySessionId(sessionId: string): Promise<Snapshot[]> {
    return this.backupDatabase.getSnapshotsBySessionId(sessionId);
  }

  deleteSession(sessionId: string): Promise<void> {
    return this.backupDatabase.deleteSnapshotsForSession(sessionId);
  }

  getPreviousPiskelInfo(): Promise<Snapshot | null> {
    return this.backupDatabase.findLastSnapshot(function (snapshot: {
      session_id: string | undefined;
    }) {
      return snapshot.session_id !== app.sessionId;
    });
  }

  list(): Promise<Session[]> {
    return this.backupDatabase.getSessions();
  }

  loadSnapshotById(snapshotId: number): Promise<void> {
    return new Promise<void>((resolve) => {
      this.backupDatabase.getSnapshot(snapshotId).then(function (snapshot) {
        Deserializer.deserialize(
          JSON.parse(assertInitialized(snapshot, "snapshot").serialized),
          function (piskel: Piskel) {
            assertInitialized(
              app.piskelController,
              "piskelController"
            ).setPiskel(piskel);
            resolve();
          }
        );
      });
    });
  }

  // Load "latest" backup snapshot.
  load(): Promise<void> {
    return new Promise<void>((resolve) => {
      this.getPreviousPiskelInfo().then(function (snapshot) {
        Deserializer.deserialize(
          JSON.parse(assertInitialized(snapshot, "snapshot").serialized),
          function (piskel: Piskel) {
            assertInitialized(
              app.piskelController,
              "piskelController"
            ).setPiskel(piskel);
            resolve();
          }
        );
      });
    });
  }
}
