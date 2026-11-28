import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator';
import type { ImagePickerAsset } from 'expo-image-picker';

import type { FormDataFile } from '../services/api_service';

interface ImageUploadOptions {
  // The longer side is scaled down to this many pixels.
  maxSide: number;
  // JPEG quality, from 0 to 1.
  quality: number;
}

// Profile photos are shown small, so the longer side is capped well below a
// phone photo's. That also keeps the upload far under the backend's 5 MB limit
// (utils/images.MAX_IMAGE_SIZE), which a full-size photo can exceed.
export const PHOTO_UPLOAD: ImageUploadOptions = { maxSide: 1600, quality: 0.8 };

// Every picked image is re-encoded as a JPEG before it is sent, instead of the
// web form's check of the file's extension and size. The backend takes only
// PNG, JPG and WEBP, and checks that the bytes match the extension, but what
// the picker hands over does not always pass: an iPhone photo is often HEIC,
// and on Android a HEIC photo is copied into a ".jpeg" file unchanged.
export const prepareImageForUpload = async (
  asset: ImagePickerAsset,
  { maxSide, quality }: ImageUploadOptions = PHOTO_UPLOAD
): Promise<FormDataFile> => {
  const context = ImageManipulator.manipulate(asset.uri);
  let image: ImageRef | null = null;
  // The native images are released in `finally`, even when a step fails, as
  // the library's own manipulateAsync does: a decoded phone photo can take up
  // to about 200 MB.
  try {
    // The picker reports 0 when it does not know the size. It is then read
    // off the decoded image.
    let { width, height } = asset;
    if (!width || !height) {
      image = await context.renderAsync();
      ({ width, height } = image);
    }
    if (Math.max(width, height) > maxSide) {
      // Only the longer side is given, so the other keeps the ratio. The
      // context resizes the image it has decoded, so its ref is not needed.
      context.resize(width >= height ? { width: maxSide } : { height: maxSide });
      image?.release();
      image = null;
    }
    image ??= await context.renderAsync();
    const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: quality });
    // The backend keeps only the extension and stores the file under a new name.
    return { uri: result.uri, name: 'image.jpg', type: 'image/jpeg' };
  } finally {
    image?.release();
    context.release();
  }
};
