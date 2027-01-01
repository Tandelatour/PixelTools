import type { DecorDrawing } from "@/model/library/DecorLibrary";
import { DecorLibrary, type DecorSource } from "@/model/library/DecorLibrary";
import {
  DECOR_PALETTE,
  type DecorLibraryService
} from "@/service/DecorLibraryService";
import { Dom } from "@/utils/Dom";

/** "off": not connected; "code": the drive asks for a 6-digit code too. */
export type DriveStatus =
  | "off"
  | "code"
  | "syncing"
  | "synced"
  | "offline"
  | "failed";

type DriveFile = { name: string; version: string; time: number };

/** What the drive and this device both held after the last exchange. */
type Memo = {
  connected: boolean;
  files: Record<string, { date: string; version: string }>;
  /** Drawings forgotten here, still to forget on the drive. */
  removed: string[];
};

const MEMO_KEY = "pixeltools.drive";
const RELAY = "drive.php";
/** Time without a new save before the drive is updated. */
const SYNC_DELAY = 3000;

const LOGIN_ERRORS: Record<string, string> = {
  login: "Wrong e-mail or password.",
  folder: "The folder CosyRPG/Graphismes is not on this drive."
};

class DriveError extends Error {}

/** "arbres/noisetier" is "arbres--noisetier.png" on the drive. */
export const driveFileName = (id: string): string =>
  id.replace("/", "--") + ".png";

const loadImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new DriveError("image"));
    image.src = url;
  });

/** The images of a drawing side by side, as base64 PNG. */
export const toStrip = async function (drawing: DecorDrawing): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = drawing.width * drawing.frames.length;
  canvas.height = drawing.height;
  const context = Dom.getContext2d(canvas);
  const images = await Promise.all(drawing.frames.map(loadImage));
  images.forEach((image, i) => context.drawImage(image, i * drawing.width, 0));
  return canvas.toDataURL("image/png").split(",")[1];
};

/** The drawing a strip holds, or null if its size isn't the decor's. */
export const fromStrip = async function (
  source: DecorSource,
  png: string,
  date: string
): Promise<DecorDrawing | null> {
  const image = await loadImage("data:image/png;base64," + png);
  // A map is one image, of the size the user gave it.
  const { width, height } = source.map
    ? { width: image.width, height: image.height }
    : DecorLibrary.targetSize(source);
  if (image.height !== height || image.width % width !== 0) {
    return null;
  }
  const frames: string[] = [];
  for (let x = 0; x < image.width; x += width) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    Dom.getContext2d(canvas).drawImage(image, -x, 0);
    frames.push(canvas.toDataURL("image/png"));
  }
  return { id: source.id, width, height, frames, date, palette: DECOR_PALETTE };
};

/**
 * Keeps the redrawn decors on the user's drive, so they are found on every
 * device and can go in the game. Works through a relay on this site. When a
 * drawing changed on both sides the newest wins, and the other one stays in
 * the drive's history.
 */
export class DriveSyncService {
  decors: DecorLibraryService;
  status: DriveStatus = "off";
  /** Told when the status changes, and whether drawings came in. */
  onStatus: ((received: boolean) => void) | null = null;
  timer_: number | undefined;
  running_: Promise<void> | null = null;
  again_ = false;

  constructor(decors: DecorLibraryService) {
    this.decors = decors;
  }

  init(): void {
    this.decors.onChange = (id, removed) => this.onChange_(id, removed);
    window.addEventListener("online", () => this.sync());
    if (this.memo_().connected) {
      this.status = "syncing";
      this.sync();
    }
  }

  async login(
    user: string,
    password: string,
    code: string
  ): Promise<string | null> {
    try {
      await this.ask_({ action: "login", user, password, code });
    } catch (error) {
      const reason = error instanceof DriveError ? error.message : "";
      if (reason === "code") {
        this.setStatus_("code");
        return null;
      }
      return LOGIN_ERRORS[reason] ?? "The drive can't be reached.";
    }
    this.update_((memo) => {
      memo.connected = true;
    });
    await this.sync();
    return null;
  }

  async logout(): Promise<void> {
    window.clearTimeout(this.timer_);
    await this.running_;
    this.update_((memo) => {
      memo.connected = false;
    });
    this.setStatus_("off");
    await this.ask_({ action: "logout" }).catch(() => undefined);
  }

  /** Send and receive what changed. Never rejects. */
  sync(): Promise<void> {
    if (!this.memo_().connected) {
      return Promise.resolve();
    }
    if (this.running_) {
      this.again_ = true;
      return this.running_;
    }
    window.clearTimeout(this.timer_);
    this.running_ = this.run_().finally(() => {
      this.running_ = null;
    });
    return this.running_;
  }

  async run_(): Promise<void> {
    do {
      this.again_ = false;
      this.setStatus_("syncing");
      let received = false;
      try {
        received = await this.exchange_();
        this.setStatus_("synced", received);
      } catch (error) {
        if (error instanceof DriveError && error.message === "off") {
          this.update_((memo) => {
            memo.connected = false;
          });
          this.setStatus_("off");
        } else {
          this.setStatus_(
            error instanceof DriveError && error.message !== "drive"
              ? "failed"
              : "offline",
            true
          );
        }
        return;
      }
    } while (this.again_);
  }

  /** Returns whether drawings came in. */
  async exchange_(): Promise<boolean> {
    await this.decors.init();
    const { files } = (await this.ask_({ action: "list" })) as {
      files: DriveFile[];
    };
    const onDrive = new Map(files.map((file) => [file.name, file]));
    const here = new Map(
      (await this.decors.database.list()).map((d) => [d.id, d])
    );
    let received = false;
    let problem = false;
    for (const source of this.decors.sources) {
      try {
        received =
          (await this.exchangeOne_(
            source,
            here.get(source.id),
            onDrive.get(driveFileName(source.id))
          )) || received;
      } catch (error) {
        // One bad file doesn't stop the others, a lost drive does.
        if (!(error instanceof DriveError) || error.message === "off") {
          throw error;
        }
        if (error.message === "drive") {
          throw error;
        }
        problem = true;
      }
    }
    if (problem) {
      throw new DriveError("file");
    }
    return received;
  }

  async exchangeOne_(
    source: DecorSource,
    local: DecorDrawing | undefined,
    remote: DriveFile | undefined
  ): Promise<boolean> {
    const { id } = source;
    const name = driveFileName(id);
    const memo = this.memo_();
    const last = memo.files[id];
    const remoteChanged = !!remote && remote.version !== last?.version;

    if (!local && memo.removed.includes(id)) {
      // Forgotten here, unless it was redrawn elsewhere since.
      if (remote && !remoteChanged) {
        await this.ask_({ action: "remove", name });
      }
      this.update_((m) => {
        m.removed = m.removed.filter((other) => other !== id);
        delete m.files[id];
      });
      if (!remoteChanged) {
        return false;
      }
    }

    const localChanged = !!local && (!remote || local.date !== last?.date);
    const remoteWins =
      !!remote &&
      remoteChanged &&
      (!localChanged || remote.time * 1000 > Date.parse(local.date));
    if (remoteWins) {
      const { png } = (await this.ask_({ action: "get", name })) as {
        png: string;
      };
      const date = new Date(remote.time * 1000).toISOString();
      const drawing = await fromStrip(source, png, date);
      if (!drawing) {
        throw new DriveError("size");
      }
      let { version } = remote;
      if (local && localChanged) {
        const mine = await toStrip(local);
        if (mine !== png) {
          // Through the drive's history, so the older drawing isn't lost.
          await this.ask_({ action: "put", name, png: mine });
          version = await this.put_(name, png);
        }
      }
      // Redrawn here in the meantime: leave it for the next round.
      const now = (await this.decors.database.list()).find((d) => d.id === id);
      if (now?.date !== local?.date) {
        this.again_ = true;
        return false;
      }
      await this.decors.database.put(drawing);
      this.remember_(id, date, version);
      return true;
    }
    if (local && localChanged) {
      this.remember_(
        id,
        local.date,
        await this.put_(name, await toStrip(local))
      );
    }
    return false;
  }

  async put_(name: string, png: string): Promise<string> {
    const { version } = (await this.ask_({ action: "put", name, png })) as {
      version: string;
    };
    return version;
  }

  async ask_(body: Record<string, string>): Promise<unknown> {
    const response = await fetch(RELAY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const answer = await response.json();
    if (!response.ok) {
      throw new DriveError(answer.error);
    }
    return answer;
  }

  onChange_(id: string, removed: boolean): void {
    this.update_((memo) => {
      memo.removed = memo.removed.filter((other) => other !== id);
      if (removed) {
        memo.removed.push(id);
      }
    });
    window.clearTimeout(this.timer_);
    this.timer_ = window.setTimeout(() => this.sync(), SYNC_DELAY);
  }

  remember_(id: string, date: string, version: string): void {
    this.update_((memo) => {
      memo.files[id] = { date, version };
    });
  }

  memo_(): Memo {
    const empty: Memo = { connected: false, files: {}, removed: [] };
    try {
      return {
        ...empty,
        ...JSON.parse(window.localStorage.getItem(MEMO_KEY) ?? "{}")
      };
    } catch {
      return empty;
    }
  }

  update_(change: (memo: Memo) => void): void {
    const memo = this.memo_();
    change(memo);
    window.localStorage.setItem(MEMO_KEY, JSON.stringify(memo));
  }

  setStatus_(status: DriveStatus, received = false): void {
    this.status = status;
    this.onStatus?.(received);
  }
}
