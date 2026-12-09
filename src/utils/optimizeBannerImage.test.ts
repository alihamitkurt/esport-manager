import { describe, expect, it } from 'vitest';
import { optimizeBannerImage } from './optimizeBannerImage';

describe('optimizeBannerImage', () => {
  it('rejects unsupported image formats', async () => {
    const file = new File(['content'], 'banner.gif', { type: 'image/gif' });

    await expect(optimizeBannerImage(file)).rejects.toThrow(
      'JPG, PNG veya WebP formatında bir görsel seçin.'
    );
  });

  it('rejects images larger than the upload limit', async () => {
    const file = new File([new Uint8Array(12 * 1024 * 1024 + 1)], 'banner.png', {
      type: 'image/png',
    });

    await expect(optimizeBannerImage(file)).rejects.toThrow(
      'Görsel dosyası en fazla 12 MB olabilir.'
    );
  });
});
