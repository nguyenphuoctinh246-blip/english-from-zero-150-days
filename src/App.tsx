import { IS_ARTIFACT } from "./lib/platform";
import { StorageBanner } from "./components/StorageBanner";
import { ConfirmHost } from "./components/ConfirmHost";
import { lazy, Suspense, useState } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useStore } from "./lib/store";
import { useT, type Key } from "./lib/i18n";
import { pendingCount } from "./lib/api";
import Onboarding from "./pages/Onboarding";
import Home from "./pages/Home";
import Lesson from "./pages/Lesson";

const Roadmap = lazy(() => import("./pages/Roadmap"));
const Tutor = lazy(() => import("./pages/Tutor"));
const Pronunciation = lazy(() => import("./pages/Pronunciation"));
const Listening = lazy(() => import("./pages/Listening"));
const Speaking = lazy(() => import("./pages/Speaking"));
const Vocabulary = lazy(() => import("./pages/Vocabulary"));
const Grammar = lazy(() => import("./pages/Grammar"));
const Review = lazy(() => import("./pages/Review"));
const Assessment = lazy(() => import("./pages/Assessment"));
const Reports = lazy(() => import("./pages/Reports"));
const Occupational = lazy(() => import("./pages/Occupational"));
const Settings = lazy(() => import("./pages/Settings"));

const NAV: { group: Key; items: { to: string; key: Key; icon: string }[] }[] = [
  {
    group: "learn",
    items: [
      { to: "/", key: "home", icon: "🏠" },
      { to: "/today", key: "today", icon: "📖" },
      { to: "/roadmap", key: "roadmap", icon: "🗺️" },
    ],
  },
  {
    group: "practice",
    items: [
      { to: "/tutor", key: "tutor", icon: "🤖" },
      { to: "/pronunciation", key: "pronunciation", icon: "👄" },
      { to: "/listening", key: "listening", icon: "🎧" },
      { to: "/speaking", key: "speaking", icon: "🗣️" },
      { to: "/vocabulary", key: "vocabulary", icon: "🔤" },
      { to: "/grammar", key: "grammar", icon: "🧩" },
      { to: "/review", key: "review", icon: "🔁" },
    ],
  },
  {
    group: "track",
    items: [
      { to: "/assessment", key: "assessment", icon: "📝" },
      { to: "/reports", key: "reports", icon: "📊" },
      { to: "/occupational", key: "occupational", icon: "🏭" },
      { to: "/settings", key: "settings", icon: "⚙️" },
    ],
  },
];

const MOBILE: { to: string; key: Key; icon: string }[] = [
  { to: "/", key: "home", icon: "🏠" },
  { to: "/today", key: "today", icon: "📖" },
  { to: "/tutor", key: "tutor", icon: "🤖" },
  { to: "/review", key: "review", icon: "🔁" },
];

function NavItem({ to, label, icon, onClick }: { to: string; label: string; icon: string; onClick?: () => void }) {
  return (
    <NavLink
      to={to}
      end={to === "/"}
      onClick={onClick}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-xl px-3 py-2 text-[15px] font-medium transition ${
          isActive ? "bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-200" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        }`
      }
    >
      <span aria-hidden className="w-5 text-center">
        {icon}
      </span>
      {label}
    </NavLink>
  );
}

export default function App() {
  const { loaded, profile, offline, ai } = useStore();
  const t = useT();
  const [menu, setMenu] = useState(false);
  const loc = useLocation();

  if (!loaded)
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="muted">Đang tải dữ liệu học tập…</p>
      </div>
    );
  if (!profile.onboarded && loc.pathname !== "/settings") return <Onboarding />;

  const sidebar = (onClick?: () => void) => (
    <nav className="flex flex-col gap-4" aria-label="Điều hướng chính">
      {NAV.map((g) => (
        <div key={g.group}>
          <p className="mb-1 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">{t(g.group)}</p>
          <div className="flex flex-col gap-0.5">
            {g.items.map((it) => (
              <NavItem key={it.to} to={it.to} label={t(it.key)} icon={it.icon} onClick={onClick} />
            ))}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      <ConfirmHost />
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto border-r border-slate-200 bg-white px-3 py-5 dark:border-slate-800 dark:bg-slate-900 lg:block">
        <div className="mb-6 px-3">
          <p className="text-lg font-extrabold leading-tight text-brand-700 dark:text-brand-300">ENGLISH FROM ZERO</p>
          <p className="text-xs font-semibold tracking-[0.2em] text-slate-400">150 DAYS</p>
        </div>
        {sidebar()}
        <p className="mt-6 px-3 text-xs text-slate-400">{ai.enabled ? `● ${t("aiOn")}` : `○ ${t("basicMode")}`}</p>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 lg:hidden">
          <span className="font-extrabold text-brand-700 dark:text-brand-300">EFZ · 150 DAYS</span>
          <button className="btn-ghost btn-sm" onClick={() => setMenu(true)} aria-label="Mở menu">
            ☰ Menu
          </button>
        </header>
        {menu && (
          <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setMenu(false)}>
            <div className="absolute right-0 top-0 h-full w-72 overflow-y-auto bg-white p-4 dark:bg-slate-900" onClick={(e) => e.stopPropagation()}>
              <button className="btn-ghost btn-sm mb-3" onClick={() => setMenu(false)}>
                ✕ Đóng
              </button>
              {sidebar(() => setMenu(false))}
            </div>
          </div>
        )}

        {IS_ARTIFACT && <StorageBanner />}
        {offline && (
          <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
            {t("offline")} {pendingCount() > 0 && `(${pendingCount()} thay đổi chờ gửi)`}
          </div>
        )}

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-10">
          <Suspense fallback={<p className="muted">Đang tải…</p>}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/today" element={<Lesson />} />
              <Route path="/lesson/:day" element={<Lesson />} />
              <Route path="/roadmap" element={<Roadmap />} />
              <Route path="/tutor" element={<Tutor />} />
              <Route path="/pronunciation" element={<Pronunciation />} />
              <Route path="/listening" element={<Listening />} />
              <Route path="/speaking" element={<Speaking />} />
              <Route path="/vocabulary" element={<Vocabulary />} />
              <Route path="/grammar" element={<Grammar />} />
              <Route path="/review" element={<Review />} />
              <Route path="/assessment" element={<Assessment />} />
              <Route path="/assessment/:day" element={<Assessment />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/occupational" element={<Occupational />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:hidden" aria-label="Điều hướng nhanh">
          {MOBILE.map((m) => (
            <NavLink key={m.to} to={m.to} end={m.to === "/"} className={({ isActive }) => `flex flex-col items-center py-2 text-[11px] ${isActive ? "text-brand-700 dark:text-brand-300" : "text-slate-500"}`}>
              <span className="text-lg" aria-hidden>
                {m.icon}
              </span>
              {t(m.key)}
            </NavLink>
          ))}
          <button className="flex flex-col items-center py-2 text-[11px] text-slate-500" onClick={() => setMenu(true)}>
            <span className="text-lg" aria-hidden>
              ☰
            </span>
            Menu
          </button>
        </nav>
      </div>
    </div>
  );
}
