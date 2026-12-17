import apiClient from './apiClient';

const MAX_SIDE = 1600;

/** Phone photos are several megabytes. A smaller copy is enough to see a scratch and saves mobile data. */
async function shrink(file: File): Promise<Blob> {
  if (file.size < 600_000) return file;
  try {
    const picture = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((done) => canvas.toBlob((blob) => done(blob ?? file), 'image/jpeg', 0.82));
  } catch {
    return file;
  }
}

/** Sends a photo or voice message and returns a link that opens for an hour. */
export async function uploadPrivate(file: File | Blob, name = 'photo.jpg'): Promise<string> {
  const isImage = file.type.startsWith('image/');
  const body = isImage && file instanceof File ? await shrink(file) : file;
  const form = new FormData();
  const fileName = body === file && file instanceof File ? file.name : isImage ? 'photo.jpg' : name;
  form.append('file', body, fileName);
  const res = await apiClient.post('/client/records/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  return res.data.data as string;
}
