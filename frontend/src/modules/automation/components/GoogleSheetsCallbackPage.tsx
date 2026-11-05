import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { FileSpreadsheet, Check, AlertCircle, ArrowLeft } from 'lucide-react';

export const GoogleSheetsCallbackPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const status = searchParams.get('status') || 'success';
  const email = searchParams.get('email') || '';
  const errorMsg = searchParams.get('error') || '';
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    if (status === 'success') {
      // 1. Notify via localStorage (same-origin across all windows/tabs on port 5173!)
      try {
        localStorage.setItem('google_sheets_auth_success', Date.now().toString());
      } catch (e) {}

      // 2. Notify via BroadcastChannel (same-origin port 5173!)
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          const bc = new BroadcastChannel('google_sheets_auth');
          bc.postMessage({ type: 'GOOGLE_AUTH_SUCCESS', email });
          bc.close();
        }
      } catch (e) {}

      // 3. Notify via window.opener
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage({ type: 'GOOGLE_AUTH_SUCCESS', email }, '*');
        }
      } catch (e) {}

      // 4. Try auto-closing the popup window
      const timer = setTimeout(() => {
        handleClose();
      }, 900);

      return () => clearTimeout(timer);
    }
  }, [status, email]);

  const handleClose = () => {
    try {
      window.close();
      setClosed(true);
    } catch (e) {
      // ignore
    }
    // If window.close() was prevented by browser policy (e.g. cross-domain OAuth redirects):
    setTimeout(() => {
      try {
        navigate('/automation');
      } catch (e) {
        window.location.href = '/automation';
      }
    }, 300);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-5 animate-in fade-in duration-150">
        <div className="w-16 h-16 rounded-2xl bg-emerald-600 flex items-center justify-center text-white mx-auto shadow-md shadow-emerald-600/20">
          {status === 'success' ? (
            <FileSpreadsheet className="w-9 h-9" />
          ) : (
            <AlertCircle className="w-9 h-9" />
          )}
        </div>

        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            {status === 'success' ? 'Connected to Google Sheets!' : 'Connection Failed'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {status === 'success'
              ? email
                ? `Account "${email}" has been linked successfully.`
                : 'Your Google account has been successfully linked.'
              : errorMsg || 'An error occurred during authentication.'}
          </p>
        </div>

        {status === 'success' ? (
          <div className="space-y-3 pt-2">
            <p className="text-[11px] text-slate-400">
              Closing window and returning to InstaFlow CRM...
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Close Window & Return to CRM</span>
            </button>
          </div>
        ) : (
          <div className="pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Automation Builder</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
