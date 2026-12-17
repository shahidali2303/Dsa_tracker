import { db } from "./client";
import { schema } from "./model";
import type { Store } from "./sync";
export function userStore(id: string): Store {
  return {
    async read() {
      const { data, error } = await db!.rpc("dsa90_read_v3", { owner_id: id });
      if (error) throw error;
      return data ? { revision: data.revision, state: schema.parse(data.state) } : null;
    },
    async write(snap, expected) {
      const { data, error } = await db!.rpc("dsa90_save_v3", {
        owner_id: id,
        expected_revision: expected,
        next_revision: snap.revision,
        document: snap.state,
      });
      if (error) throw error;
      return data === true;
    },
  };
}
