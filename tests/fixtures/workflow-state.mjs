import os from 'node:os';

export function workflowFixtureEnv(t, directory) {
  // The batch coordinator is shared even when the session uses an explicit root.
  // Keep the fixture's coordination files out of the running user's profile.
  if (process.platform === 'darwin') t.mock.method(os, 'homedir', () => directory);
  return {
    ...process.env,
    DEVAIAYE_STATE_DIR: directory,
    LOCALAPPDATA: directory,
    XDG_STATE_HOME: directory,
  };
}
