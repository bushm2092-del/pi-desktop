function encodeImage(canvas: HTMLCanvasElement) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.87));
}

async function fitClipboardImage(file: File, budget: number) {
  const source = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) return file;
    let scale = Math.min(1, 1600 / Math.max(source.width, source.height));
    for (let attempt = 0; attempt < 4; attempt++) {
      canvas.width = Math.max(1, Math.round(source.width * scale));
      canvas.height = Math.max(1, Math.round(source.height * scale));
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      const blob = await encodeImage(canvas);
      if (!blob) break;
      if (blob.size <= budget) return new File([blob], file.name, { type: blob.type });
      scale *= Math.min(0.8, Math.sqrt(budget / blob.size) * 0.9);
    }
    return file;
  } finally {
    source.close();
  }
}

export function fitClipboardImages(files: readonly File[], budget: number) {
  const share = budget / files.length;
  // Fit clipboard screenshots and photos without re-encoding GIF or WebP animations.
  const shouldResize = (file: File) =>
    file.size > share && (file.type === "image/png" || file.type === "image/jpeg");
  const fixed = files.filter((file) => !shouldResize(file));
  const remaining = budget - fixed.reduce((total, file) => total + file.size, 0);
  const resizeCount = files.length - fixed.length;
  if (!resizeCount || remaining < resizeCount) return files;
  const resizedBudget = Math.floor(remaining / resizeCount);
  return Promise.all(
    files.map((file) => (shouldResize(file) ? fitClipboardImage(file, resizedBudget) : file)),
  );
}
