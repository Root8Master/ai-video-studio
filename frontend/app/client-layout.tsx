"use client";

import type { ReactNode } from "react";
import { useState } from "react";

const API = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000";

const navItems = [
  { href: "/", label: "Dashboard", icon: "🏠" },
  { href: "/brief", label: "Creative Brief", icon: "📝" },
  { href: "/scripts", label: "Script Editor", icon: "📜" },
  { href: "/style-bible", label: "Style Bible", icon: "🎨" },
  { href: "/characters", label: "Characters", icon: "🎭" },
  { href: "/storyboard", label: "Storyboard", icon: "🎬" },
  { href: "/renders", label: "Render Studio", icon: "🎞️" },
  { href: "/media", label: "Media Library", icon: "📁" },
  { href: "/productions", label: "Productions", icon: "🏭" },
];

export default function ClientLayout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(window.location.pathname);

  return (
    <div style={{display: "flex"}}>
      <nav
        style={{
          position: "fixed",
          left: 0,
          top: 0,
          bottom: 0,
          width: open ? 260 : 64,
          background: "#111a2d",
          borderRight: "1px solid #26334d",
          display: "flex",
          flexDirection: "column",
          transition: "width 0.2s",
          zIndex: 100,
        }}
      >
        <div
          style={{
            padding: 16,
            display: "flex",
            alignItems: "center",
            gap: 10,
            borderBottom: "1px solid #26334d",
          }}
        >
          <span style={{fontSize: 24}}>🎬</span>
          {open && (
            <span style={{fontWeight: 700, color: "#f4f6fb", fontSize: 16}}>AI Video Studio</span>
          )}
        </div>
        <button
          onClick={() => setOpen(!open)}
          style={{
            padding: 12,
            background: "none",
            border: "none",
            color: "#91a4c7",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: open ? "flex-end" : "center",
            width: "100%",
          }}
        >
          {open ? "✕" : "☰"}
        </button>
        <div style={{flex: 1, padding: 12, overflowY: "auto"}}>
          {navItems.map((item) => {
            const active = current === item.href;
            return (
              <button
                key={item.href}
                onClick={() => {
                  setCurrent(item.href);
                  setOpen(false);
                }}
                style={{
                  width: "100%",
                  padding: open ? 14 : 12,
                  marginBottom: 6,
                  background: active ? "#26334d" : "transparent",
                  border: "none",
                  borderRadius: 8,
                  color: active ? "#9fe3bd" : "#91a4c7",
                  cursor: "pointer",
                  textAlign: "left",
                  fontSize: 13,
                  display: "flex",
                  alignItems: "center",
                  gap: open ? 10 : 0,
                  justifyContent: open ? "flex-start" : "center",
                }}
              >
                <span style={{fontSize: 20, minWidth: open ? 28 : 0, textAlign: open ? "left" : "center"}}>{item.icon}</span>
                {open && <span>{item.label}</span>}
              </button>
            );
          })}
        </div>
        <div style={{padding: 12, borderTop: "1px solid #26334d"}}>
          <button
            onClick={() => setOpen(!open)}
            style={{
              padding: open ? 10 : 12,
              background: "#1f2a36",
              border: "1px solid #34435f",
              borderRadius: 8,
              color: "#f4f6fb",
              cursor: "pointer",
              width: "100%",
              fontSize: 13,
              display: "flex",
              alignItems: "center",
              justifyContent: open ? "flex-start" : "center",
              gap: open ? 8 : 0,
            }}
          >
            {open ? "Collapse" : "☰"}
          </button>
        </div>
      </nav>
      <main
        style={{
          marginLeft: open ? 260 : 64,
          padding: 24,
          minHeight: "100vh",
        }}
      >
        {children}
      </main>
    </div>
  );
}