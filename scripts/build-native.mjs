// Compila o helper nativo (.NET 10 Native AOT) e copia o .exe para resources/native/.
// O link do AOT procura o Visual Studio com o vswhere, que normalmente não está no PATH.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const project = join(root, 'native', 'DeskGlass.Helper');
const publishDir = join(project, 'bin', 'publish');
const target = join(root, 'resources', 'native', 'deskglass-helper.exe');

const installer = join(
  process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)',
  'Microsoft Visual Studio',
  'Installer',
);
const env = { ...process.env };
if (existsSync(join(installer, 'vswhere.exe'))) {
  env.PATH = `${env.PATH ?? ''};${installer}`;
} else {
  console.warn('Aviso: vswhere.exe não encontrado; o link do Native AOT pode falhar.');
}

try {
  execFileSync(
    'dotnet',
    ['publish', project, '-c', 'Release', '-o', publishDir, '--nologo', '-v', 'quiet'],
    { stdio: 'inherit', env },
  );
} catch {
  console.error(
    '\nFalha ao compilar o helper nativo. Requisitos: .NET SDK 10 e o Visual Studio Build Tools ' +
      'com "Desenvolvimento para desktop com C++".',
  );
  process.exit(1);
}

mkdirSync(dirname(target), { recursive: true });
copyFileSync(join(publishDir, 'deskglass-helper.exe'), target);
console.log(`Helper nativo pronto: ${target}`);
