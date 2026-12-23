'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { phoneCountries } from './preferences';
import styles from './planner.module.css';

type PhoneCountry = (typeof phoneCountries)[number];

export function PhoneCountryPicker({ value, onChange }: { value?: PhoneCountry; onChange: (country: string) => void }) {
  const listId = useId();
  const picker = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const search = useRef({ text: '', time: 0 });
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const open = activeIndex !== null;
  const selectedIndex = phoneCountries.findIndex(country => country.code === value?.code);
  const activeOption = activeIndex !== null && activeIndex >= 0 ? activeIndex : null;

  useEffect(() => {
    if (!open) return;
    list.current?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    function dismiss(event: Event) {
      if (event.target instanceof Node && !picker.current?.contains(event.target)) setActiveIndex(null);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open]);

  useEffect(() => {
    if (activeOption !== null) list.current?.children[activeOption]?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [activeOption]);

  function choose(index: number) {
    onChange(phoneCountries[index].code);
    setActiveIndex(null);
  }

  function toggle() {
    search.current = { text: '', time: 0 };
    trigger.current?.focus({ preventScroll: true });
    setActiveIndex(open ? null : selectedIndex);
  }

  function handleKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const last = phoneCountries.length - 1;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        setActiveIndex(activeIndex === null ? selectedIndex
          : Math.max(0, Math.min(last, activeIndex + (event.key === 'ArrowDown' ? 1 : -1))));
        return;
      case 'Home':
      case 'End':
        event.preventDefault();
        setActiveIndex(event.key === 'Home' ? 0 : last);
        return;
      case 'Escape':
        if (!open) return;
        event.preventDefault();
        event.stopPropagation();
        setActiveIndex(null);
        return;
      case 'Enter':
      case ' ':
      case 'Tab':
        if (activeIndex === null) return;
        if (event.key !== 'Tab') event.preventDefault();
        if (activeOption !== null) choose(activeOption);
        else setActiveIndex(null);
        return;
    }
    if (event.key.length !== 1) return;
    event.preventDefault();
    const time = Date.now();
    const key = event.key.toLowerCase();
    const text = time - search.current.time < 600 ? search.current.text + key : key;
    search.current = { text, time };
    const repeated = [...text].every(character => character === key);
    const prefix = repeated ? key : text;
    const start = repeated ? (activeIndex ?? selectedIndex) + 1 : 0;
    for (let offset = 0; offset <= last; offset++) {
      const index = (start + offset) % phoneCountries.length;
      const country = phoneCountries[index];
      if (country.name.toLowerCase().startsWith(prefix) || country.callingCode.startsWith(prefix)
          || country.callingCode.slice(1).startsWith(prefix)) {
        setActiveIndex(index);
        return;
      }
    }
  }

  return (
    <div className={styles.phoneCode} ref={picker}>
      <button ref={trigger} type="button" className={styles.phoneCodeButton} role="combobox"
        aria-label="Phone country calling code" aria-expanded={open} aria-controls={listId}
        aria-describedby={value ? `${listId}-value` : undefined}
        aria-activedescendant={activeOption === null ? undefined : `${listId}-${activeOption}`}
        onKeyDown={handleKey} onClick={toggle}>
        <span aria-hidden="true">{value ? `${value.flag} ${value.callingCode}` : 'Code'}</span>
      </button>
      {value && <span id={`${listId}-value`} className={styles.srOnly}>{value.name} {value.callingCode}</span>}
      <ul id={listId} ref={list} role="listbox" aria-label="Country calling codes" className={styles.phoneCodeList} hidden={!open}>
        {open && phoneCountries.map((country, index) => (
          <li id={`${listId}-${index}`} key={country.code} role="option" aria-selected={country.code === value?.code}
            data-active={index === activeIndex} onClick={() => { choose(index); trigger.current?.focus({ preventScroll: true }); }}>
            <span>{country.name} <span aria-hidden="true">{country.flag}</span></span><span>{country.callingCode}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
