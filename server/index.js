import { createServer } from 'node:http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';

const app = express();
app.use(cors());
app.get('/health', (_request, response) => response.json({ ok: true }));
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', methods: ['GET', 'POST'] } });
const users = new Map();

function peersFor(socketId) {
  const user = users.get(socketId);
  if (!user) return [];
  return [...users.entries()].filter(([id, candidate]) => id !== socketId && !candidate.roomId && candidate.topic === user.topic).map(([id, candidate]) => ({ id, alias: candidate.alias, language: candidate.language, emoji: candidate.emoji || '💚' }));
}
function publishPeers(topic) { for (const [id, user] of users) if (user.topic === topic && !user.roomId) io.to(id).emit('peer-list', peersFor(id)); }

io.on('connection', (socket) => {
  socket.on('register', (profile) => { if (!profile?.alias || !profile?.topic || !profile?.language) return; users.set(socket.id, { alias: profile.alias, topic: profile.topic, language: profile.language, emoji: profile.emoji }); socket.emit('peer-list', peersFor(socket.id)); publishPeers(profile.topic); });
  socket.on('find-peers', () => socket.emit('peer-list', peersFor(socket.id)));
  socket.on('request-chat', ({ peerId }) => {
    const requester = users.get(socket.id); const peer = users.get(peerId);
    if (!requester || !peer || requester.roomId || peer.roomId || requester.topic !== peer.topic) return socket.emit('match-error', 'That peer is no longer available. Please choose another peer.');
    const roomId = `room:${socket.id}:${peerId}`; requester.roomId = roomId; peer.roomId = roomId; socket.join(roomId); io.sockets.sockets.get(peerId)?.join(roomId);
    socket.emit('chat-started', { roomId, peer: { id: peerId, ...peer } }); io.to(peerId).emit('chat-started', { roomId, peer: { id: socket.id, ...requester } }); publishPeers(requester.topic);
  });
  socket.on('chat-message', ({ text, language }) => { const user = users.get(socket.id); if (!user?.roomId || typeof text !== 'string' || !text.trim()) return; socket.to(user.roomId).emit('chat-message', { id: `${socket.id}-${Date.now()}`, senderAlias: user.alias, language: language || user.language, text: text.trim() }); });
  socket.on('leave-chat', () => { const user = users.get(socket.id); if (!user?.roomId) return; const roomId = user.roomId; for (const candidate of users.values()) if (candidate.roomId === roomId) candidate.roomId = null; io.to(roomId).emit('peer-left'); publishPeers(user.topic); });
  socket.on('disconnect', () => { const user = users.get(socket.id); users.delete(socket.id); if (user) { if (user.roomId) io.to(user.roomId).emit('peer-left'); publishPeers(user.topic); } });
});
httpServer.listen(Number(process.env.PORT || 3001), () => console.log('SafeSpeak Socket.IO server listening on port 3001'));
