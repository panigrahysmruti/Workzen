import React, { useState } from 'react'
import { useAuthStore } from '../../stores/authStore'
import { LogOut, User as UserIcon, Building, ChevronDown, Check } from 'lucide-react'

export const Navbar: React.FC = () => {
  const { user, workspaces, currentWorkspace, setCurrentWorkspace, logout } = useAuthStore()
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)

  return (
    <header className="h-16 border-b border-slate-800 bg-slate-900/60 backdrop-blur-md px-6 flex items-center justify-between z-20">
      {/* Workspace Switcher */}
      <div className="relative">
        <button
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-slate-700/80 bg-slate-800/80 text-sm font-medium text-slate-200 hover:bg-slate-800 transition"
        >
          <Building className="w-4 h-4 text-blue-400" />
          <span>{currentWorkspace?.name || 'Default Workspace'}</span>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        </button>

        {dropdownOpen && (
          <div className="absolute left-0 mt-2 w-56 rounded-lg bg-slate-800 border border-slate-700 shadow-xl py-1 z-50">
            <div className="px-3 py-1.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Workspaces
            </div>
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                onClick={() => {
                  setCurrentWorkspace(ws)
                  setDropdownOpen(false)
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-sm text-slate-200 hover:bg-slate-700/60 text-left transition"
              >
                <span className="truncate">{ws.name}</span>
                {currentWorkspace?.id === ws.id && (
                  <Check className="w-4 h-4 text-blue-400" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* User menu */}
      <div className="flex items-center gap-4">
        <div className="relative">
          <button
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex items-center gap-2.5 px-3 py-1.5 rounded-full border border-slate-700/60 bg-slate-800/40 hover:bg-slate-800 transition"
          >
            <div className="w-7 h-7 rounded-full bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-xs font-semibold text-blue-300">
              {user?.name ? user.name[0].toUpperCase() : 'U'}
            </div>
            <span className="text-sm font-medium text-slate-300 hidden sm:inline">
              {user?.name || user?.email}
            </span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-lg bg-slate-800 border border-slate-700 shadow-xl py-1 z-50">
              <div className="px-3 py-2 border-b border-slate-700/60">
                <p className="text-xs font-medium text-slate-200 truncate">{user?.name}</p>
                <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
              </div>
              <button
                onClick={() => {
                  setUserMenuOpen(false)
                  logout()
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-rose-400 hover:bg-slate-700/60 text-left transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
