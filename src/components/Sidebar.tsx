import React from 'react';
import Link from 'next/link';
import { 
  LayoutDashboard, 
  Database, 
  FileText, 
  Settings, 
  BarChart3, 
  Users,
  ShieldCheck,
  LogOut,
  Network,
  Columns,
} from 'lucide-react';

export default function Sidebar() {
  const menuItems = [
    { icon: LayoutDashboard, label: 'Home', href: '/' },
    { icon: Columns, label: 'Dashboards', href: '/dashboards' },
    { icon: FileText, label: 'Reports', href: '/reports' },
    { icon: Network, label: 'Report Types', href: '/report-types' },
    { icon: Database, label: 'Data Sources', href: '/data-sources' },
    { icon: BarChart3, label: 'Analytics', href: '/analytics' },
  ];

  const systemItems = [
    { icon: Users, label: 'Team', href: '/team' },
    { icon: ShieldCheck, label: 'Security', href: '/security' },
    { icon: Settings, label: 'Settings', href: '/settings' },
  ];

  return (
    <aside className="w-64 bg-slate-900 h-screen flex flex-col fixed left-0 top-0 text-slate-300 border-r border-slate-800">
      <div className="p-6 flex items-center gap-3 border-b border-slate-800">
        <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
          <BarChart3 className="text-white w-5 h-5" />
        </div>
        <span className="text-xl font-bold text-white tracking-tight">Nexus BI</span>
      </div>

      <nav className="flex-1 p-4 space-y-8 overflow-y-auto">
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4 px-2">Main Menu</p>
          <ul className="space-y-1">
            {menuItems.map((item) => (
              <li key={item.label}>
                <Link 
                  href={item.href}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 hover:text-white transition-all group"
                >
                  <item.icon className="w-5 h-5 text-slate-400 group-hover:text-blue-400" />
                  <span className="font-medium">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-4 px-2">System</p>
          <ul className="space-y-1">
            {systemItems.map((item) => (
              <li key={item.label}>
                <Link 
                  href={item.href}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 hover:text-white transition-all group"
                >
                  <item.icon className="w-5 h-5 text-slate-400 group-hover:text-blue-400" />
                  <span className="font-medium">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <div className="p-4 border-t border-slate-800">
        <button className="flex items-center gap-3 px-3 py-2 w-full rounded-lg hover:bg-red-900/20 hover:text-red-400 transition-all text-slate-400">
          <LogOut className="w-5 h-5" />
          <span className="font-medium">Sign Out</span>
        </button>
      </div>
    </aside>
  );
}

