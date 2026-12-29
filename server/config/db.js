import mongoose from 'mongoose';
import { env } from './env.js';

let isConnected = false;

export function getDbStatus() {
  if (!env.MONGODB_URI) {
    return { configured: false, connected: false, state: 'unconfigured' };
  }
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const readyState = mongoose.connection.readyState;
  return {
    configured: true,
    connected: isConnected && readyState === 1,
    state: states[readyState] || 'unknown',
  };
}

export async function connectDatabase() {
  if (!env.MONGODB_URI) {
    return { connected: false, skipped: true };
  }

  mongoose.set('strictQuery', true);

  mongoose.connection.on('connected', () => {
    isConnected = true;
    console.log('[DB] MongoDB connected.');
  });

  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    console.warn('[DB] MongoDB disconnected.');
  });

  mongoose.connection.on('error', (err) => {
    isConnected = false;
    console.error('[DB] MongoDB connection error:', err.message);
  });

  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 8000,
    maxPoolSize: 10,
  });

  return { connected: true, skipped: false };
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
  }
}
