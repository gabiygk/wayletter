import { useEffect, useRef, type ReactNode } from 'react';

/** A sheet over the page. A tap outside closes it. */
export function Box({ close, children, className }: { close: () => void; children: ReactNode; className?: string }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); if (!(document.activeElement instanceof HTMLInputElement)) box.current?.focus(); }, []);
  return <dialog ref={box} tabIndex={-1} className={className} onClose={close} onClick={(e) => { if (e.target === box.current) close(); }}>{children}</dialog>;
}
