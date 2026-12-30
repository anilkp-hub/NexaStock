try {
  require('node:sqlite');
} catch {
  console.error(`Node.js ${process.versions.node} is too old. Install Node.js 22.13+ or 24 LTS from https://nodejs.org`);
  process.exit(1);
}
