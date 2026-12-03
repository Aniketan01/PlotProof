import { Jimp } from 'jimp';

/**
 * Checks image resolution, brightness, and sharpness (Laplacian variance)
 * before OCR runs so users get early quality warnings.
 */
export async function checkImageQuality(filePathOrBuffer, options = {}) {
  const minWidth = options.minWidth ?? Number(process.env.IMAGE_MIN_WIDTH || 400);
  const minHeight = options.minHeight ?? Number(process.env.IMAGE_MIN_HEIGHT || 300);
  const minBrightness = options.minBrightness ?? Number(process.env.IMAGE_MIN_BRIGHTNESS || 45);
  const minSharpness = options.minSharpness ?? Number(process.env.IMAGE_MIN_SHARPNESS || 15);

  const image = await Jimp.read(filePathOrBuffer);
  const { width, height, data } = image.bitmap;

  const warnings = [];
  if (width < minWidth || height < minHeight) {
    warnings.push(`Low resolution (${width}x${height}px). Recommended minimum is ${minWidth}x${minHeight}px.`);
  }

  // Sample pixels for speed on large images
  const stepX = Math.max(1, Math.floor(width / 200));
  const stepY = Math.max(1, Math.floor(height / 200));

  let brightnessSum = 0;
  let sampleCount = 0;

  const getLuma = (x, y) => {
    const idx = (y * width + x) * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    return 0.299 * r + 0.587 * g + 0.114 * b;
  };

  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;

  for (let y = 1; y < height - 1; y += stepY) {
    for (let x = 1; x < width - 1; x += stepX) {
      const center = getLuma(x, y);
      brightnessSum += center;
      sampleCount++;

      // Discrete Laplacian: 4*center - top - bottom - left - right
      const lap = 4 * center - getLuma(x, y - 1) - getLuma(x, y + 1) - getLuma(x - 1, y) - getLuma(x + 1, y);
      lapSum += lap;
      lapSqSum += lap * lap;
      lapCount++;
    }
  }

  const brightness = sampleCount ? Math.round(brightnessSum / sampleCount) : 0;
  const lapMean = lapCount ? lapSum / lapCount : 0;
  const sharpness = lapCount ? Math.round(lapSqSum / lapCount - lapMean * lapMean) : 0;

  if (brightness < minBrightness) {
    warnings.push(`Image is too dark (brightness ${brightness}/255). Please upload a clearer, well-lit photo.`);
  } else if (brightness > 245) {
    warnings.push(`Image is overexposed/washed out (brightness ${brightness}/255).`);
  }

  if (sharpness < minSharpness) {
    warnings.push(`Image appears blurry (sharpness score ${sharpness}). Text may not extract accurately.`);
  }

  return {
    ok: warnings.length === 0,
    warnings,
    metrics: { width, height, brightness, sharpness }
  };
}
