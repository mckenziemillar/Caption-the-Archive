const MAX_EDGE = 1080;
const QUALITY = 0.75;
const TARGET_BYTES = 300 * 1024;

// Shrinks a photo in the browser before it's uploaded.
export async function compressImage(file) {
  const img = await loadImage(file);
  let scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
  let quality = QUALITY;

  for (let attempt = 0; attempt < 8; attempt++) {
    const blob = await draw(img, scale, quality);
    if (blob.size < TARGET_BYTES) return blob;
    // Very detailed photos can still be too big: lower quality, then size.
    if (quality > 0.5) quality -= 0.1;
    else scale *= 0.8;
  }
  throw new Error("That photo won't shrink enough. Try a different one.");
}

async function loadImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode(); // also applies the phone's rotation info
    return img;
  } catch {
    throw new Error("This browser can't open that photo. Try a JPEG or PNG.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function draw(img, scale, quality) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white'; // JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const toBlob = (type) => new Promise((done) => canvas.toBlob(done, type, quality));
  let blob = await toBlob('image/webp');
  // Safari can't write WebP and silently returns a PNG instead.
  if (blob?.type !== 'image/webp') blob = await toBlob('image/jpeg');
  if (!blob) throw new Error("That photo couldn't be processed. Try a different one.");
  return blob;
}
