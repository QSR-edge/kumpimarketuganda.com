import React, { useState } from 'react';
import {
  Copy,
  Check,
  Download,
  ExternalLink,
  Code2,
  Cpu,
  Layers,
  Sparkles,
  Info,
  CheckCircle2,
  Terminal,
  FileCode,
  ShieldCheck,
  Eye,
  EyeOff
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import publicWorkerCode from '../../cloudflare/worker.js?raw';
import accountWorkerCode from '../../cloudflare/account-worker.js?raw';

export const AdminWorkerTab: React.FC = () => {
  const { addToast } = useApp();
  const [selectedTarget, setSelectedTarget] = useState<'public' | 'account'>('public');
  const [hasCopied, setHasCopied] = useState(false);
  const [showCodePreview, setShowCodePreview] = useState(false);

  const activeCode = selectedTarget === 'public' ? publicWorkerCode : accountWorkerCode;
  const filename = selectedTarget === 'public' ? 'worker.js' : 'account-worker.js';
  const sizeKb = Math.round(activeCode.length / 1024);
  const linesCount = activeCode.split('\n').length;

  const handleCopyCode = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(activeCode);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = activeCode;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setHasCopied(true);
      addToast(`Copied ${filename} (${sizeKb} KB) to clipboard!`, 'success');
      setTimeout(() => setHasCopied(false), 3500);
    } catch {
      addToast('Could not auto-copy to clipboard. You can select and copy from the code preview box below.', 'error');
      setShowCodePreview(true);
    }
  };

  const handleDownloadCode = () => {
    try {
      const blob = new Blob([activeCode], { type: 'application/javascript;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addToast(`Downloaded ${filename} (${sizeKb} KB)`, 'success');
    } catch (err: any) {
      addToast(err?.message || 'Failed to download file', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-700/50">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-indigo-500/20 text-indigo-300 rounded-lg shrink-0">
                <Cpu className="w-4 h-4" />
              </span>
              <h2 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
                Cloudflare Worker Deployment
              </h2>
              <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-semibold rounded-full">
                Ready to Deploy
              </span>
            </div>
            <p className="text-xs text-slate-300">
              Copy the compiled worker bundle with one click and paste it directly into your Cloudflare Worker editor.
            </p>
          </div>

          <a
            href="https://dash.cloudflare.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl transition-colors shrink-0 border border-white/10 cursor-pointer"
          >
            <span>Open Cloudflare</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Target Selector & Quick Actions */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-4">
        {/* Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <label className="text-xs font-bold text-slate-900 block">Select Worker Target:</label>
            <p className="text-[11px] text-slate-500">
              {selectedTarget === 'public'
                ? 'Main Public Worker (includes D1, JjumaPay withdrawals, payments, ads, ambassador program)'
                : 'Account Worker (registered accounts, Worker Dashboard PIN security, and task management)'}
            </p>
          </div>

          <div className="inline-flex p-1 bg-slate-100 rounded-xl shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setSelectedTarget('public')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                selectedTarget === 'public'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Public Worker ({Math.round(publicWorkerCode.length / 1024)} KB)
            </button>
            <button
              type="button"
              onClick={() => setSelectedTarget('account')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                selectedTarget === 'account'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Account Worker ({Math.round(accountWorkerCode.length / 1024)} KB)
            </button>
          </div>
        </div>

        {/* Action Buttons Strip */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleCopyCode}
            className={`px-4 py-2.5 text-xs font-bold rounded-xl cursor-pointer shadow-xs flex items-center gap-2 transition-all ${
              hasCopied
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white ring-2 ring-emerald-400/50'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            {hasCopied ? (
              <>
                <Check className="w-4 h-4 text-emerald-200" />
                <span>Copied to Clipboard! ({sizeKb} KB)</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy {filename} Code</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadCode}
            className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl cursor-pointer transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download {filename}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCodePreview(!showCodePreview)}
            className="px-3 py-2.5 text-slate-600 hover:text-slate-900 text-xs font-medium rounded-xl cursor-pointer hover:bg-slate-50 transition-colors flex items-center gap-1.5 ml-auto"
          >
            {showCodePreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showCodePreview ? 'Hide Code Box' : 'View Code Box'}</span>
          </button>
        </div>

        {/* Code Metadata Chips */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 pt-1">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-50 border border-slate-200 rounded-md">
            <FileCode className="w-3 h-3 text-slate-400" />
            <span className="font-mono">{filename}</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-50 border border-slate-200 rounded-md">
            <Layers className="w-3 h-3 text-slate-400" />
            <span>{sizeKb} KB (Bundled ES Module)</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-50 border border-slate-200 rounded-md">
            <Code2 className="w-3 h-3 text-slate-400" />
            <span>{linesCount.toLocaleString()} lines</span>
          </span>
        </div>
      </div>

      {/* Step by Step Cloudflare Instructions */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3">
        <h3 className="text-xs font-bold text-slate-900 flex items-center gap-2">
          <Terminal className="w-4 h-4 text-emerald-600" />
          <span>How to update your Worker in Cloudflare (30 Seconds)</span>
        </h3>

        <ol className="space-y-2 text-xs text-slate-600 list-decimal list-inside">
          <li className="leading-relaxed">
            Click the <strong className="text-slate-900 font-semibold">Copy {filename} Code</strong> button above.
          </li>
          <li className="leading-relaxed">
            Go to your{' '}
            <a
              href="https://dash.cloudflare.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-700 font-semibold underline hover:text-emerald-800"
            >
              Cloudflare Dashboard
            </a>{' '}
            → navigate to <strong className="text-slate-900 font-semibold">Workers &amp; Pages</strong> → click your Worker.
          </li>
          <li className="leading-relaxed">
            In the top right, click <strong className="text-slate-900 font-semibold">Edit Code</strong>.
          </li>
          <li className="leading-relaxed">
            Select all the existing code in the editor (<kbd className="px-1 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono text-[10px]">Ctrl+A</kbd> on Windows or <kbd className="px-1 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono text-[10px]">Cmd+A</kbd> on Mac).
          </li>
          <li className="leading-relaxed">
            Paste the copied code (<kbd className="px-1 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono text-[10px]">Ctrl+V</kbd> / <kbd className="px-1 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono text-[10px]">Cmd+V</kbd>).
          </li>
          <li className="leading-relaxed">
            Click <strong className="text-emerald-700 font-semibold">Save and Deploy</strong>. Your changes take effect worldwide in milliseconds!
          </li>
        </ol>

        <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-[11px] text-slate-600">
          <div className="font-semibold text-slate-900 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Required Cloudflare Worker Settings &amp; Secrets</span>
          </div>
          <p>
            Make sure these are configured in your Worker under{' '}
            <strong className="text-slate-800 font-medium">Settings → Variables and Secrets</strong>:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono text-[10.5px]">
            <div className="bg-white p-2 rounded-lg border border-slate-200">
              <span className="text-slate-400">Secret:</span> <strong className="text-slate-900">JJUMA_SECRET_KEY</strong>
              <div className="text-[10px] text-slate-500 font-sans mt-0.5">Your live JjumaPay secret key (used for payments &amp; payouts)</div>
            </div>
            <div className="bg-white p-2 rounded-lg border border-slate-200">
              <span className="text-slate-400">Secret:</span> <strong className="text-slate-900">JJUMA_PUBLIC_KEY</strong>
              <div className="text-[10px] text-slate-500 font-sans mt-0.5">Your JjumaPay public key</div>
            </div>
            <div className="bg-white p-2 rounded-lg border border-slate-200">
              <span className="text-slate-400">D1 Binding:</span> <strong className="text-slate-900">DB</strong>
              <div className="text-[10px] text-slate-500 font-sans mt-0.5">Bound to your Cloudflare D1 database</div>
            </div>
            <div className="bg-white p-2 rounded-lg border border-slate-200">
              <span className="text-slate-400">R2 Binding:</span> <strong className="text-slate-900">BUCKET</strong>
              <div className="text-[10px] text-slate-500 font-sans mt-0.5">Bound to your Cloudflare R2 bucket for images</div>
            </div>
          </div>
        </div>
      </div>

      {/* Code Preview Box (Collapsible) */}
      {showCodePreview && (
        <div className="bg-slate-950 text-slate-200 rounded-2xl border border-slate-800 p-4 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800 pb-2">
            <span className="font-mono text-emerald-400">{filename} ({sizeKb} KB)</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-white rounded text-[11px] font-semibold cursor-pointer"
              >
                {hasCopied ? 'Copied!' : 'Copy Code'}
              </button>
            </div>
          </div>
          <textarea
            readOnly
            value={activeCode}
            rows={12}
            className="w-full bg-transparent font-mono text-[10.5px] text-slate-300 resize-y outline-none leading-relaxed select-all"
            onClick={(e) => (e.target as HTMLTextAreaElement).select()}
          />
          <p className="text-[10px] text-slate-500">
            Click inside the box to select all text, or use the copy button above.
          </p>
        </div>
      )}
    </div>
  );
};
