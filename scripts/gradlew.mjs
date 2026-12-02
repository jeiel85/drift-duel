// Runs the Android Gradle wrapper by its full path: `cd android && gradlew …` fails
// in cmd when running programs from the current folder is disabled
// (NoDefaultCurrentDirectoryInExePath), and `./gradlew` is not valid cmd syntax.
// Usage: node scripts/gradlew.mjs <gradle tasks and options>
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const androidDir = fileURLToPath(new URL('../android/', import.meta.url));
const windows = process.platform === 'win32';
const wrapper = path.join(androidDir, windows ? 'gradlew.bat' : 'gradlew');

// A .bat file can only be started through cmd; quote the path in case it has spaces.
const result = windows
  ? spawnSync(`"${wrapper}"`, process.argv.slice(2), { cwd: androidDir, stdio: 'inherit', shell: true })
  : spawnSync(wrapper, process.argv.slice(2), { cwd: androidDir, stdio: 'inherit' });

if (result.error) {
  console.error(`Could not run ${wrapper}: ${result.error.message}`);
  process.exit(1);
}
process.exit(result.status ?? 1);
