export function createTextPlayback(onText: (text: string) => void, signal: AbortSignal) {
  let target = '',
    visible = '',
    timer: ReturnType<typeof setTimeout> | undefined;
  let resolve: (() => void) | undefined;
  let reject: ((error: Error) => void) | undefined;
  function tick() {
    timer = undefined;
    if (signal.aborted) return;
    const rest = target.slice(visible.length);
    if (rest) {
      const word = rest.match(/^(?:\s+|\S+\s*)/)?.[0] ?? rest;
      visible += Array.from(word).slice(0, 12).join('');
      onText(visible);
    }
    if (visible.length < target.length) schedule();
    else {
      resolve?.();
      resolve = undefined;
      reject = undefined;
    }
  }
  function schedule() {
    if (timer === undefined) timer = setTimeout(tick, 65);
  }
  function cancel() {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    reject?.(new Error('답변 표시가 중단됐어요.'));
    resolve = undefined;
    reject = undefined;
  }
  signal.addEventListener('abort', cancel, { once: true });
  return {
    append(text: string) {
      target += text;
      schedule();
    },
    finish(text: string) {
      target = text;
      if (!target.startsWith(visible)) visible = '';
      if (signal.aborted) return Promise.reject(new Error('답변 표시가 중단됐어요.'));
      if (visible === target) return Promise.resolve();
      return new Promise<void>((yes, no) => {
        resolve = yes;
        reject = no;
        schedule();
      });
    },
    dispose() {
      cancel();
      signal.removeEventListener('abort', cancel);
    },
  };
}
