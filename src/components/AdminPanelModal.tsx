import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Lock, LogOut, Trash2, Upload, X } from 'lucide-react';
import {
  ADMIN_SLOT_GROUPS,
  ALLOWED_ACCEPT_ATTR,
  ALLOWED_LOGO_ACCEPT_ATTR,
  MAX_VIDEO_BYTES,
  SINGLE_SLOT_LABELS,
  type HospitalMediaManifest,
  type MediaAsset,
  type SingleMediaSlot,
  type UploadTargetSlot,
} from '../types/hospital';
import { BrandLogo } from './BrandLogo';
import { MediaFrame } from './MediaFrame';

interface AdminPanelModalProps {
  open: boolean;
  onClose: () => void;
  manifest: HospitalMediaManifest;
  onManifestChange: (next: HospitalMediaManifest) => void;
}

interface PendingUpload {
  slot: UploadTargetSlot;
  slotLabel: string;
  file: File;
  previewUrl: string;
  isVideo: boolean;
  caption: string;
  roomCategory: string;
}

type AuthView = 'login' | 'setup' | 'forgot' | 'reset';

interface AuthSessionPayload {
  authenticated?: boolean;
  setupRequired?: boolean;
  envPasswordConfigured?: boolean;
  adminEmailConfigured?: boolean;
  emailDeliveryConfigured?: boolean;
  token?: string;
  error?: string;
  message?: string;
  ok?: boolean;
}

const BACKEND_MISSING_MESSAGE =
  'Admin API is not running on this host. Make sure the server is deployed and ADMIN_PASSWORD is set in Environment Variables.';

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return null;
  }
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function AdminPanelModal({
  open,
  onClose,
  manifest,
  onManifestChange,
}: AdminPanelModalProps) {
  const authTokenRef = useRef<string | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authView, setAuthView] = useState<AuthView>('login');
  const [envPasswordConfigured, setEnvPasswordConfigured] = useState(false);
  const [emailDeliveryConfigured, setEmailDeliveryConfigured] = useState(false);
  const [backendUnavailable, setBackendUnavailable] = useState(false);

  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [pending, setPending] = useState<PendingUpload | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const getAuthHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (authTokenRef.current) {
      headers.Authorization = `Bearer ${authTokenRef.current}`;
    }
    return headers;
  };

  useEffect(() => {
    if (!open) return;
    let active = true;
    setCheckingAuth(true);
    setAuthError(null);
    setAuthNotice(null);
    setErrorMessage(null);
    setStatusMessage(null);
    setBackendUnavailable(false);

    fetch('/api/admin/session', {
      headers: getAuthHeaders(),
      credentials: 'include',
    })
      .then(async (res) => {
        const data = await parseJsonSafe<AuthSessionPayload>(res);
        if (!active) return;
        if (!data) {
          setBackendUnavailable(true);
          setAuthenticated(false);
          setAuthError(BACKEND_MISSING_MESSAGE);
          return;
        }
        setEnvPasswordConfigured(Boolean(data.envPasswordConfigured));
        setEmailDeliveryConfigured(Boolean(data.emailDeliveryConfigured));
        const isAuthed = Boolean(data.authenticated);
        setAuthenticated(isAuthed);
        if (!isAuthed) {
          setAuthView(data.setupRequired ? 'setup' : 'login');
        }
      })
      .catch(() => {
        if (active) {
          setAuthenticated(false);
          setBackendUnavailable(true);
          setAuthError('Unable to reach server. Please check your connection.');
        }
      })
      .finally(() => {
        if (active) setCheckingAuth(false);
      });

    return () => {
      active = false;
    };
  }, [open]);

  // Revoke object URL preview whenever pending changes or modal unmounts
  useEffect(() => {
    return () => {
      if (pending?.previewUrl) {
        URL.revokeObjectURL(pending.previewUrl);
      }
    };
  }, [pending]);

  if (!open) return null;

  const applySessionFlags = (data: AuthSessionPayload) => {
    if (typeof data.envPasswordConfigured === 'boolean') {
      setEnvPasswordConfigured(data.envPasswordConfigured);
    }
    if (typeof data.emailDeliveryConfigured === 'boolean') {
      setEmailDeliveryConfigured(data.emailDeliveryConfigured);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'include',
        body: JSON.stringify({ password }),
      });
      const data = await parseJsonSafe<AuthSessionPayload>(res);
      if (!data) {
        setBackendUnavailable(true);
        setAuthError(BACKEND_MISSING_MESSAGE);
        return;
      }
      applySessionFlags(data);
      if (res.status === 409 && data.setupRequired) {
        setAuthView('setup');
        setAuthError(data.error || 'Complete initial admin setup first.');
        return;
      }
      if (!res.ok || !data.authenticated) {
        setAuthError(data.error || 'Incorrect password.');
        return;
      }
      authTokenRef.current = data.token || null;
      setAuthenticated(true);
      setPassword('');
    } catch {
      setAuthError('Unable to reach server. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleInitialSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    if (newPassword.length < 8) {
      setAuthError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'include',
        body: JSON.stringify({ newPassword }),
      });
      const data = await parseJsonSafe<AuthSessionPayload>(res);
      if (!data) {
        setBackendUnavailable(true);
        setAuthError(BACKEND_MISSING_MESSAGE);
        return;
      }
      applySessionFlags(data);
      if (!res.ok || !data.authenticated) {
        setAuthError(data.error || 'Could not save admin password.');
        if (res.status === 403) {
          setAuthView('login');
        }
        return;
      }
      authTokenRef.current = data.token || null;
      setAuthenticated(true);
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      setAuthError('Unable to reach server. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      const res = await fetch('/api/admin/forgot-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'include',
        body: JSON.stringify({ email: resetEmail.trim() }),
      });
      const data = await parseJsonSafe<AuthSessionPayload>(res);
      if (!data) {
        setBackendUnavailable(true);
        setAuthError(BACKEND_MISSING_MESSAGE);
        return;
      }
      if (!res.ok) {
        setAuthError(data.error || 'Could not process reset request.');
        return;
      }
      setAuthNotice(
        data.message ||
          'If this email matches the registered admin email, a 6-digit reset code has been sent.'
      );
      setAuthView('reset');
    } catch {
      setAuthError('Unable to reach server. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    if (newPassword.length < 8) {
      setAuthError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch('/api/admin/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'include',
        body: JSON.stringify({
          email: resetEmail.trim(),
          code: resetCode.trim(),
          newPassword,
        }),
      });
      const data = await parseJsonSafe<AuthSessionPayload>(res);
      if (!data) {
        setBackendUnavailable(true);
        setAuthError(BACKEND_MISSING_MESSAGE);
        return;
      }
      applySessionFlags(data);
      if (!res.ok || !data.authenticated) {
        setAuthError(data.error || 'Invalid reset code.');
        return;
      }
      authTokenRef.current = data.token || null;
      setAuthenticated(true);
      setResetCode('');
      setNewPassword('');
      setConfirmPassword('');
      setAuthNotice(null);
      setStatusMessage('Admin password updated successfully.');
    } catch {
      setAuthError('Unable to reach server. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
    } catch {
      // ignore network cleanup failure
    }
    authTokenRef.current = null;
    setAuthenticated(false);
    setAuthView('login');
    setAuthError(null);
    setAuthNotice(null);
    setPending(null);
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const handlePickFile = (
    slot: UploadTargetSlot,
    slotLabel: string,
    file: File | undefined
  ) => {
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(null);

    const ext = file.name.toLowerCase().split('.').pop() || '';
    const isLogo = slot === 'logo';
    const isValidType = isLogo
      ? ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type) ||
        ['jpg', 'jpeg', 'png', 'webp'].includes(ext)
      : ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'video/mp4'].includes(
          file.type
        ) || ['jpg', 'jpeg', 'png', 'webp', 'mp4'].includes(ext);

    if (!isValidType) {
      setErrorMessage(
        isLogo
          ? 'Logo must be a JPG, PNG, or WEBP image.'
          : 'Only JPG, PNG, WEBP photos and MP4 videos are supported.'
      );
      return;
    }

    if (file.size > MAX_VIDEO_BYTES) {
      setErrorMessage('File is larger than 30 MB. Please choose a smaller file.');
      return;
    }

    const isVideo = file.type === 'video/mp4' || ext === 'mp4';
    const previewUrl = URL.createObjectURL(file);

    setPending((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return {
        slot,
        slotLabel,
        file,
        previewUrl,
        isVideo,
        caption: '',
        roomCategory: '',
      };
    });
  };

  const handleCancelPending = () => {
    setPending(null);
    setUploadProgress(null);
    setErrorMessage(null);
  };

  const handleConfirmUpload = () => {
    if (!pending) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setUploadProgress(0);
    setBusyAction(pending.slot);

    const formData = new FormData();
    formData.append('slot', pending.slot);
    if (pending.caption.trim()) {
      formData.append('label', pending.caption.trim());
    }
    if (pending.slot === 'gallery' && pending.roomCategory) {
      formData.append('roomCategory', pending.roomCategory);
    }
    formData.append('file', pending.file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/upload', true);
    xhr.withCredentials = true;

    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    if (authTokenRef.current) {
      xhr.setRequestHeader('Authorization', `Bearer ${authTokenRef.current}`);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        setUploadProgress(pct);
      }
    };

    xhr.onload = () => {
      setBusyAction(null);
      try {
        const data = JSON.parse(xhr.responseText || '{}') as {
          manifest?: HospitalMediaManifest;
          error?: string;
        };
        if (xhr.status === 401) {
          setAuthenticated(false);
          setUploadProgress(null);
          setErrorMessage('Session expired. Please sign in again.');
          return;
        }
        if (xhr.status < 200 || xhr.status >= 300 || !data.manifest) {
          setUploadProgress(null);
          setErrorMessage(data.error || 'Upload failed.');
          return;
        }

        setUploadProgress(100);
        onManifestChange(data.manifest);
        const targetName =
          pending.slot === 'gallery'
            ? 'Gallery'
            : SINGLE_SLOT_LABELS[pending.slot];
        setStatusMessage(`Saved to ${targetName}. Live on the main website now.`);
        setPending(null);
        window.setTimeout(() => setUploadProgress(null), 900);
      } catch {
        setUploadProgress(null);
        setErrorMessage('Unexpected response while saving file.');
      }
    };

    xhr.onerror = () => {
      setBusyAction(null);
      setUploadProgress(null);
      setErrorMessage('Network error during upload. Please try again.');
    };

    xhr.send(formData);
  };

  const handleDeleteSlot = async (slot: SingleMediaSlot) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyAction(slot);
    try {
      const res = await fetch(`/api/admin/media/${slot}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      const data = (await res.json()) as {
        manifest?: HospitalMediaManifest;
        error?: string;
      };
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (!res.ok || !data.manifest) {
        setErrorMessage(data.error || 'Could not delete media.');
        return;
      }
      onManifestChange(data.manifest);
      setStatusMessage(`Deleted media from ${SINGLE_SLOT_LABELS[slot]}.`);
    } catch {
      setErrorMessage('Delete request failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteGalleryItem = async (id: string) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyAction(id);
    try {
      const res = await fetch(`/api/admin/gallery/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      const data = (await res.json()) as {
        manifest?: HospitalMediaManifest;
        error?: string;
      };
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (!res.ok || !data.manifest) {
        setErrorMessage(data.error || 'Could not delete gallery item.');
        return;
      }
      onManifestChange(data.manifest);
      setStatusMessage('Gallery item deleted.');
    } catch {
      setErrorMessage('Delete request failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const renderSingleRoomRow = (
    number: string,
    slot: SingleMediaSlot,
    label: string,
    imageOnly = false
  ) => {
    const asset: MediaAsset | undefined = manifest.slots[slot];
    const isBusy = busyAction === slot;

    return (
      <div
        key={slot}
        className="flex flex-col gap-4 border border-slate-300/12 bg-[#071020] p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative h-20 w-28 shrink-0 overflow-hidden border border-slate-300/10 bg-[#04070D]">
            {asset ? (
              <MediaFrame asset={asset} alt={label} className="h-full w-full" />
            ) : (
              <div className="flex h-full w-full items-center justify-center px-1.5 text-center text-[10px] text-slate-400">
                {label}
              </div>
            )}
          </div>

          <div className="min-w-0">
            <p className="text-sm font-medium text-white">
              <span className="tabular-nums text-blue-300 mr-2">{number}.</span>
              {label}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {asset
                ? `${asset.type === 'video' ? 'Video (MP4)' : 'Photo'}${
                    asset.fileSize ? ` · ${formatBytes(asset.fileSize)}` : ''
                  }`
                : 'Empty frame'}
            </p>
            {asset?.label && (
              <p className="mt-1 truncate text-xs text-slate-300">{asset.label}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label className="inline-flex min-h-[44px] flex-1 sm:flex-none cursor-pointer items-center justify-center gap-2 whitespace-nowrap bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{asset ? 'Replace' : 'Upload'}</span>
            <input
              type="file"
              accept={imageOnly ? ALLOWED_LOGO_ACCEPT_ATTR : ALLOWED_ACCEPT_ATTR}
              disabled={isBusy || Boolean(pending)}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                handlePickFile(slot, label, file);
                e.target.value = '';
              }}
            />
          </label>

          {asset && (
            <button
              type="button"
              disabled={isBusy || Boolean(pending)}
              onClick={() => void handleDeleteSlot(slot)}
              aria-label={`Delete ${label}`}
              className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center border border-slate-300/20 text-slate-300 transition-colors hover:border-rose-400 hover:text-rose-300 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Admin media panel"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070D]/94 p-2.5 sm:p-6 backdrop-blur-md"
    >
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden border border-slate-300/18 bg-[#050b16]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-300/12 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 text-blue-300" aria-hidden="true" />
            <h2 className="font-display text-2xl font-medium text-white">
              Admin Upload Panel
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {authenticated && (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex min-h-[40px] items-center gap-1.5 border border-slate-300/20 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-slate-300/45 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin panel"
              className="flex h-10 w-10 items-center justify-center border border-slate-300/20 text-slate-200 transition-colors hover:border-blue-400 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {checkingAuth ? (
            <div className="py-16 text-center text-sm text-slate-400">
              Checking access...
            </div>
          ) : !authenticated ? (
            <div className="mx-auto max-w-sm py-10">
              <div className="mb-6">
                <BrandLogo logo={manifest.slots.logo} />
              </div>

              {authView === 'setup' && (
                <form onSubmit={handleInitialSetup}>
                  <p className="text-xs font-medium tracking-[0.2em] text-blue-300 uppercase">
                    First-Time Setup
                  </p>
                  <h3 className="mt-2 font-display text-3xl font-medium text-white">
                    Set Admin Password
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">
                    No <span className="text-slate-200">ADMIN_PASSWORD</span> environment variable is set yet. Create your initial admin password (minimum 8 characters), or set <span className="text-slate-200">ADMIN_PASSWORD</span> in Vercel Environment Variables.
                  </p>

                  <div className="mt-6">
                    <label
                      htmlFor="admin-setup-password"
                      className="block text-xs font-medium tracking-[0.14em] text-slate-300 uppercase"
                    >
                      New Admin Password
                    </label>
                    <input
                      id="admin-setup-password"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="mt-2 w-full border-b border-slate-300/25 bg-transparent py-3 text-base text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none"
                    />
                  </div>

                  <div className="mt-5">
                    <label
                      htmlFor="admin-setup-confirm"
                      className="block text-xs font-medium tracking-[0.14em] text-slate-300 uppercase"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="admin-setup-confirm"
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="mt-2 w-full border-b border-slate-300/25 bg-transparent py-3 text-base text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none"
                    />
                  </div>

                  {authError && (
                    <p role="alert" className="mt-4 text-sm text-rose-300">
                      {authError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="mt-7 inline-flex min-h-[48px] w-full items-center justify-center bg-blue-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
                  >
                    {authBusy ? 'Saving...' : 'Save Password & Unlock'}
                  </button>
                </form>
              )}

              {authView === 'login' && (
                <form onSubmit={handleLogin}>
                  <p className="text-xs font-medium tracking-[0.2em] text-blue-300 uppercase">
                    Protected Access
                  </p>
                  <h3 className="mt-2 font-display text-3xl font-medium text-white">
                    Admin Sign In
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">
                    Only admin can upload, replace, or delete photos and videos (JPG, PNG, WEBP, MP4 — max 30 MB).
                  </p>

                  <div className="mt-6">
                    <label
                      htmlFor="admin-password"
                      className="block text-xs font-medium tracking-[0.14em] text-slate-300 uppercase"
                    >
                      Password
                    </label>
                    <input
                      id="admin-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter admin password"
                      className="mt-2 w-full border-b border-slate-300/25 bg-transparent py-3 text-base text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none"
                    />
                  </div>

                  {authError && (
                    <p role="alert" className="mt-4 text-sm text-rose-300">
                      {authError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={authBusy || backendUnavailable}
                    className="mt-7 inline-flex min-h-[48px] w-full items-center justify-center bg-blue-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
                  >
                    {authBusy ? 'Checking...' : 'Unlock Admin Panel'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAuthNotice(null);
                      setAuthView('forgot');
                    }}
                    className="mt-4 w-full text-center text-xs font-medium text-blue-300 transition-colors hover:text-blue-200"
                  >
                    Forgot Password? (Admin Email Reset)
                  </button>
                </form>
              )}

              {authView === 'forgot' && (
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAuthNotice(null);
                      setAuthView('login');
                    }}
                    className="mb-4 inline-flex items-center gap-1.5 text-xs text-slate-300 transition-colors hover:text-white"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Back to Sign In</span>
                  </button>

                  <p className="text-xs font-medium tracking-[0.2em] text-blue-300 uppercase">
                    Admin Recovery
                  </p>
                  <h3 className="mt-2 font-display text-3xl font-medium text-white">
                    Reset Password
                  </h3>

                  {envPasswordConfigured ? (
                    <div className="mt-4 space-y-3 border border-blue-400/25 bg-blue-500/8 p-4 text-xs leading-relaxed text-slate-200">
                      <p>
                        Your admin password is managed directly by the{' '}
                        <span className="font-semibold text-white">ADMIN_PASSWORD</span>{' '}
                        environment variable.
                      </p>
                      <p className="text-slate-300">
                        To change or reset it anytime without editing code: open your host settings (Vercel Project Settings → Environment Variables), update{' '}
                        <span className="font-semibold text-white">ADMIN_PASSWORD</span>, and redeploy.
                      </p>
                    </div>
                  ) : !emailDeliveryConfigured ? (
                    <div className="mt-4 space-y-3 border border-slate-300/18 bg-[#071020] p-4 text-xs leading-relaxed text-slate-300">
                      <p>
                        Reset codes are restricted to the configured{' '}
                        <span className="font-semibold text-white">ADMIN_EMAIL</span>{' '}
                        address.
                      </p>
                      <p>
                        To reset your password anytime without code changes, set{' '}
                        <span className="font-semibold text-white">ADMIN_PASSWORD</span>{' '}
                        in Vercel Environment Variables and redeploy. To enable emailed 6-digit reset codes, also configure{' '}
                        <span className="font-semibold text-white">ADMIN_EMAIL</span> and{' '}
                        <span className="font-semibold text-white">RESEND_API_KEY</span>{' '}
                        on the server.
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleRequestReset} className="mt-4">
                      <p className="text-xs leading-relaxed text-slate-400">
                        Enter the registered admin email address to receive a 6-digit verification code.
                      </p>
                      <div className="mt-5">
                        <label
                          htmlFor="admin-reset-email"
                          className="block text-xs font-medium tracking-[0.14em] text-slate-300 uppercase"
                        >
                          Admin Email
                        </label>
                        <input
                          id="admin-reset-email"
                          type="email"
                          required
                          value={resetEmail}
                          onChange={(e) => setResetEmail(e.target.value)}
                          placeholder="Enter admin email"
                          className="mt-2 w-full border-b border-slate-300/25 bg-transparent py-3 text-base text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none"
                        />
                      </div>

                      {authError && (
                        <p role="alert" className="mt-4 text-sm text-rose-300">
                          {authError}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={authBusy}
                        className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center bg-blue-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
                      >
                        {authBusy ? 'Sending Code...' : 'Send Reset Code'}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {authView === 'reset' && (
                <form onSubmit={handleConfirmReset}>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAuthView('forgot');
                    }}
                    className="mb-4 inline-flex items-center gap-1.5 text-xs text-slate-300 transition-colors hover:text-white"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Back</span>
                  </button>

                  <p className="text-xs font-medium tracking-[0.2em] text-blue-300 uppercase">
                    Verify Reset Code
                  </p>
                  <h3 className="mt-2 font-display text-3xl font-medium text-white">
                    Create New Password
                  </h3>

                  {authNotice && (
                    <p className="mt-3 border border-blue-400/25 bg-blue-500/8 px-3 py-2.5 text-xs text-blue-200">
                      {authNotice}
                    </p>
                  )}

                  <div className="mt-5">
                    <label
                      htmlFor="admin-reset-code"
                      className="block text-xs font-medium tracking-[0.14em] text-slate-300 uppercase"
                    >
                      6-Digit Reset Code
                    </label>
                    <input
                      id="admin-reset-code"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="mt-2 w-full border-b border-slate-300/25 bg-transparent py-3 text-base tracking-[0.3em] text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none"
                    />
                  </div>

                  <div className="mt-5">
                    <label
                      htmlFor="admin-reset-new-password"
                      className="block text-xs font-medium tracking-[0.14em] text-slate-300 uppercase"
                    >
                      New Password
                    </label>
                    <input
                      id="admin-reset-new-password"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="mt-2 w-full border-b border-slate-300/25 bg-transparent py-3 text-base text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none"
                    />
                  </div>

                  <div className="mt-5">
                    <label
                      htmlFor="admin-reset-confirm-password"
                      className="block text-xs font-medium tracking-[0.14em] text-slate-300 uppercase"
                    >
                      Confirm New Password
                    </label>
                    <input
                      id="admin-reset-confirm-password"
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="mt-2 w-full border-b border-slate-300/25 bg-transparent py-3 text-base text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none"
                    />
                  </div>

                  {authError && (
                    <p role="alert" className="mt-4 text-sm text-rose-300">
                      {authError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center bg-blue-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
                  >
                    {authBusy ? 'Updating...' : 'Reset Password & Sign In'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <p className="text-xs text-slate-400">
                JPG, PNG, WEBP photos or MP4 video (max 30 MB). Every upload saves online and shows immediately on the main website across all phones and computers.
              </p>

              {/* Status & Error feedback */}
              {statusMessage && (
                <div className="flex items-center gap-2.5 border border-blue-400/35 bg-blue-500/10 px-4 py-3 text-sm text-blue-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="border border-rose-400/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
                >
                  {errorMessage}
                </div>
              )}

              {/* Preview Before Saving card */}
              {pending && (
                <div className="border border-blue-400/45 bg-[#081326] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold text-white">
                      Preview before saving — {pending.slotLabel}
                    </h3>
                    <button
                      type="button"
                      onClick={handleCancelPending}
                      disabled={busyAction !== null}
                      aria-label="Cancel preview"
                      className="text-xs text-slate-300 hover:text-white disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12">
                    <div className="sm:col-span-6 aspect-[16/10] overflow-hidden border border-slate-300/15 bg-[#04070D]">
                      {pending.isVideo ? (
                        <video
                          src={pending.previewUrl}
                          autoPlay
                          muted
                          loop
                          playsInline
                          controls
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <img
                          src={pending.previewUrl}
                          alt={pending.slotLabel}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>

                    <div className="sm:col-span-6 flex flex-col justify-between gap-4">
                      <div>
                        <p className="text-xs text-slate-300 truncate">
                          {pending.file.name}
                        </p>
                        <p className="mt-1 text-xs tabular-nums text-slate-400">
                          {pending.isVideo ? 'MP4 Video' : 'Photo'} ·{' '}
                          {formatBytes(pending.file.size)}
                        </p>

                        <label
                          htmlFor="pending-caption"
                          className="mt-4 block text-xs font-medium tracking-[0.12em] text-slate-300 uppercase"
                        >
                          Optional Caption (leave empty if none)
                        </label>
                        <input
                          id="pending-caption"
                          type="text"
                          maxLength={120}
                          value={pending.caption}
                          disabled={busyAction !== null}
                          onChange={(e) =>
                            setPending((prev) =>
                              prev ? { ...prev, caption: e.target.value } : null
                            )
                          }
                          placeholder=""
                          className="mt-2 w-full border-b border-slate-300/25 bg-transparent py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none"
                        />

                        {pending.slot === 'gallery' && (
                          <div className="mt-4">
                            <label
                              htmlFor="pending-room-category"
                              className="block text-xs font-medium tracking-[0.12em] text-slate-300 uppercase"
                            >
                              Optional Room Filter Tag
                            </label>
                            <select
                              id="pending-room-category"
                              value={pending.roomCategory}
                              disabled={busyAction !== null}
                              onChange={(e) =>
                                setPending((prev) =>
                                  prev ? { ...prev, roomCategory: e.target.value } : null
                                )
                              }
                              className="mt-2 w-full border-b border-slate-300/25 bg-[#081326] py-2 text-sm text-white focus:border-blue-400 focus:outline-none"
                            >
                              <option value="">None (All only)</option>
                              <option value="gate">Gate</option>
                              <option value="reception">Reception</option>
                              <option value="emergency">Emergency</option>
                              <option value="pharmacy">Pharmacy</option>
                              <option value="lab">Lab</option>
                              <option value="operation">Operation Room</option>
                              <option value="icu">ICU</option>
                              <option value="doctors">Doctors</option>
                            </select>
                          </div>
                        )}
                      </div>

                      {uploadProgress !== null && (
                        <div>
                          <div className="flex items-center justify-between text-xs text-blue-200">
                            <span>Uploading...</span>
                            <span className="tabular-nums">{uploadProgress}%</span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden bg-slate-800">
                            <div
                              className="h-full bg-blue-500 transition-all duration-150"
                              style={{ width: `${uploadProgress}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={handleConfirmUpload}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center bg-blue-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
                        >
                          {busyAction !== null ? 'Saving...' : 'Save & Publish'}
                        </button>
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={handleCancelPending}
                          className="inline-flex min-h-[44px] items-center justify-center border border-slate-300/20 px-4 text-xs font-medium text-slate-200 transition-colors hover:border-slate-300/45 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Exact Floor & Room Groups List */}
              {ADMIN_SLOT_GROUPS.map((group) => (
                <div key={group.groupTitle} className="space-y-3">
                  <h3 className="border-b border-slate-300/12 pb-2 text-xs font-semibold tracking-[0.2em] text-blue-300 uppercase">
                    {group.groupTitle}
                  </h3>

                  <div className="space-y-3">
                    {group.items.map((item) => {
                      if (!item.isMulti) {
                        return renderSingleRoomRow(
                          item.number,
                          item.slot as SingleMediaSlot,
                          item.label,
                          item.imageOnly
                        );
                      }

                      // 12. Gallery (many photos/videos)
                      return (
                        <div
                          key={item.slot}
                          className="border border-slate-300/12 bg-[#071020] p-4"
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <p className="text-sm font-medium text-white">
                                <span className="tabular-nums text-blue-300 mr-2">
                                  {item.number}.
                                </span>
                                {item.label}
                              </p>
                              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                                {manifest.gallery.length} item
                                {manifest.gallery.length === 1 ? '' : 's'}
                              </p>
                            </div>

                            <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap bg-blue-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-blue-500">
                              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Add Photo / Video</span>
                              <input
                                type="file"
                                accept={ALLOWED_ACCEPT_ATTR}
                                disabled={Boolean(pending) || busyAction !== null}
                                className="sr-only"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  handlePickFile('gallery', 'Gallery', file);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>

                          {manifest.gallery.length > 0 && (
                            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                              {manifest.gallery.map((gItem) => (
                                <div
                                  key={gItem.id}
                                  className="overflow-hidden border border-slate-300/10 bg-[#04070D]"
                                >
                                  <div className="aspect-[16/10] w-full">
                                    <MediaFrame
                                      asset={gItem}
                                      alt={gItem.label || 'Gallery'}
                                    />
                                  </div>
                                  <div className="flex items-center justify-between gap-2 p-2.5">
                                    <div className="min-w-0">
                                      <p className="truncate text-[11px] text-slate-200">
                                        {gItem.label ||
                                          (gItem.type === 'video' ? 'Video' : 'Photo')}
                                      </p>
                                      {gItem.fileSize && (
                                        <p className="text-[10px] tabular-nums text-slate-400">
                                          {formatBytes(gItem.fileSize)}
                                        </p>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      disabled={busyAction === gItem.id}
                                      onClick={() => void handleDeleteGalleryItem(gItem.id)}
                                      aria-label="Delete gallery item"
                                      className="flex h-9 w-9 shrink-0 items-center justify-center border border-slate-300/20 text-slate-300 transition-colors hover:border-rose-400 hover:text-rose-300 disabled:opacity-50"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
