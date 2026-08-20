import type { ImageMetadata } from 'astro';

// Eager glob maps over the local asset folders, keyed by filename. Content
// entries and data adapters store plain filenames (e.g. "hero__img.png"); these
// maps turn them into build-hashed URLs / ImageMetadata without every component
// needing its own import statement.
//
// NOTE: every file under src/assets/images has an import-safe name (no spaces,
// no %20) — 11 files were renamed during the port specifically so these globs
// work. See docs/ASSETS.md.
const imageModules = import.meta.glob('../assets/images/**/*', {
  eager: true,
  query: '?url',
  import: 'default',
});
const videoModules = import.meta.glob('../assets/videos/**/*', {
  eager: true,
  query: '?url',
  import: 'default',
});

// Raster images as ImageMetadata for the astro:assets <Image> pipeline
// (optimization, responsive srcset, modern formats). Looked up by filename.
const rasterModules = import.meta.glob<ImageMetadata>(
  '../assets/images/**/*.{jpg,jpeg,png,JPG,JPEG,PNG}',
  { eager: true, import: 'default' },
);

export function getImageUrl(filename: string): string {
  return (imageModules[`../assets/images/${filename}`] as string) ?? '';
}

export function getVideoUrl(filename: string): string {
  return (videoModules[`../assets/videos/${filename}`] as string) ?? '';
}

/** Returns the optimizable ImageMetadata for a raster file, or undefined (e.g. SVGs). */
export function getImageAsset(filename: string): ImageMetadata | undefined {
  return rasterModules[`../assets/images/${filename}`];
}
