import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const rootDir = resolve(import.meta.dirname, '..');
const distDir = resolve(rootDir, 'dist');
const firefoxDir = resolve(rootDir, 'dist-firefox');
const releaseDir = resolve(rootDir, 'release');

const pkg = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf8'));
const version = pkg.version || '1.0.0';

if (!existsSync(distDir)) {
  console.error('Pasta dist/ não encontrada. Execute "npm run build" primeiro.');
  process.exit(1);
}

// 1. Prepara build específico para Firefox (MV3)
rmSync(firefoxDir, { recursive: true, force: true });
cpSync(distDir, firefoxDir, { recursive: true });

const manifestPath = resolve(firefoxDir, 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

const serviceWorker = manifest.background?.service_worker;
if (serviceWorker) {
  manifest.background = {
    scripts: [serviceWorker],
    type: 'module',
  };
}

manifest.browser_specific_settings = {
  gecko: {
    id: 'zlink@znoque.com.br',
    strict_min_version: '121.0',
  },
};

writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

// 2. Empacota .zip para Chromium (Chrome/Opera/Edge/Brave) e Firefox
mkdirSync(releaseDir, { recursive: true });

const chromeZip = resolve(releaseDir, `zlink-extension-chromium-v${version}.zip`);
const firefoxZip = resolve(releaseDir, `zlink-extension-firefox-v${version}.zip`);

rmSync(chromeZip, { force: true });
rmSync(firefoxZip, { force: true });

function createZip(sourceDir, outZip) {
  if (process.platform === 'win32') {
    execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-Command',
        `Compress-Archive -Path '${sourceDir}\\*' -DestinationPath '${outZip}' -Force`,
      ],
      { stdio: 'inherit' },
    );
  } else {
    execFileSync('zip', ['-r', '-q', outZip, '.'], { cwd: sourceDir, stdio: 'inherit' });
  }
}

createZip(distDir, chromeZip);
createZip(firefoxDir, firefoxZip);

console.log(`Pacotes gerados em release/:`);
console.log(`- ${chromeZip}`);
console.log(`- ${firefoxZip}`);
