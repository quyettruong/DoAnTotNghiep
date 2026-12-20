import React, { useEffect } from 'react';
import { Printer, X } from 'lucide-react';

/**
 * Shared viewport-safe modal wrapper for printable medical slips and QR tickets.
 * Keeps the close/print toolbar pinned within the screen and supports backdrop/Escape closing.
 */
export default function PrintableModalShell({
  title,
  icon,
  printLabel = 'In Phiếu',
  printButtonClass = 'bg-blue-600 hover:bg-blue-500',
  maxWidthClass = 'max-w-lg',
  onClose,
  onPrint,
  footer,
  children,
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handlePrint = () => {
    if (onPrint) {
      onPrint();
    } else {
      window.print();
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 !mt-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 print:static print:block print:bg-transparent print:p-0"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`bg-white rounded-3xl shadow-2xl w-full ${maxWidthClass} max-h-[90vh] flex flex-col overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-200 print:max-h-none print:overflow-visible print:shadow-none print:border-none print:rounded-none`}
      >
        <div className="print:hidden flex-shrink-0 bg-slate-900 text-white px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            {icon}
            <span className="font-bold text-sm tracking-wide">{title}</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handlePrint}
              className={`flex items-center space-x-1.5 ${printButtonClass} text-white px-3.5 py-1.5 rounded-xl text-xs font-semibold shadow-sm transition-all`}
            >
              <Printer className="w-4 h-4" />
              <span>{printLabel}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ"
              title="Đóng"
              className="p-1.5 hover:bg-slate-800 rounded-xl text-slate-300 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto print:overflow-visible">
          {children}
        </div>

        {footer && (
          <div className="print:hidden flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
