'use client';

import React from 'react';
import { X, Keyboard } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const GROUPS = [
  {
    title: 'Navigation',
    items: [
      { keys: 'Alt + 0', desc: 'Open Mode Picker (Normal / Answer Space / OMR)' },
      { keys: 'Alt + 1', desc: 'Go to Step 1 — Template & Setup' },
      { keys: 'Alt + 2', desc: 'Go to Step 2 — Paste / Import Questions' },
      { keys: 'Alt + 3', desc: 'Go to Step 3 — Split-Screen Editor' },
      { keys: 'Alt + 4', desc: 'Go to Step 4 — Print & Export' },
      { keys: 'Alt + 5', desc: 'Go to Step 5 — OMR Sheet & Auto-Grading' },
      { keys: '?', desc: 'Open / close this Keyboard Shortcuts guide' },
    ],
  },
  {
    title: 'Editor & Question Bank',
    items: [
      { keys: 'Ctrl + Z', desc: 'Undo last edit or layout move' },
      { keys: 'Ctrl + Y / Ctrl+Shift+Z', desc: 'Redo' },
      { keys: 'Ctrl + B', desc: 'Open / close Question Bank' },
      { keys: 'M', desc: 'Toggle Move / Edit live layout mode' },
      { keys: 'G', desc: 'Toggle Multi-Select mode in layout' },
    ],
  },
  {
    title: 'Live Preview Layout Mode',
    items: [
      { keys: 'Arrow Keys', desc: 'Nudge selected element(s) by 2 px' },
      { keys: 'Shift + Arrow Keys', desc: 'Nudge selected element(s) by 10 px' },
      { keys: 'Shift + Click', desc: 'Select / deselect multiple elements' },
      { keys: 'Double-Click Text', desc: 'Edit heading or question text inline' },
      { keys: 'Ctrl + A', desc: 'Select all elements on the sheet' },
      { keys: 'Ctrl + 0', desc: 'Reset position & size of selected elements' },
      { keys: 'Esc', desc: 'Clear selection / close dialog' },
    ],
  },
  {
    title: 'Preview Zoom',
    items: [
      { keys: 'Pinch / Ctrl + Scroll', desc: 'Zoom ONLY the live preview pane' },
      { keys: 'Double-Click Margin', desc: 'Toggle between Fit and 100% zoom' },
    ],
  },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  open,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/50 flex items-center justify-center p-4 print:hidden"
      onClick={onClose}
    >
      <div
        className="bg-[#fffefc] rounded-xl border border-[#dcd6ca] shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#e0dbd1] bg-[#f8f5ef] flex items-center justify-between sticky top-0">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#1b365d]" />
            <h2 className="font-display text-lg font-bold text-[#1c1917]">
              Keyboard Shortcuts
            </h2>
          </div>
          <button onClick={onClose} className="p-1 text-[#57534e] hover:text-[#1c1917]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
          {GROUPS.map((grp) => (
            <div key={grp.title} className="space-y-2">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-[#78716c] border-b border-[#ece7dd] pb-1">
                {grp.title}
              </h3>
              <ul className="space-y-1.5">
                {grp.items.map((item) => (
                  <li key={item.keys} className="flex items-start justify-between gap-3">
                    <span className="text-[#44403c]">{item.desc}</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-[#f2efe9] border border-[#d6d0c4] font-mono text-[10px] font-semibold text-[#1c1917] whitespace-nowrap">
                      {item.keys}
                    </kbd>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
