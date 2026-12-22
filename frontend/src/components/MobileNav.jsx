import { NavLink } from 'react-router-dom';
import useStore from '../store/useStore';
import { ChartLine, FolderGit2, LayoutDashboard, Menu, Target, Trophy } from 'lucide-react';

const mobileNavItems = [
  { path: '/dashboard',    label: 'Home',     icon: LayoutDashboard },
  { path: '/analytics',   label: 'Insights', icon: ChartLine },
  { path: '/repos',       label: 'Repos',    icon: FolderGit2 },
  { path: '/achievements',label: 'Badges',   icon: Trophy },
  { path: '/goals',       label: 'Goals',    icon: Target },
];

/**
 * MobileNav — fixed bottom navigation bar, only visible on small screens (< lg).
 * Mirrors the most-used Sidebar routes so the app is fully usable on mobile
 * without the sidebar taking up precious viewport space.
 */
const MobileNav = () => {
  const toggleSidebar = useStore((s) => s.toggleSidebar);
  const user = useStore((s) => s.user);
  // Every tab needs a session, so there is nothing to show on the login page.
  if (!user) return null;
  return (
  <nav
    className="fixed bottom-0 left-0 right-0 z-50 lg:hidden
      bg-surface-900/95 backdrop-blur-xl border-t border-line
      flex items-center justify-around px-2"
    style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 8px)' }}
  >
    {mobileNavItems.map((item) => (
      <NavLink
        key={item.path}
        to={item.path}
        className={({ isActive }) =>
          `flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl transition-all duration-200 min-w-[52px]
          ${isActive
            ? 'text-primary-400 bg-primary-500/10'
            : 'text-surface-500 hover:text-surface-300'
          }`
        }
      >
        <item.icon size={20} strokeWidth={1.75} aria-hidden="true" />
        <span className="text-[10px] font-semibold tracking-wide">{item.label}</span>
      </NavLink>
    ))}
    {/* Opens the full sidebar drawer: Teams, Settings, Logout */}
    <button
      type="button"
      onClick={toggleSidebar}
      className="flex flex-col items-center gap-0.5 px-3 py-2 min-w-[52px] text-surface-500 hover:text-surface-300 transition-all duration-200"
      aria-label="Open menu"
    >
      <Menu size={20} strokeWidth={1.75} aria-hidden="true" />
      <span className="text-[10px] font-semibold tracking-wide">More</span>
    </button>
  </nav>
  );
};

export default MobileNav;
