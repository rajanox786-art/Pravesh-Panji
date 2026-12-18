export interface PreparedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
  width: number;
  height: number;
}

const MAX_DIMENSION = 2048;

export async function prepareRegisterImage(file: File, rotationDeg = 0): Promise<PreparedImage> {
  const dataUrl = await readFileAsDataUrl(file);
  return transformImageDataUrl(dataUrl, rotationDeg);
}

export async function rotateImageDataUrl(dataUrl: string, rotationDeg = 90): Promise<PreparedImage> {
  return transformImageDataUrl(dataUrl, rotationDeg);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read selected image file."));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read selected image file."));
    reader.readAsDataURL(file);
  });
}

function transformImageDataUrl(dataUrl: string, rotationDeg = 0): Promise<PreparedImage> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const normalizedRot = ((rotationDeg % 360) + 360) % 360;
      const swapDims = normalizedRot === 90 || normalizedRot === 270;

      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;

      const scale = Math.min(1, MAX_DIMENSION / Math.max(srcW, srcH));
      const drawW = Math.round(srcW * scale);
      const drawH = Math.round(srcH * scale);

      const canvas = document.createElement("canvas");
      canvas.width = swapDims ? drawH : drawW;
      canvas.height = swapDims ? drawW : drawH;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas image processor is unavailable."));
        return;
      }

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((normalizedRot * Math.PI) / 180);
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      const outMime = "image/jpeg";
      const outDataUrl = canvas.toDataURL(outMime, 0.88);
      const base64 = outDataUrl.split(",")[1] ?? "";

      resolve({
        dataUrl: outDataUrl,
        base64,
        mimeType: outMime,
        width: canvas.width,
        height: canvas.height,
      });
    };
    img.onerror = () => reject(new Error("Invalid or unsupported image file."));
    img.src = dataUrl;
  });
}
