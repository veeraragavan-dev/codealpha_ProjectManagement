const http = require('http');
const app = require('./app');
const { port, nodeEnv } = require('./config/env');
const { connectDB } = require('./config/db');
const { initSocket } = require('./socket/socket');

async function startServer() {
  await connectDB();

  const server = http.createServer(app);
  initSocket(server);

  server.listen(port, () => {
    console.log(`TaskFlow API & Socket.io running on port ${port} (${nodeEnv})`);
  });

  process.on('unhandledRejection', (err) => {
    console.error('Unhandled Rejection:', err.message);
    server.close(() => process.exit(1));
  });
}

startServer();
