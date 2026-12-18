import { config } from './config.js';
import { connectDatabase, disconnectDatabase } from './database.js';
import { initializeModels } from './models.js';
import { seedProblems } from './data/problems.js';
import { createApp } from './app.js';

let server;
let closing = false;
async function shutdown(code = 0) {
  if (closing) return;
  closing = true;
  const forced = setTimeout(() => process.exit(1), 10000).unref();
  if (server) await new Promise(resolve => server.close(resolve));
  await disconnectDatabase();
  clearTimeout(forced);
  process.exit(code);
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => void shutdown());
try {
  await connectDatabase();
  await initializeModels();
  await seedProblems();
  server = createApp().listen(config.port, config.host);
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  console.log(`AlgoArena API: http://${config.host}:${config.port}`);
  console.log(config.onlineCompilerKey ? 'OnlineCompiler execution enabled.' : config.localExecution ? 'Local development execution enabled.' : 'Code execution disabled: configure ONLINE_COMPILER_API_KEY.');
  console.log(config.geminiKey ? 'Gemini AI enabled.' : 'Practice mode: no Gemini key; quiz answers are saved without AI grading.');
} catch (error) {
  console.error('Startup failed:', error.message);
  await shutdown(1);
}
