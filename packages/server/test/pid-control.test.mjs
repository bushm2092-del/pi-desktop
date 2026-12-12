import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { acquirePidControl, requestPidPairing, servePidControl } from "../dist/pid/control.js";

test(
  "pid pair discovers the exclusive control socket for its database",
  { skip: process.platform === "win32" },
  async () => {
    const directory = await mkdtemp(join(tmpdir(), "pid-test-"));
    const database = join(directory, "desktop.sqlite");
    try {
      await assert.rejects(requestPidPairing(database), /请先启动 pid server/);
      const reservation = await acquirePidControl(database);
      try {
        await assert.rejects(acquirePidControl(database), /已有 pid server/);
        const webUrl = "https://pi.example.com/";
        const invitation = {
          code: randomBytes(32).toString("base64url"),
          expiresAt: Date.now() + 600_000,
          relayUrl: "wss://relay.example.com/",
        };
        const close = await servePidControl(reservation.path, webUrl, async (address) => {
          assert.equal(address, webUrl);
          return invitation;
        });
        try {
          assert.deepEqual(await requestPidPairing(database), { ...invitation, webUrl });
        } finally {
          await close();
        }
        await assert.rejects(requestPidPairing(database), /请先启动 pid server/);
      } finally {
        await reservation.release();
      }
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  },
);
