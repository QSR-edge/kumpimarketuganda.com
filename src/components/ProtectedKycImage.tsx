import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { isSafeMediaUrl } from '../lib/sanitize';
import { ShieldCheck, Lock } from 'lucide-react';

interface ProtectedKycImageProps {
  src?: string;
  alt: string;
  className?: string;
  emptyLabel?: string;
  fallback?: React.ReactNode;
}

function isProtectedPrivateSrc(src: string): boolean {
  const clean = src.trim();
  return (
    clean.includes('kumpimarketaccountworker.saviorquest3.workers.dev') ||
    clean.includes('key=kyc') ||
    clean.includes('key=avatars') ||
    clean.startsWith('kyc/') ||
    clean.startsWith('avatars/') ||
    clean.includes('/api/uploads')
  );
}

export const ProtectedKycImage: React.FC<ProtectedKycImageProps> = ({
  src,
  alt,
  className = 'w-full h-48 object-contain rounded-xl border border-slate-200 bg-slate-50',
  emptyLabel = 'No document uploaded',
  fallback
}) => {
  const [resolvedUrl, setResolvedUrl] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrlToRevoke: string | null = null;
    const clean = (src || '').trim();

    if (!clean) {
      setResolvedUrl('');
      setError(null);
      setLoading(false);
      return;
    }

    if (!isProtectedPrivateSrc(clean) && !isSafeMediaUrl(clean)) {
      setResolvedUrl('');
      setError('Blocked unsafe media URL');
      setLoading(false);
      return;
    }

    if (clean.startsWith('data:image/') || clean.startsWith('blob:') || !isProtectedPrivateSrc(clean)) {
      setResolvedUrl(clean);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    api
      .fetchProtectedImageUrl(clean)
      .then((url) => {
        if (!active) {
          if (url.startsWith('blob:')) URL.revokeObjectURL(url);
          return;
        }
        if (url.startsWith('blob:')) {
          objectUrlToRevoke = url;
        }
        setResolvedUrl(url);
      })
      .catch((err: any) => {
        if (!active) return;
        setError(err?.message || 'Unable to load protected document');
        setResolvedUrl('');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (objectUrlToRevoke) {
        URL.revokeObjectURL(objectUrlToRevoke);
      }
    };
  }, [src]);

  if (!src || !src.trim()) {
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }
    return (
      <div className="w-full h-40 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-slate-400 text-xs gap-1.5 p-4 text-center">
        <Lock className="w-5 h-5" />
        <span>{emptyLabel}</span>
      </div>
    );
  }

  if (loading) {
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }
    return (
      <div className="w-full h-40 rounded-xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-slate-500 text-xs gap-2 p-4">
        <div className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
        <span>Decrypting protected document...</span>
      </div>
    );
  }

  if (error || !resolvedUrl) {
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }
    return (
      <div className="w-full h-40 rounded-xl border border-amber-200 bg-amber-50 flex flex-col items-center justify-center text-amber-800 text-xs gap-1.5 p-4 text-center">
        <ShieldCheck className="w-5 h-5 text-amber-600" />
        <span>{error || 'Document protected'}</span>
      </div>
    );
  }

  return <img src={resolvedUrl} alt={alt} className={className} />;
};
