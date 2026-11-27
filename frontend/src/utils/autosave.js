export function createAutosaveQueue(save, options = {}) {
  const delay = options.delay ?? 900;
  const scheduleTimeout = options.setTimeout ?? setTimeout;
  const cancelTimeout = options.clearTimeout ?? clearTimeout;
  let timer = null;
  let saving = false;
  let pending = false;

  function schedule() {
    if (timer !== null) {
      cancelTimeout(timer);
    }

    timer = scheduleTimeout(() => {
      timer = null;
      void run().catch(() => {});
    }, delay);
  }

  async function run(saveAction = save) {
    if (saving) {
      pending = true;
      return;
    }

    if (timer !== null) {
      cancelTimeout(timer);
      timer = null;
    }

    saving = true;

    try {
      await saveAction();
    } finally {
      saving = false;

      if (pending) {
        pending = false;
        schedule();
      }
    }
  }

  function cancel() {
    if (timer !== null) {
      cancelTimeout(timer);
      timer = null;
    }

    pending = false;
  }

  return {
    schedule,
    run,
    cancel,
  };
}
