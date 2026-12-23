// The Windows app offered on the website. The files are attached to the GitHub release by .github/workflows/desktop.yml.
// For a new version: publish the release first, wait until its files are there, then change `version` here.
export const APP: { version: string; ready: boolean } = { version: '2.2.2', ready: false };
const at = `https://github.com/fahadali63/planningtools/releases/download/desktop-v${APP.version}`;
export const APP_FILES = {
  portable: `${at}/FPro-Tools-Portable-${APP.version}.exe`,
  setup: `${at}/FPro-Tools-Setup-${APP.version}.exe`,
  page: `https://github.com/fahadali63/planningtools/releases/tag/desktop-v${APP.version}`,
};
