import React, { useEffect } from 'react'
import { Outlet, Navigate } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Navbar } from './Navbar'
import { useAuthStore } from '../../stores/authStore'
import { getSocket } from '../../lib/socket'

export const DashboardLayout: React.FC = () => {
  const { isAuthenticated, isLoading, currentWorkspace } = useAuthStore()

  useEffect(() => {
    if (isAuthenticated && currentWorkspace) {
      const socket = getSocket()
      socket.emit('join_workspace', { workspaceId: currentWorkspace.id })
    }
  }, [isAuthenticated, currentWorkspace])

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-sm text-slate-400">Loading workspace session...</span>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="flex h-screen bg-slate-950 overflow-hidden text-slate-100">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar />
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
