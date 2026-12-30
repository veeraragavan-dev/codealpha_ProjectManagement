const { Server } = require('socket.io');
const { clientUrl } = require('../config/env');
const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');

let ioInstance = null;

function initSocket(server) {
  ioInstance = new Server(server, {
    cors: {
      origin: clientUrl === '*' ? '*' : [clientUrl, 'http://localhost:5173', 'http://localhost:3000'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers.authorization || '').replace('Bearer ', '');

      if (!token) {
        return next(new Error('Authentication error: Token missing'));
      }

      const decoded = verifyToken(token);
      const user = await User.findById(decoded.id).select('_id name email role avatarColor');
      if (!user) {
        return next(new Error('Authentication error: User not found'));
      }

      socket.user = user;
      next();
    } catch {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const userId = socket.user._id.toString();
    socket.join(`user:${userId}`);
    socket.join('workspace');

    socket.on('join:project', (projectId) => {
      if (projectId) {
        socket.join(`project:${projectId}`);
      }
    });

    socket.on('leave:project', (projectId) => {
      if (projectId) {
        socket.leave(`project:${projectId}`);
      }
    });

    socket.on('disconnect', () => {
      // Rooms are cleaned up automatically by Socket.io
    });
  });

  return ioInstance;
}

function getIO() {
  return ioInstance;
}

function emitToUser(userId, event, payload) {
  if (ioInstance && userId) {
    ioInstance.to(`user:${userId.toString()}`).emit(event, payload);
  }
}

function emitToProject(projectId, event, payload) {
  if (ioInstance && projectId) {
    ioInstance.to(`project:${projectId.toString()}`).emit(event, payload);
  }
}

function emitToWorkspace(event, payload) {
  if (ioInstance) {
    ioInstance.to('workspace').emit(event, payload);
  }
}

module.exports = {
  initSocket,
  getIO,
  emitToUser,
  emitToProject,
  emitToWorkspace,
};
