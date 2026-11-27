import assert from "node:assert/strict";
import test from "node:test";
import { createAutosaveQueue } from "./autosave.js";

function createFakeTimers() {
  let nextId = 0;
  const timers = new Map();

  return {
    setTimeout(callback, delay) {
      const id = ++nextId;
      timers.set(id, { callback, delay });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    runNext() {
      const [id, timer] = timers.entries().next().value || [];
      assert.ok(timer, "expected a scheduled autosave");
      timers.delete(id);
      timer.callback();
    },
    get count() {
      return timers.size;
    },
  };
}

test("schedules the latest autosave after an edit during an in-flight save", async () => {
  const timers = createFakeTimers();
  let finishFirstSave;
  let saveCount = 0;
  const queue = createAutosaveQueue(
    () => {
      saveCount += 1;
      if (saveCount === 1) {
        return new Promise((resolve) => {
          finishFirstSave = resolve;
        });
      }
    },
    { delay: 900, setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout }
  );

  queue.schedule();
  timers.runNext();
  assert.equal(saveCount, 1);

  queue.schedule();
  timers.runNext();
  assert.equal(saveCount, 1, "writes must stay serialized");

  finishFirstSave();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(timers.count, 1, "the newer edit should be rescheduled");

  timers.runNext();
  await Promise.resolve();
  assert.equal(saveCount, 2, "the newer edit should be saved after the first write");
});

test("cancel clears a pending autosave", () => {
  const timers = createFakeTimers();
  let saveCount = 0;
  const queue = createAutosaveQueue(
    () => { saveCount += 1; },
    { setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout }
  );

  queue.schedule();
  queue.cancel();

  assert.equal(timers.count, 0);
  assert.equal(saveCount, 0);
});
