import express from 'express';
import http from 'http';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { Server as SocketIOServer } from 'socket.io';
import { env } from './config/env.js';
import { apiRateLimiter } from './middleware/auth.js';
import { authRouter } from './routes/auth.js';
import { playersRouter } from './routes/players.js';
import { roomsRouter, setRoomsSocketServer } from './routes/rooms.js';
import { auctionRouter } from './routes/auction.js';
import { registerSocketHandlers } from './socket/index.js';
import {
  recoverActiveAuctionTimers,
  setAuctionSocketServer,
} from './socket/auctionEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

const allowedOrigins = Array.from(new Set([env.CLIENT_URL, env.SERVER_URL]));

const io = new SocketIOServer(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});

setAuctionSocketServer(io);
setRoomsSocketServer(io);
registerSocketHandlers(io);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  })
);
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));
app.use('/api', apiRateLimiter);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'YCS PRESENTS - AUCTION DRAMA', time: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api/players', playersRouter);
app.use('/api/rooms', roomsRouter);
app.use('/api/auctions', auctionRouter);

// Serve built client in production if present
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      next();
      return;
    }
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

server.listen(env.PORT, async () => {
  console.log(`YCS PRESENTS - AUCTION DRAMA server listening on http://localhost:${env.PORT}`);
  await recoverActiveAuctionTimers();
});
