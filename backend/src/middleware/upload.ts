import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Ensure uploads directories exist
const uploadDir = 'uploads/dishes';
const categoryUploadDir = 'uploads/categories';
const offerUploadDir = 'uploads/offers';
const customerUploadDir = 'uploads/customers';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
if (!fs.existsSync(categoryUploadDir)) {
  fs.mkdirSync(categoryUploadDir, { recursive: true });
}
if (!fs.existsSync(offerUploadDir)) {
  fs.mkdirSync(offerUploadDir, { recursive: true });
}
if (!fs.existsSync(customerUploadDir)) {
  fs.mkdirSync(customerUploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req: any, file: any, cb: any) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed!'), false);
  }
};

export const uploadDishImage = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB
});

const categoryStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, categoryUploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'cat-' + uniqueSuffix + path.extname(file.originalname));
  },
});

export const uploadCategoryImage = multer({
  storage: categoryStorage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

const offerStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, offerUploadDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'offer-' + uniqueSuffix + path.extname(file.originalname));
  },
});

export const uploadOfferImage = multer({
  storage: offerStorage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

const customerStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, customerUploadDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'cust-' + uniqueSuffix + path.extname(file.originalname));
  },
});

export const uploadCustomerAvatar = multer({
  storage: customerStorage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});
