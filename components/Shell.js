'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/client-api';

export default function Shell({ user, nav, children }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  async function logout() {
    try {
      await api('/api/auth/logout', { method: 'POST', body: {} });
    } finally {
      window.location.href = '/login';
    }
  }

  return (
    <div className="app">
      <aside className={'sidebar' + (open ? ' open' : '')}>
        <div className="brand">Edu<span>CRM</span></div>
        <button className="menu-btn" onClick={() => setOpen(!open)} aria-label="Toggle menu">Menu</button>
        <nav className="nav">
          {nav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <Link key={item.href} href={item.href} className={active ? 'active' : ''} onClick={() => setOpen(false)}>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="who">
          <b>{user.name}</b>
          <span style={{ textTransform: 'capitalize' }}>{user.role}</span>
          <div style={{ marginTop: 8 }}>
            <Link href="/account" className="linkbtn">Password</Link>
            <button className="linkbtn" onClick={logout}>Sign out</button>
          </div>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
