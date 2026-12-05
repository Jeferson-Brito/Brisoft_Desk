const { fork, spawn } = require('node:child_process');
const path = require('node:path');

const server = fork(path.resolve(__dirname, '../src/server.js'), [], { silent: false });
server.once('message', (message) => {
  if (message?.type !== 'listening') return;
  const url = `http://127.0.0.1:${message.port}/login`;
  console.log(`Abra o Brisoft Desk em ${url}`);
  const browser = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  browser.on('error', () => console.log(`Abra este endereco no navegador: ${url}`));
  browser.unref();
});
server.on('exit', (code) => { process.exitCode = code ?? 1; });
