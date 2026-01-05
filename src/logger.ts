let debugEnabled = false;

export function setDebug(enabled: boolean) {
  debugEnabled = enabled;
}

export function debug(...args: any[]) {
  if (debugEnabled) {
    console.log("[DEBUG]", ...args);
  }
}

export function info(...args: any[]) {
  console.log(...args);
}

export function error(...args: any[]) {
  console.error(...args);
}
