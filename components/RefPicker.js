'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client-api';

// Type-ahead picker for reference fields (student, program, user ...).
export default function RefPicker({ resource, value, label, onChange, required }) {
  const [text, setText] = useState(label || '');
  const [options, setOptions] = useState([]);
  const [open, setOpen] = useState(false);
  const timer = useRef(null);
  const seq = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  function search(v) {
    setText(v);
    setOpen(true);
    if (v === '') onChange('', '');
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const mine = ++seq.current;
      try {
        const d = await api(`/api/lookup/${resource}?q=${encodeURIComponent(v)}`);
        if (mine === seq.current) setOptions(d.options);
      } catch {
        if (mine === seq.current) setOptions([]);
      }
    }, 180);
  }

  function pick(o) {
    onChange(o.id, o.label);
    setText(o.label);
    setOpen(false);
  }

  return (
    <div className="picker">
      <input
        className="input"
        value={text}
        placeholder="Type to search…"
        required={required && !value}
        onChange={(e) => search(e.target.value)}
        onFocus={() => search(text)}
        onBlur={() => setTimeout(() => setOpen(false), 160)}
        autoComplete="off"
      />
      {open && (
        <ul className="dropdown">
          {options.length === 0 && <li className="none">No matches</li>}
          {options.map((o) => (
            <li key={o.id} onMouseDown={() => pick(o)}>
              {o.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
