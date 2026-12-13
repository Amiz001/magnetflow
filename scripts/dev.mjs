import { spawn } from 'node:child_process';
import { createServer } from 'vite';
import electronPath from 'electron';
import { buildElectron } from './build-electron.mjs';

async function startDev() {
  await buildElectron();

  const server = await createServer({
    configFile: 'vite.config.ts',
  });
  await server.listen();
  const address = server.resolvedUrls?.local[0] ?? 'http://localhost:5173/';
  console.log(`Vite dev server listening at ${address}`);

  const env = {
    ...process.env,
    VITE_DEV_SERVER_URL: address,
  };
  delete env.ELECTRON_RUN_AS_NODE;

  const child = spawn(String(electronPath), ['.'], {
    stdio: 'inherit',
    env,
  });

  child.on('close', async (code) => {
    await server.close();
    process.exit(code ?? 0);
  });
}

startDev().catch((err) => {
  console.error(err);
  process.exit(1);
});
