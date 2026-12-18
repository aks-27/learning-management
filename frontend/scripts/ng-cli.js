const { spawn } = require('child_process');
const path = require('path');

const majorVersion = Number(process.versions.node.split('.')[0]);
const env = { ...process.env };

if (majorVersion >= 17) {
  const existing = env.NODE_OPTIONS || '';
  if (!existing.includes('--openssl-legacy-provider')) {
    env.NODE_OPTIONS = `${existing} --openssl-legacy-provider`.trim();
  }
}

const ngBin = path.resolve(__dirname, '../node_modules/@angular/cli/bin/ng');
const child = spawn(process.execPath, [ngBin, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env
});

child.on('exit', (code) => {
  process.exit(code === null ? 1 : code);
});
