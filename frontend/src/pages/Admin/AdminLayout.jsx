import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  FileText,
  AlertTriangle,
  Languages,
  LogOut,
  BarChart3,
} from 'lucide-react';
import { useSelector } from 'react-redux';

const AdminLayout = () => {
  const { currentUser } = useSelector((s) => s.user);

  return (
    <div className="min-h-screen flex bg-[var(--bg-base)] text-[var(--text-primary)]">
      <aside className="w-64 border-r border-[var(--border)] bg-[var(--bg-card)]">
        <div className="h-16 flex items-center px-4 border-b border-[var(--border)]">
          <span className="text-lg font-semibold text-[var(--accent)]">VYBE Admin</span>
        </div>
        <nav className="p-3 space-y-1">
          <NavLink
            to="/admin"
            end
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-md ${isActive ? 'bg-[var(--accent)]/10 text-[var(--accent)]' : 'hover:bg-white/5'}`
            }
          >
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </NavLink>
          <NavLink
            to="/admin/analytics"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-md ${isActive ? 'bg-[var(--accent)]/10 text-[var(--accent)]' : 'hover:bg-white/5'}`
            }
          >
            <BarChart3 size={18} />
            <span>Analytics</span>
          </NavLink>
          <NavLink
            to="/admin/users"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-md ${isActive ? 'bg-[var(--accent)]/10 text-[var(--accent)]' : 'hover:bg-white/5'}`
            }
          >
            <Users size={18} />
            <span>Utenti</span>
          </NavLink>
          <NavLink
            to="/admin/posts"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-md ${isActive ? 'bg-[var(--accent)]/10 text-[var(--accent)]' : 'hover:bg-white/5'}`
            }
          >
            <FileText size={18} />
            <span>Post</span>
          </NavLink>
          <NavLink
            to="/admin/reports"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-md ${isActive ? 'bg-[var(--accent)]/10 text-[var(--accent)]' : 'hover:bg-white/5'}`
            }
          >
            <AlertTriangle size={18} />
            <span>Report</span>
          </NavLink>
          <NavLink
            to="/admin/translations"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-md ${isActive ? 'bg-[var(--accent)]/10 text-[var(--accent)]' : 'hover:bg-white/5'}`
            }
          >
            <Languages size={18} />
            <span>Traduzioni</span>
          </NavLink>
        </nav>
        <div className="mt-auto p-3 text-[var(--text-muted)] text-xs">
          <div className="px-3 py-2 rounded-md bg-white/5">
            <div className="font-medium text-[var(--text-primary)]">{currentUser?.username}</div>
            <div>ruolo: {currentUser?.role}</div>
          </div>
          <div className="flex items-center gap-2 mt-3 opacity-60">
            <LogOut size={14} />
            <span>Usa menu utente per logout</span>
          </div>
        </div>
      </aside>
      <main className="flex-1">
        <header className="h-16 border-b border-[var(--border)] flex items-center px-6">
          <h1 className="text-lg font-semibold">Pannello di Amministrazione</h1>
        </header>
        <section className="p-6">
          <Outlet />
        </section>
      </main>
    </div>
  );
};

export default AdminLayout;
