import React from 'react'
import { NavLink } from 'react-router-dom'
import { 
  Bot, 
  Layers, 
  Workflow, 
  History, 
  Settings, 
  LayoutDashboard, 
  ChevronRight,
  ShieldCheck,
  Sparkles
} from 'lucide-react'
import { cn } from '../../lib/utils'

const navItems = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard },
  { name: 'AI Assistant', path: '/assistant', icon: Bot, badge: 'MCP' },
  { name: 'Integrations', path: '/integrations', icon: Layers },
  { name: 'Workflows', path: '/workflows', icon: Workflow },
  { name: 'Activity Log', path: '/activity', icon: History },
  { name: 'Settings', path: '/settings', icon: Settings },
]

export const Sidebar: React.FC = () => {
  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col h-screen select-none">
      <div className="h-16 flex items-center px-6 gap-3 border-b border-slate-800/80">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <span className="font-bold text-slate-100 tracking-tight text-sm block">Personal Workspace</span>
          <span className="text-[10px] text-blue-400 font-medium tracking-wide flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> MCP AGENT CORE
          </span>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="text-[11px] font-semibold text-slate-400 px-3 py-1 uppercase tracking-wider">
          Workspace
        </div>
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all group relative',
                  isActive
                    ? 'bg-blue-600/15 text-blue-400 border border-blue-500/20'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                )
              }
            >
              <Icon className="w-4 h-4 transition-transform group-hover:scale-110" />
              <span className="flex-1">{item.name}</span>
              {item.badge && (
                <span className="text-[10px] bg-blue-500/20 text-blue-300 font-semibold px-1.5 py-0.5 rounded border border-blue-500/30">
                  {item.badge}
                </span>
              )}
            </NavLink>
          )
        })}
      </nav>

      <div className="p-4 border-t border-slate-800/80">
        <div className="bg-slate-800/40 rounded-lg p-3 border border-slate-700/50">
          <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
            <span className="font-medium">MCP Dynamic Hub</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          </div>
          <p className="text-[11px] text-slate-400">
            GitHub, Google Drive & Slack MCP servers ready.
          </p>
        </div>
      </div>
    </aside>
  )
}
