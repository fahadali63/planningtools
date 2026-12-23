// The owner's own app with the CAD engine inside. The engine is private: never publish or share what this makes.
const { build } = require('./package.json');
if (['CI', 'GITHUB_ACTIONS'].some((k) => process.env[k])) throw new Error("The private app is built only on the owner's computer.");
module.exports = {
  ...build, appId: 'app.fprotools.desktop.cad', productName: 'FPro Tools with CAD', extraMetadata: { productName: 'FPro Tools with CAD', name: 'fpro-tools-cad' },
  directories: { output: 'release-private' }, extraResources: build.extraResources.map((r) => (r.from === '../dist' ? { ...r, from: '../dist-private' } : r)),
  portable: { artifactName: 'FPro-Tools-With-CAD-Private-${version}.${ext}' },
};
