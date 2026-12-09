const MAX_FILE_SIZE = 12 * 1024 * 1024;
const MAX_WIDTH = 1920;
const MAX_HEIGHT = 1350;

export function optimizeBannerImage(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return Promise.reject(new Error('JPG, PNG veya WebP formatında bir görsel seçin.'));
  }
  if (file.size > MAX_FILE_SIZE) {
    return Promise.reject(new Error('Görsel dosyası en fazla 12 MB olabilir.'));
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(
        1,
        MAX_WIDTH / image.naturalWidth,
        MAX_HEIGHT / image.naturalHeight
      );
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) {
        reject(new Error('Görsel optimize edilemedi.'));
        return;
      }

      try {
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const webp = canvas.toDataURL('image/webp', 0.84);
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.86));
      } catch (error) {
        reject(error instanceof Error ? error : new Error('Görsel optimize edilip kaydedilemedi.'));
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Seçilen görsel açılamadı.'));
    };
    image.src = objectUrl;
  });
}
