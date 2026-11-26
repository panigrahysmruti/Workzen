import { io, Socket } from 'socket.io-client'

let socket: Socket | null = null

export function getSocket(): Socket {
  if (!socket) {
    const token = localStorage.getItem('token')
    socket = io('/', {
      auth: { token },
      autoConnect: true,
      transports: ['websocket', 'polling'],
    })

    socket.on('connect', () => {
      const wsId = localStorage.getItem('current_workspace_id')
      if (wsId) {
        socket?.emit('join_workspace', { workspaceId: wsId })
      }
    })
  }
  return socket
}

export function switchSocketWorkspace(workspaceId: string) {
  if (socket && socket.connected) {
    socket.emit('join_workspace', { workspaceId })
  }
}
