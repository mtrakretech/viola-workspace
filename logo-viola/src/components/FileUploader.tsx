/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { Upload, X, Image as ImageIcon } from 'lucide-react';
import { UploadedFile } from '../types';

interface FileUploaderProps {
  files: UploadedFile[];
  onChange: (files: UploadedFile[]) => void;
  maxFiles?: number;
}

export const FileUploader: React.FC<FileUploaderProps> = ({
  files,
  onChange,
  maxFiles = 10,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const processFiles = async (selected: File[]) => {
    setError('');
    if (files.length + selected.length > maxFiles) return setError(`Maximum ${maxFiles} files allowed.`);
    if (selected.some((file) => !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)) return setError('Choose PNG, JPG or WEBP images, maximum 10MB each.');
    if (files.reduce((sum, file) => sum + file.size, 0) + selected.reduce((sum, file) => sum + file.size, 0) > 18 * 1024 * 1024) return setError('Combined images must be 18MB or less so your draft can save.');
    try {
      const added = await Promise.all(selected.map((file) => new Promise<UploadedFile>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read an image.'));
        reader.onload = () => resolve({ id: crypto.randomUUID(), name: file.name, dataUrl: String(reader.result), size: file.size });
        reader.readAsDataURL(file);
      })));
      onChange([...files, ...added]);
    } catch { setError('Could not read an image. Please try again.'); }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void processFiles(Array.from(e.target.files));
      e.target.value = '';
    }
  };

  const removeFile = (id: string) => {
    onChange(files.filter((f) => f.id !== id));
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    return `${(kb / 1024).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-[32px] p-8 text-center cursor-pointer transition-all duration-300 ${
          isDragging
            ? 'border-slate-900/40 bg-white/30 scale-[0.99] shadow-inner'
            : 'border-slate-900/20 bg-white/20 hover:bg-white/30 hover:border-slate-900/40'
        }`}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileInputChange}
          accept="image/*"
          multiple
          className="hidden"
        />

        <div className="flex flex-col items-center justify-center">
          <div className="w-16 h-16 bg-slate-900/5 rounded-full flex items-center justify-center mb-4 transition-transform group-hover:scale-110">
            <Upload className="w-6 h-6 text-slate-800" />
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider mb-1 block text-slate-800" data-ui-copy="copy-88dec04295d6">
              Upload Reference Files
            </span>
            <p className="text-xs text-slate-500 text-center px-8 leading-relaxed"><span data-ui-copy="copy-c044821e3980">Drag & Drop files here, or</span>{' '}
              <span className="text-slate-900 font-semibold underline decoration-slate-900/20" data-ui-copy="copy-142bc099784c">
                browse files
              </span>
            </p>
            <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-wider"><span data-ui-copy="copy-cfcdec139159">PNG, JPG, or WEBP up to 10MB each / 18MB total (max </span>{maxFiles}<span data-ui-copy="copy-0a664e9bf0c5">files)
            </span></p>
          </div>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      {files.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 pt-2">
          {files.map((file) => (
            <div
              key={file.id}
              className="group relative bg-white/50 border border-slate-900/10 rounded-2xl p-2 transition-all hover:shadow-md hover:border-slate-900/30"
            >
              <div className="aspect-square w-full rounded-lg bg-stone-50 overflow-hidden flex items-center justify-center relative">
                <img
                  src={file.dataUrl}
                  alt={file.name}
                  className="object-contain w-full h-full p-1"
                  referrerPolicy="no-referrer"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFile(file.id);
                  }}
                  className="absolute top-1 right-1 p-1.5 bg-red-500/85 hover:bg-red-600 text-white rounded-full transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100 shadow-md"
                  title="Remove image" data-ui-title="copy-89c3144d2f89"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="mt-2 px-1 text-left">
                <p className="text-[11px] font-medium text-viola-charcoal truncate" title={file.name}>
                  {file.name}
                </p>
                <p className="text-[10px] text-viola-charcoal/50">{formatSize(file.size)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
