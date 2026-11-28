import type { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: 'https://growzenai.com/', changeFrequency: 'monthly', priority: 1 },
    { url: 'https://growzenai.com/contact', changeFrequency: 'yearly', priority: 0.8 },
  ]
}
