import { create } from 'zustand'
import { User, Workspace } from '../types'
import { apiRequest } from '../lib/api'

interface AuthState {
  user: User | null
  workspaces: Workspace[]
  currentWorkspace: Workspace | null
  token: string | null
  isLoading: boolean
  isAuthenticated: boolean
  setToken: (token: string) => void
  setCurrentWorkspace: (ws: Workspace) => void
  logout: () => void
  checkAuth: () => Promise<void>
  loadWorkspaces: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  workspaces: [],
  currentWorkspace: null,
  token: localStorage.getItem('token'),
  isLoading: true,
  isAuthenticated: !!localStorage.getItem('token'),

  setToken: (token: string) => {
    localStorage.setItem('token', token)
    set({ token, isAuthenticated: true })
  },

  setCurrentWorkspace: (ws: Workspace) => {
    localStorage.setItem('current_workspace_id', ws.id)
    set({ currentWorkspace: ws })
  },

  logout: () => {
    localStorage.removeItem('token')
    localStorage.removeItem('current_workspace_id')
    set({
      user: null,
      workspaces: [],
      currentWorkspace: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
    })
  },

  checkAuth: async () => {
    const token = localStorage.getItem('token')
    if (!token) {
      set({ isLoading: false, isAuthenticated: false })
      return
    }

    try {
      const data = await apiRequest<{ user: User; workspaces: Workspace[] }>('/auth/me')
      let activeWs = null
      const savedWsId = localStorage.getItem('current_workspace_id')
      if (savedWsId && data.workspaces.some(w => w.id === savedWsId)) {
        activeWs = data.workspaces.find(w => w.id === savedWsId) || null
      } else if (data.workspaces.length > 0) {
        activeWs = data.workspaces[0]
        localStorage.setItem('current_workspace_id', activeWs.id)
      }

      set({
        user: data.user,
        workspaces: data.workspaces,
        currentWorkspace: activeWs,
        isAuthenticated: true,
        isLoading: false,
      })
    } catch (err) {
      localStorage.removeItem('token')
      set({
        user: null,
        workspaces: [],
        currentWorkspace: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
      })
    }
  },

  loadWorkspaces: async () => {
    try {
      const data = await apiRequest<{ workspaces: Workspace[] }>('/workspaces')
      set({ workspaces: data.workspaces })
      const current = get().currentWorkspace
      if (!current && data.workspaces.length > 0) {
        get().setCurrentWorkspace(data.workspaces[0])
      }
    } catch (err) {
      console.error('Failed to load workspaces:', err)
    }
  },
}))
