import http from 'http'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { Server as SocketIOServer } from 'socket.io'
import { env } from './config/env.js'
import { apiRouter } from './routes/index.js'
import { errorHandler } from './middleware/errorHandler.js'
import { initSocketIO } from './services/socket/socket.service.js'

const app = express()
const server = http.createServer(app)

// Initialize Socket.IO with CORS
const io = new SocketIOServer(server, {
  cors: {
    origin: [env.CLIENT_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  },
})
initSocketIO(io)

// Middleware setup
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}))
app.use(cors({
  origin: [env.CLIENT_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'],
  credentials: true,
}))
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true }))
app.use(cookieParser())

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  })
})

// Main API Router
app.use('/api', apiRouter)

// Error Handler Middleware
app.use(errorHandler)

const PORT = parseInt(env.PORT, 10) || 5000

server.listen(PORT, () => {
  console.log(`🚀 AI Personal Workspace Backend is running on http://localhost:${PORT}`)
  console.log(`📡 Socket.IO initialized`)
  console.log(`🔒 Environment: ${env.NODE_ENV}`)
})
