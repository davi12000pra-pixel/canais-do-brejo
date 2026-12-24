// Localiza o Blender e roda blender_scripts/build_all.py em modo headless.
// Ordem de busca: variável BLENDER_PATH -> PATH -> caminhos comuns por SO.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, 'build_all.py');

function candidates() {
  const list = [];
  if (process.env.BLENDER_PATH) list.push(process.env.BLENDER_PATH);
  list.push('blender');
  if (process.platform === 'win32') {
    for (const root of [
      join(here, '..', '..', 'tools'),
      'C:\\Program Files\\Blender Foundation',
      'C:\\Program Files (x86)\\Blender Foundation',
      join(process.env.LOCALAPPDATA || '', 'Programs', 'Blender Foundation'),
    ]) {
      if (!existsSync(root)) continue;
      for (const d of readdirSync(root).sort().reverse()) list.push(join(root, d, 'blender.exe'));
    }
    list.push('C:\\Program Files (x86)\\Steam\\steamapps\\common\\Blender\\blender.exe');
  } else if (process.platform === 'darwin') {
    list.push('/Applications/Blender.app/Contents/MacOS/Blender');
  } else {
    list.push('/usr/bin/blender', '/snap/bin/blender', '/var/lib/flatpak/exports/bin/org.blender.Blender');
  }
  return list;
}

const blender = candidates().find((c) => {
  const r = spawnSync(c, ['--version'], { stdio: 'ignore' });
  return r.status === 0;
});

if (!blender) {
  console.error('Blender não encontrado. Instale o Blender 4.x ou defina BLENDER_PATH com o caminho do executável.');
  process.exit(1);
}
if (!existsSync(script)) {
  console.error(`Script ${script} ainda não existe (será criado no Prompt 2).`);
  process.exit(1);
}

console.log(`Usando Blender: ${blender}`);
const r = spawnSync(blender, ['--background', '--factory-startup', '--python', script], { stdio: 'inherit' });
process.exit(r.status ?? 1);
