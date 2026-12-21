import { spawn } from 'node:child_process';

const service = spawn(
  'services/ocr/.venv/bin/python',
  [
    '-m',
    'uvicorn',
    'app:app',
    '--app-dir',
    'services/ocr',
    '--host',
    '127.0.0.1',
    '--port',
    '8001',
    '--workers',
    '1',
  ],
  { stdio: 'inherit' }
);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => service.kill(signal));
}
service.on('error', () => {
  console.error(
    'Cannot start OCR. Install the Python environment using services/ocr/README.md.'
  );
  process.exitCode = 1;
});
service.on('exit', (code, signal) => {
  process.exitCode =
    code ?? (signal === 'SIGINT' || signal === 'SIGTERM' ? 0 : 1);
});
