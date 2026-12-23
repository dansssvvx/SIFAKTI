import multer from 'multer';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 3,
    fields: 20,
    fieldSize: 1024 * 1024,
  },
});

const uploadArray = upload.array('photos', 3);

export function uploadPhotos(req, res, next) {
  uploadArray(req, res, (error) => {
    if (error) return next(error);
    return next();
  });
}
