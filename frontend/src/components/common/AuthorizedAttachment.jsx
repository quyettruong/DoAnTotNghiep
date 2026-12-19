import React, { useEffect, useState } from 'react';
import { ExternalLink, FileText, Loader2, AlertCircle } from 'lucide-react';
import api from '../../api/axios';

const AuthorizedAttachment = ({ url, alt = 'Tệp đính kèm', className = 'max-h-[65vh] object-contain rounded-xl' }) => {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isPdf = Boolean(url && url.toLowerCase().endsWith('.pdf'));

  useEffect(() => {
    if (!url) {
      setBlobUrl(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let createdObjectUrl = null;
    setLoading(true);
    setError('');

    const fetchProtectedFile = async () => {
      try {
        // External/data URLs can be rendered directly; backend /api/files/** requires Bearer JWT
        if (/^(data:|blob:|https?:\/\/)/i.test(url) && !url.includes('/api/files/')) {
          if (!cancelled) {
            setBlobUrl(url);
            setLoading(false);
          }
          return;
        }
        const blob = await api.get(url, { responseType: 'blob' });
        if (cancelled) return;
        createdObjectUrl = URL.createObjectURL(blob);
        setBlobUrl(createdObjectUrl);
      } catch (err) {
        if (!cancelled) {
          setError('Không thể tải tệp đính kèm (tệp có thể đã bị xóa hoặc bạn không có quyền xem).');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchProtectedFile();

    return () => {
      cancelled = true;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [url]);

  if (!url) return null;

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-slate-300 text-xs font-semibold">
        <Loader2 size={18} className="animate-spin" /> Đang tải tệp đính kèm...
      </div>
    );
  }

  if (error || !blobUrl) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 px-4 text-rose-400 text-xs font-semibold text-center">
        <AlertCircle size={16} /> {error || 'Không tìm thấy tệp đính kèm'}
      </div>
    );
  }

  if (isPdf) {
    return (
      <a
        href={blobUrl}
        target="_blank"
        rel="noreferrer"
        className="px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs inline-flex items-center gap-2 transition-colors"
      >
        <FileText size={16} /> Mở tệp PDF kết quả trong tab mới <ExternalLink size={14} />
      </a>
    );
  }

  return <img src={blobUrl} alt={alt} className={className} />;
};

export default AuthorizedAttachment;
