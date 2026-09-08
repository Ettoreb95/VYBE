import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import imageCompression from 'browser-image-compression';
import api from '@/api/client';
import { useToast } from '@/components/ToastProvider';

const DEFAULT_IMAGE_MAX_MB = 10;
const DEFAULT_VIDEO_MAX_MB = 100;

function mbToBytes(mb) {
  const n = Number(mb);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.floor(n * 1024 * 1024);
}

export default function MediaUpload({ type = 'image', onUploaded }) {
  const { addToast } = useToast();
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploaded, setUploaded] = useState(null);

  const maxBytes = useMemo(() => {
    const envImage = mbToBytes(import.meta.env.VITE_MAX_IMAGE_SIZE_MB);
    const envVideo = mbToBytes(import.meta.env.VITE_MAX_VIDEO_SIZE_MB);
    if (type === 'video') return envVideo ?? DEFAULT_VIDEO_MAX_MB * 1024 * 1024;
    return envImage ?? DEFAULT_IMAGE_MAX_MB * 1024 * 1024;
  }, [type]);

  const accept = useMemo(() => {
    if (type === 'video') return { 'video/mp4': ['.mp4'], 'video/webm': ['.webm'] };
    return { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'] };
  }, [type]);

  const onDrop = useCallback(
    async (acceptedFiles, rejected) => {
      if (rejected?.length) {
        addToast('File non valido o troppo grande', 'error');
        return;
      }
      const picked = acceptedFiles?.[0];
      if (!picked) return;
      setUploaded(null);
      setProgress(0);

      let finalFile = picked;
      if (type === 'image') {
        try {
          finalFile = await imageCompression(picked, {
            maxSizeMB: Math.max(0.5, (maxBytes / (1024 * 1024)) * 0.9),
            maxWidthOrHeight: 1920,
            useWebWorker: true,
          });
        } catch {
          finalFile = picked;
        }
      }

      setFile(finalFile);
      const url = URL.createObjectURL(finalFile);
      setPreviewUrl(url);
    },
    [addToast, maxBytes, type],
  );

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept,
    maxSize: maxBytes,
    multiple: false,
    noClick: true,
    noKeyboard: true,
  });

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setFile(null);
    setProgress(0);
    setIsUploading(false);
    setUploaded(null);
  };

  const upload = async () => {
    if (!file) {
      addToast('Seleziona un file', 'error');
      return;
    }
    setIsUploading(true);
    setProgress(0);
    try {
      const form = new FormData();
      form.append('file', file);
      const endpoint = type === 'video' ? '/media/upload/video' : '/media/upload/image';
      const res = await api.post(endpoint, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          const total = evt.total || 0;
          if (!total) return;
          setProgress(Math.min(100, Math.round((evt.loaded * 100) / total)));
        },
      });

      const data = res?.data?.data || {};
      const payload =
        type === 'video'
          ? { url: data.url, thumbnail: data.thumbnail, publicId: data.publicId }
          : { url: data.url, publicId: data.publicId, width: data.width, height: data.height };

      setUploaded(payload);
      addToast('Upload completato', 'success');
      if (typeof onUploaded === 'function') onUploaded(payload);
    } catch (e) {
      const message = e?.response?.data?.message || e?.message || 'Upload fallito';
      addToast(message, 'error');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div
        {...getRootProps()}
        className={`border border-dashed rounded-[var(--radius-md)] p-4 bg-[var(--surface-0)] ${
          isDragActive ? 'border-[var(--accent)]' : 'border-[var(--border-subtle)]'
        }`}
      >
        <input {...getInputProps()} />
        <div className="flex items-center justify-between gap-3">
          <div className="text-sm">
            <div className="font-medium">
              {type === 'video' ? 'Carica video' : 'Carica immagine'}
            </div>
            <div className="text-[var(--text-muted)]">
              Trascina qui oppure seleziona un file ({Math.round(maxBytes / (1024 * 1024))}MB max)
            </div>
          </div>
          <button
            type="button"
            onClick={open}
            className="px-3 py-2 rounded-[var(--radius-md)] bg-[var(--surface-1)] border border-[var(--border-subtle)]"
            disabled={isUploading}
          >
            Seleziona
          </button>
        </div>
      </div>

      {previewUrl ? (
        <div className="rounded-[var(--radius-md)] overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface-0)]">
          {type === 'video' ? (
            <video src={previewUrl} controls className="w-full max-h-[280px] object-contain" />
          ) : (
            <img src={previewUrl} alt="Preview" className="w-full max-h-[280px] object-contain" />
          )}
        </div>
      ) : null}

      {file ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 break-all text-sm text-[var(--text-muted)]">
            {file.name} · {Math.round(file.size / 1024)}KB
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={reset}
              className="px-3 py-2 rounded-[var(--radius-md)] bg-[var(--surface-1)] border border-[var(--border-subtle)]"
              disabled={isUploading}
            >
              Rimuovi
            </button>
            <button
              type="button"
              onClick={upload}
              className="px-3 py-2 rounded-[var(--radius-md)] bg-[var(--accent)] text-[var(--text-on-accent)]"
              disabled={isUploading}
            >
              {isUploading ? 'Upload…' : 'Carica'}
            </button>
          </div>
        </div>
      ) : null}

      {isUploading ? (
        <div className="w-full h-2 rounded-full bg-[var(--surface-1)] overflow-hidden">
          <div
            className="h-full bg-[var(--accent)] transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      ) : null}

      {uploaded ? (
        <div className="text-xs text-[var(--text-muted)] break-all">
          <div>URL: {uploaded.url}</div>
          {uploaded.thumbnail ? <div>Thumbnail: {uploaded.thumbnail}</div> : null}
          {uploaded.publicId ? <div>publicId: {uploaded.publicId}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
