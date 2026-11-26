import { Server as SocketIOServer } from 'socket.io'

let io: SocketIOServer | null = null

export function initSocketIO(server: SocketIOServer) {
  io = server

  io.on('connection', (socket) => {
    socket.on('join_workspace', (data: { workspaceId: string }) => {
      if (data && data.workspaceId) {
        socket.join(`workspace:${data.workspaceId}`)
      }
    })

    socket.on('leave_workspace', (data: { workspaceId: string }) => {
      if (data && data.workspaceId) {
        socket.leave(`workspace:${data.workspaceId}`)
      }
    })
  })
}

export function emitWorkspaceEvent(workspaceId: string, event: string, payload: any) {
  if (io) {
    io.to(`workspace:${workspaceId}`).emit(event, payload)
  }
}

export function getIO(): SocketIOServer | null {
  return io
}
