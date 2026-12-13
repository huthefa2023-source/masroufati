import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export async function saveAndShareBase64(fileName, base64Data, mimeType) {
  if (Capacitor.isNativePlatform()) {
    const res = await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory: Directory.Cache,
    });
    await Share.share({
      title: fileName,
      url: res.uri,
      dialogTitle: 'حفظ أو مشاركة الملف',
    });
  } else {
    const link = document.createElement('a');
    link.href = `data:${mimeType};base64,${base64Data}`;
    link.download = fileName;
    link.click();
  }
}
