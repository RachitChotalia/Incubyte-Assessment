import { useEffect } from 'react';
import { motion } from 'motion/react';
import { EDITORIAL_EASE } from '../../lib/motion.js';
import { XIcon } from './Icons.jsx';

export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-lg',
  tone = 'obsidian',
}) {
  useEffect(() => {
    if (!isOpen) return undefined;

    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose?.();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isObsidian = tone === 'obsidian';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      data-lenis-prevent=""
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#0C0B0A]/80 p-3 backdrop-blur-md sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose?.();
        }
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
        className={`flex max-h-[88vh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-2xl border shadow-2xl shadow-black/70 ${
          isObsidian
            ? 'border-[rgba(243,239,230,0.18)] bg-[#161412] text-[#F3EFE6]'
            : 'border-[rgba(12,11,10,0.18)] bg-[#F3EFE6] text-[#0C0B0A]'
        }`}
      >
        <div
          className={`flex shrink-0 items-center justify-between gap-4 border-b px-6 pb-3.5 pt-5 ${
            isObsidian ? 'border-[rgba(243,239,230,0.10)]' : 'border-[rgba(12,11,10,0.12)]'
          }`}
        >
          <h2
            id="modal-title"
            className={`font-display text-lg font-bold tracking-tight ${
              isObsidian ? 'text-[#F3EFE6]' : 'text-[#0C0B0A]'
            }`}
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={() => onClose?.()}
            aria-label="Close modal"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F09D2B] ${
              isObsidian
                ? 'text-[#A19A8E] hover:bg-white/8 hover:text-[#F3EFE6]'
                : 'text-slate-500 hover:bg-black/6 hover:text-[#0C0B0A]'
            }`}
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>
        <div
          data-lenis-prevent=""
          data-testid="modal-scroll-body"
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5"
        >
          {children}
        </div>
      </motion.div>
    </div>
  );
}
