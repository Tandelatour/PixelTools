import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Frame } from "@/model/Frame";
import type { DecorDrawing, DecorSource } from "@/model/library/DecorLibrary";
import {
  type DecorLibraryService,
  frameToDataUrl,
  loadFrames
} from "@/service/DecorLibraryService";
import { DriveSyncService, toStrip } from "@/service/DriveSyncService";
import { mock } from "../testutils/TestUtils";

const ID = "arbres/noisetier";
const FILE = "arbres--noisetier.png";

const drawing = (color: string, date: string): DecorDrawing => {
  const images = [0, 1].map((i) => {
    const frame = new Frame(4, 6);
    frame.setPixel(i, 2, color);
    return frameToDataUrl(frame);
  });
  return { id: ID, width: 4, height: 6, frames: images, date };
};

describe("DriveSyncService", () => {
  let drive: Map<string, { png: string; version: string; time: number }>;
  let here: Map<string, DecorDrawing>;
  let calls: string[];
  let history: string[];
  let versions: number;
  let down: boolean;
  let service: DriveSyncService;

  const put = (name: string, png: string, time: number) => {
    drive.set(name, { png, version: "v" + ++versions, time });
    history.push(png);
  };

  const relay = async (_url: string, init: RequestInit) => {
    const { action, name, png, password } = JSON.parse(String(init.body));
    calls.push(action);
    if (down) {
      throw new TypeError("network");
    }
    const answer = (body: unknown, ok = true) => ({
      ok,
      json: async () => body
    });
    switch (action) {
      case "login":
        return password === "good"
          ? answer({ ok: true })
          : answer({ error: "login" }, false);
      case "list":
        return answer({
          files: [...drive].map(([n, f]) => ({ name: n, ...f }))
        });
      case "get":
        return answer({ png: drive.get(name)?.png });
      case "put":
        put(name, png, Date.now() / 1000);
        return answer({ version: drive.get(name)?.version });
      case "remove":
        drive.delete(name);
    }
    return answer({ ok: true });
  };

  beforeEach(() => {
    window.localStorage.removeItem("pixeltools.drive");
    drive = new Map();
    here = new Map();
    calls = [];
    history = [];
    versions = 0;
    down = false;
    vi.stubGlobal("fetch", relay);
    const source: DecorSource = {
      id: ID,
      category: "Arbres",
      name: "Noisetier",
      ppu: 32,
      width: 4,
      height: 6,
      frames: []
    };
    service = new DriveSyncService(
      mock<DecorLibraryService>({
        sources: [source],
        init: async () => {},
        database: {
          list: async () => [...here.values()],
          put: async (d: DecorDrawing) => here.set(d.id, d)
        }
      })
    );
  });

  afterEach(() => {
    window.clearTimeout(service.timer_);
    window.localStorage.removeItem("pixeltools.drive");
    vi.unstubAllGlobals();
  });

  it("says when the password is wrong, and sends nothing", async () => {
    here.set(ID, drawing("#FF0000", "2027-01-01T10:00:00.000Z"));
    expect(await service.login("a", "bad", "")).toBe(
      "Wrong e-mail or password."
    );
    expect(service.status).toBe("off");
    expect(calls).toEqual(["login"]);
  });

  it("sends a drawing once, never the password again", async () => {
    here.set(ID, drawing("#FF0000", "2027-01-01T10:00:00.000Z"));
    await service.login("a", "good", "");
    expect(drive.has(FILE)).toBe(true);
    await service.sync();
    expect(calls).toEqual(["login", "list", "put", "list"]);
    expect(window.localStorage.getItem("pixeltools.drive")).not.toContain(
      "good"
    );
  });

  it("receives every image of a drawing made elsewhere", async () => {
    const other = drawing("#00FF00", "2027-01-01T10:00:00.000Z");
    put(FILE, await toStrip(other), 1000);
    await service.login("a", "good", "");
    const frames = await loadFrames(here.get(ID)?.frames ?? []);
    const wanted = await loadFrames(other.frames);
    expect(frames.map((f) => [...f.getPixels()])).toEqual(
      wanted.map((f) => [...f.getPixels()])
    );
    await service.sync();
    expect(calls).toEqual(["login", "list", "get", "list"]);
  });

  it("keeps the newest of two drawings and the other in the history", async () => {
    const mine = drawing("#FF0000", "2027-01-01T10:00:00.000Z");
    const newer = await toStrip(drawing("#00FF00", ""));
    here.set(ID, mine);
    put(FILE, newer, Date.parse("2027-01-02T10:00:00.000Z") / 1000);
    await service.login("a", "good", "");
    expect(drive.get(FILE)?.png).toBe(newer);
    expect(history).toContain(await toStrip(mine));
    expect(here.get(ID)?.date).toBe("2027-01-02T10:00:00.000Z");
  });

  it("forgets on the drive what was forgotten here", async () => {
    here.set(ID, drawing("#FF0000", "2027-01-01T10:00:00.000Z"));
    await service.login("a", "good", "");
    here.delete(ID);
    service.onChange_(ID, true);
    await service.sync();
    expect(drive.size).toBe(0);
    expect(here.size).toBe(0);
  });

  it("brings back a drawing this device lost without being asked", async () => {
    here.set(ID, drawing("#FF0000", "2027-01-01T10:00:00.000Z"));
    await service.login("a", "good", "");
    here.clear();
    window.localStorage.setItem("pixeltools.drive", '{"connected":true}');
    await service.sync();
    expect(here.has(ID)).toBe(true);
    expect(drive.has(FILE)).toBe(true);
  });

  it("refuses an image of another size", async () => {
    const wrong = { ...drawing("#00FF00", ""), width: 3 };
    put(FILE, await toStrip(wrong), 1000);
    await service.login("a", "good", "");
    expect(service.status).toBe("failed");
    expect(here.size).toBe(0);
  });

  it("waits while the drive is down, then sends", async () => {
    await service.login("a", "good", "");
    down = true;
    here.set(ID, drawing("#FF0000", "2027-01-01T10:00:00.000Z"));
    await service.sync();
    expect(service.status).toBe("offline");
    down = false;
    await service.sync();
    expect(service.status).toBe("synced");
    expect(drive.has(FILE)).toBe(true);
  });
});
