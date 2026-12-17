import type { Study } from "./model.ts";
import { merge, normalize } from "./merge.ts";

export type Snapshot = { state: Study; revision: string };
export interface Store {
  read(): Promise<Snapshot | null>;
  write(snap: Snapshot, expected: string | null): Promise<boolean>;
}
export type SyncState =
  | "loading"
  | "ready"
  | "saving"
  | "failed"
  | "unavailable"
  | "refresh-failed";
export type Update = (s: Study) => Study;

// Never write a blank plan after a failed read. Serialize saves and use
// conditional updates to avoid replacing newer work from another client.
export class Tracker {
  state: Study;
  status: SyncState = "loading";
  revision: string | null = null;
  private base: Study;
  private pending: Snapshot | null = null;
  private busy = false;
  dirty = false;
  private disposed = false;
  private retryMs = 1200;
  private timeout?: ReturnType<typeof setTimeout>;
  readonly store: Store;
  readonly notify: () => void;
  constructor(store: Store, initial: Study, notify: () => void) {
    this.store = store;
    this.base = this.state = initial;
    this.notify = notify;
  }
  private setStatus(v: SyncState) {
    this.status = v;
    if (!this.disposed) this.notify();
  }
  dispose() {
    this.disposed = true;
    clearTimeout(this.timeout);
  }
  private schedule(ms: number) {
    clearTimeout(this.timeout);
    if (!this.disposed) this.timeout = setTimeout(() => void this.flush(), ms);
  }
  async load() {
    if (this.busy || this.disposed || this.dirty) return;
    this.busy = true;
    try {
      const snap = await this.store.read();
      if (this.disposed || this.dirty) return;
      if (snap) {
        if (snap.revision !== this.revision) this.base = this.state = normalize(snap.state);
        this.revision = snap.revision;
        this.setStatus("ready");
      } else if (this.revision) {
        this.setStatus("unavailable");
      } else {
        this.dirty = true;
        this.setStatus("saving");
      }
    } catch {
      if (!this.dirty) this.setStatus(this.revision ? "refresh-failed" : "unavailable");
    } finally {
      this.busy = false;
      if (this.dirty) void this.flush();
    }
  }
  edit(fn: Update) {
    if (this.disposed || this.status === "loading" || this.status === "unavailable") return;
    this.state = fn(this.state);
    this.dirty = true;
    this.setStatus("saving");
    this.schedule(200);
  }
  async flush() {
    if (this.busy || this.disposed || !this.dirty) return;
    clearTimeout(this.timeout);
    this.busy = true;
    this.setStatus("saving");
    let races = 0;
    try {
      while (this.dirty && !this.disposed) {
        // The same revision is reused after an interrupted network response.
        const next: Snapshot = this.pending ?? { state: this.state, revision: crypto.randomUUID() };
        this.pending = next;
        const ok = await this.store.write(next, this.revision);
        if (this.disposed) return;
        if (!ok) {
          const latest = await this.store.read();
          if (!latest) throw Error("Could not confirm the saved row");
          if (latest.revision !== next.revision) {
            const server = normalize(latest.state);
            // Include edits made while the previous write or read was running.
            this.state = merge(this.base, this.state, server);
            this.base = server;
            this.revision = latest.revision;
            this.pending = null;
            this.setStatus("saving");
            if (++races >= 4) throw Error("Retry after concurrent edits");
            continue;
          }
        }
        this.base = next.state;
        this.revision = next.revision;
        this.pending = null;
        this.dirty = this.state !== next.state;
      }
      this.retryMs = 1200;
      this.setStatus("ready");
    } catch {
      this.setStatus("failed");
      this.schedule(this.retryMs);
      this.retryMs = Math.min(30000, this.retryMs * 2);
    } finally {
      this.busy = false;
    }
  }
}
