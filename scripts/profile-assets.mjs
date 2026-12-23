import { writeFile, access } from 'node:fs/promises';
import sharp from 'sharp';
import { downloadNamedMedia } from './supabase-public.mjs';

// Publish permanent, crawlable copies; never put an expiring storage URL in SEO tags.
try {
  const { bytes } = await downloadNamedMedia('profile-picture.webp');
  const photo = sharp(bytes).rotate();
  await Promise.all([
    photo.clone().resize(128, 128, { fit: 'cover' }).png({ compressionLevel: 9, palette: true }).toFile('public/profile-icon.png'),
    photo.clone().resize(180, 180, { fit: 'cover' }).png({ compressionLevel: 9 }).toFile('public/apple-touch-icon.png'),
    photo.clone().resize({ width: 1200, withoutEnlargement: true }).jpeg({ quality: 86, mozjpeg: true }).toFile('public/profile-photo.jpg')
  ]);
  const png = await sharp(bytes).rotate().resize(128, 128, { fit: 'cover' }).png({ compressionLevel: 9 }).toBuffer();
  await writeFile('public/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><image width="128" height="128" href="data:image/png;base64,${png.toString('base64')}"/></svg>`);
  console.log('Published current profile photo, search icon and sharing image');
} catch (error) {
  // An outage must not publish a blank icon over a known good photo.
  await Promise.all(['profile-icon.png', 'apple-touch-icon.png', 'profile-photo.jpg'].map(name => access('public/' + name)));
  console.warn('Keeping last published profile images:', error.message);
}
