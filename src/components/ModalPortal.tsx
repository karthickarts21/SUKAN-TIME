import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

// Module-level ref-counted scroll lock & Escape key stack so nested overlays behave cleanly
let activeScrollLocks = 0;
let previousBodyOverflow = '';
const escapeStack: { id: string; onClose: () => void }[] = [];

function handleGlobalKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || escapeStack.length === 0) return;
  const top = escapeStack[escapeStack.length - 1];
  event.stopPropagation();
  top.onClose();
}

interface ModalPortalProps {
  children: React.ReactNode;
  onClose?: () => void;
  lockScroll?: boolean;
}

export const ModalPortal: React.FC<ModalPortalProps> = ({
  children,
  onClose,
  lockScroll = true,
}) => {
  const id = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Manage body scroll lock (ref-counted for nested dialogs)
  useEffect(() => {
    if (!lockScroll || typeof document === 'undefined') return;
    if (activeScrollLocks === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    activeScrollLocks += 1;
    return () => {
      activeScrollLocks = Math.max(0, activeScrollLocks - 1);
      if (activeScrollLocks === 0) {
        document.body.style.overflow = previousBodyOverflow;
      }
    };
  }, [lockScroll]);

  // Manage Escape key closing for the topmost overlay only
  useEffect(() => {
    if (!onCloseRef.current || typeof window === 'undefined') return;
    const entry = { id, onClose: () => onCloseRef.current?.() };
    if (escapeStack.length === 0) {
      window.addEventListener('keydown', handleGlobalKeyDown);
    }
    escapeStack.push(entry);
    return () => {
      const idx = escapeStack.findIndex((item) => item.id === id);
      if (idx !== -1) escapeStack.splice(idx, 1);
      if (escapeStack.length === 0) {
        window.removeEventListener('keydown', handleGlobalKeyDown);
      }
    };
  }, [id, Boolean(onClose)]);

  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
};
