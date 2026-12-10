'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Copy, Download } from 'lucide-react';
import { useToast } from './Providers';

export function QrCodeModal({
  url,
  title,
  onClose,
}: {
  url: string;
  title: string;
  onClose: () => void;
}) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const { toast } = useToast();

  useEffect(() => {
    QRCode.toDataURL(url, { width: 280, margin: 2 }).then(setDataUrl).catch(console.error);
  }, [url]);

  const copyLink = () => {
    navigator.clipboard.writeText(url);
    toast('Test link copied to clipboard', 'success');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-sm w-full p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-lg text-slate-900 dark:text-white">Share Test Link</h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4 truncate">{title}</p>
        <div className="flex justify-center bg-white p-4 rounded-xl border border-slate-200 mb-4">
          {dataUrl ? (
            <img src={dataUrl} alt="Test QR Code" className="w-56 h-56" />
          ) : (
            <div className="w-56 h-56 flex items-center justify-center text-sm text-slate-400">
              Generating QR...
            </div>
          )}
        </div>
        <div className="text-xs bg-slate-100 dark:bg-slate-800 p-2.5 rounded-lg font-mono break-all mb-4">
          {url}
        </div>
        <div className="flex gap-2">
          <button
            onClick={copyLink}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
          >
            <Copy className="w-4 h-4" />
            Copy Link
          </button>
          {dataUrl && (
            <a
              href={dataUrl}
              download={`examforge-qr.png`}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-4 h-4" />
              PNG
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
