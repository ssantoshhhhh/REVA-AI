const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
require('dotenv').config();
const pool = require('./db'); // Add this at the top if not present
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

app.use(cors());
app.use(express.json());
app.use(helmet());

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', apiLimiter);

const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);

const chatRoutes = require('./routes/chat');
app.use('/api/chat', chatRoutes);

app.get('/', (req, res) => {
  res.send('Flick backend is running!');
});

io.on('connection', (socket) => {
  // Authenticate user from token
  let userId = null;
  try {
    const token = socket.handshake.auth.token;
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      userId = decoded.id;
      // Set user online
      pool.query('UPDATE Users SET status = ? WHERE id = ?', ['online', userId]);
      io.emit('status', { userId, status: 'online' });
    }
  } catch (err) {
    console.error('Socket auth error:', err);
  }

  console.log('A user connected:', socket.id);

  socket.on('join', (room) => {
    socket.join(room);
    console.log(`Socket ${socket.id} joined room ${room}`);
  });

  socket.on('leave', (room) => {
    socket.leave(room);
    console.log(`Socket ${socket.id} left room ${room}`);
  });

  socket.on('message', (msg) => {
    // Determine room: private or group
    let room;
    if (msg.is_group) {
      room = 'group-' + msg.receiver_id;
    } else {
      // For private, send to both users' rooms
      io.to('private-' + msg.receiver_id).emit('message', msg);
      io.to('private-' + msg.sender_id).emit('message', msg);
      return;
    }
    io.to(room).emit('message', msg);
  });

  socket.on('typing', ({ room, username }) => {
    socket.to(room).emit('typing', { username });
  });

  socket.on('read', async ({ messageIds, readerId }) => {
    if (!Array.isArray(messageIds) || !readerId) return;
    try {
      // Update is_read in DB
      await pool.query('UPDATE Messages SET is_read = 1 WHERE id IN (?)', [messageIds]);
      // Optionally, fetch messages to get sender_id
      const [msgs] = await pool.query('SELECT id, sender_id, receiver_id, is_group FROM Messages WHERE id IN (?)', [messageIds]);
      msgs.forEach(msg => {
        // For private: notify sender
        if (!msg.is_group) {
          io.to('private-' + msg.sender_id).emit('read', { messageId: msg.id, readerId });
        } else {
          // For group: notify all group members (optional)
          io.to('group-' + msg.receiver_id).emit('read', { messageId: msg.id, readerId });
        }
      });
    } catch (err) {
      console.error('Error updating read status:', err);
    }
  });

  socket.on('disconnect', async () => {
    if (userId) {
      await pool.query('UPDATE Users SET status = ?, last_seen = NOW() WHERE id = ?', ['offline', userId]);
      io.emit('status', { userId, status: 'offline', last_seen: new Date() });
    }
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
}); 