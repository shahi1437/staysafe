import React from 'react';
import { useTr } from '../../lib/tr';
import { Upload, X, Star, Loader2, Image as ImageIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient, { resolveMediaUrl } from '../../lib/apiClient';

export const MAX_PROPERTY_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB strict SRS cap
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

interface PropertyPhotoUploaderProps {
  images: string[];
  onChange: (nextImages: string[]) => void;
  maxFiles?: number;
}

export const PropertyPhotoUploader: React.FC<PropertyPhotoUploaderProps> = ({
  images,
  onChange,
  maxFiles = 8,
}) => {
  const tr = useTr();
  const [uploading, setUploading] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const remainingSlots = maxFiles - images.length;
    if (remainingSlots <= 0) {
      toast.error(`Maximum ${maxFiles} photos allowed per property.`);
      return;
    }

    const candidates = Array.from(fileList).slice(0, remainingSlots);
    const validFiles: File[] = [];

    for (const file of candidates) {
      const validType = ALLOWED_MIME_TYPES.has(file.type.toLowerCase()) || ALLOWED_EXTENSIONS.test(file.name);
      if (!validType) {
        toast.error(`${file.name}: Only JPG, JPEG, PNG, or WEBP images are allowed.`);
        continue;
      }
      if (file.size === 0 || file.size > MAX_PROPERTY_IMAGE_BYTES) {
        toast.error(`${file.name}: Exceeds maximum 3 MB file size limit.`);
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) return;

    try {
      setUploading(true);
      const uploadedUrls: string[] = [];

      for (const file of validFiles) {
        const formData = new FormData();
        formData.append('file', file);
        const res = await apiClient.post('/client/properties/upload-image', formData);
        const url = res.data?.data?.url ?? res.data?.url;
        if (url) {
          uploadedUrls.push(url);
        }
      }

      if (uploadedUrls.length > 0) {
        onChange([...images, ...uploadedUrls]);
        toast.success(`${uploadedUrls.length} photo${uploadedUrls.length > 1 ? 's' : ''} uploaded successfully.`);
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Image upload failed. Please ensure each file is <= 3 MB.';
      toast.error(msg);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleSetCover = (idx: number) => {
    if (idx === 0) return;
    const next = [...images];
    const [picked] = next.splice(idx, 1);
    onChange([picked, ...next]);
    toast.success(tr("Updated cover image."));
  };

  const handleRemove = (idx: number) => {
    onChange(images.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-slate-700">
          {tr("Property Photos (Max 3 MB per photo, JPG/PNG/WEBP)")}
        </label>
        <span className="text-xs text-slate-400">
          {images.length}/{maxFiles} {' '}{tr("uploaded")}
        </span>
      </div>

      <div
        onClick={() => !uploading && inputRef.current?.click()}
        className="border-2 border-dashed border-slate-200 rounded-2xl p-6 text-center bg-slate-50/60 hover:bg-teal-50/40 hover:border-teal-300 transition-colors cursor-pointer"
      >
        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(e) => handleFilesSelected(e.target.files)}
        />
        {uploading ? (
          <div className="flex flex-col items-center gap-2 py-2">
            <Loader2 className="h-7 w-7 text-teal-600 animate-spin" />
            <p className="text-sm font-semibold text-slate-700">{tr("Uploading property photos...")}</p>
          </div>
        ) : (
          <>
            <Upload className="h-7 w-7 text-teal-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">{tr("Click to select property photos")}</p>
            <p className="text-xs text-slate-400 mt-1">
              {tr("Strictly validated up to 3 MB per file. First photo becomes the listing cover.")}
            </p>
          </>
        )}
      </div>

      {images.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {images.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="group relative aspect-4/3 rounded-xl overflow-hidden border border-slate-200 bg-slate-100"
            >
              <img
                src={resolveMediaUrl(url)}
                alt={`Property upload ${idx + 1}`}
                className="h-full w-full object-cover"
              />
              {idx === 0 && (
                <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                  <Star className="h-2.5 w-2.5" /> {' '}{tr("Cover")}
                </span>
              )}
              <div className="absolute top-2 right-2 flex gap-1 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                {idx !== 0 && (
                  <button
                    type="button"
                    onClick={() => handleSetCover(idx)}
                    title={tr("Set as Cover")}
                    className="rounded-lg bg-slate-900/75 p-1.5 text-white hover:bg-teal-600"
                  >
                    <Star className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  title={tr("Remove Photo")}
                  className="rounded-lg bg-rose-600/90 p-1.5 text-white hover:bg-rose-700"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-500">
          <ImageIcon className="h-4 w-4 text-slate-400 shrink-0" />
          <span>{tr("No photos uploaded yet — if omitted, a default placeholder cover will be used.")}</span>
        </div>
      )}
    </div>
  );
};
