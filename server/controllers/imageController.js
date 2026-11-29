import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Approved image file extensions
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.svg']);

/**
 * Controller to rename gallery images on disk and sync src/data/siteData.js
 * Strictly locked down to prevent Path Traversal and unauthorized file operations.
 */
export const renameImage = (req, res) => {
  // 1. Authorization & Environment Check
  // In production, this endpoint is blocked unless an explicit admin key is configured and provided.
  const isProduction = process.env.NODE_ENV === 'production';
  const adminApiKey = process.env.ADMIN_API_KEY;
  const providedKey = req.headers['x-admin-key'] || req.headers['authorization'];

  if (isProduction) {
    if (!adminApiKey || (providedKey !== `Bearer ${adminApiKey}` && providedKey !== adminApiKey)) {
      return res.status(403).json({ error: 'Access denied: Unauthorized file operation.' });
    }
  }

  const { oldUrl, newName, category } = req.body;

  // 2. Strict Input Validation
  if (
    typeof oldUrl !== 'string' ||
    typeof newName !== 'string' ||
    typeof category !== 'string' ||
    !oldUrl.trim() ||
    !newName.trim() ||
    !category.trim()
  ) {
    return res.status(400).json({ error: 'Missing or invalid required fields (oldUrl, newName, category).' });
  }

  // Reject path traversal tokens, null bytes, and path separators in category
  if (
    oldUrl.includes('..') ||
    category.includes('..') ||
    newName.includes('..') ||
    oldUrl.includes('\0') ||
    category.includes('\0') ||
    newName.includes('\0') ||
    category.includes('/') ||
    category.includes('\\')
  ) {
    return res.status(400).json({ error: 'Invalid file path or parameters.' });
  }

  // Must strictly reside inside the /Website-Gallery/ path
  if (!oldUrl.startsWith('/Website-Gallery/')) {
    return res.status(400).json({ error: 'Only gallery images can be modified.' });
  }

  const ext = path.extname(oldUrl).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return res.status(400).json({ error: 'Invalid file type. Only standard images can be modified.' });
  }

  // Validate category contains only safe alphanumeric/hyphen characters
  const safeCategory = category.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeCategory) {
    return res.status(400).json({ error: 'Invalid category format.' });
  }

  try {
    const publicGalleryBase = path.resolve(__dirname, '../../public/Website-Gallery');

    // Normalize and resolve canonical paths
    const relativeOldPath = oldUrl.replace(/^\/Website-Gallery\/?/, '');
    const oldDiskPath = path.resolve(publicGalleryBase, relativeOldPath);

    // Canonical Path Verification: ensure old path is strictly inside public/Website-Gallery
    if (!oldDiskPath.startsWith(publicGalleryBase)) {
      return res.status(403).json({ error: 'Access denied: Directory traversal detected.' });
    }

    if (!fs.existsSync(oldDiskPath)) {
      return res.status(404).json({ error: 'Image file not found on disk.' });
    }

    const slugName = newName
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-');

    if (!slugName) {
      return res.status(400).json({ error: 'Invalid new name provided.' });
    }

    const newFileName = `${slugName}${ext}`;
    const newUrl = `/Website-Gallery/${safeCategory}/${newFileName}`;
    const newDiskPath = path.resolve(publicGalleryBase, safeCategory, newFileName);

    // Canonical Path Verification: ensure target path is strictly inside public/Website-Gallery
    if (!newDiskPath.startsWith(publicGalleryBase)) {
      return res.status(403).json({ error: 'Access denied: Target path outside gallery boundary.' });
    }

    // Ensure category folder exists
    const categoryFolder = path.resolve(publicGalleryBase, safeCategory);
    if (!fs.existsSync(categoryFolder)) {
      fs.mkdirSync(categoryFolder, { recursive: true });
    }

    fs.renameSync(oldDiskPath, newDiskPath);
    console.log(`Physically renamed file from ${oldDiskPath} to ${newDiskPath}`);

    const siteDataPath = path.join(__dirname, '../../src/data/siteData.js');
    if (fs.existsSync(siteDataPath)) {
      let siteDataContent = fs.readFileSync(siteDataPath, 'utf-8');
      const newTitle = newName.replace(/\b\w/g, (l) => l.toUpperCase());

      const escapedOldUrl = oldUrl.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      siteDataContent = siteDataContent.replace(
        new RegExp(`"url":\\s*"${escapedOldUrl}"`, 'g'),
        `"url": "${newUrl}"`
      );

      const escapedNewUrl = newUrl.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const titleRegex = new RegExp(`("url":\\s*"${escapedNewUrl}",\\s*"title":\\s*")[^"]*(")`, 'g');
      siteDataContent = siteDataContent.replace(titleRegex, `$1${newTitle}$2`);

      fs.writeFileSync(siteDataPath, siteDataContent, 'utf-8');
      console.log(`Updated siteData.js for ${oldUrl} -> ${newUrl} with title "${newTitle}"`);
    } else {
      console.warn(`siteData.js not found at: ${siteDataPath}`);
    }

    return res.status(200).json({ success: true, newUrl, newTitle: newName });
  } catch (err) {
    console.error('Error during image renaming:', err);
    // Return generic error message to prevent system path and stack information disclosure
    return res.status(500).json({ error: 'Failed to rename image. Please try again later.' });
  }
};
