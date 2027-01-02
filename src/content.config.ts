import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import { slug as slugify } from 'github-slugger'

function normalizeSlug(raw: string): string {
  const cleaned = raw.replace(/\.md$/i, '').replace(/\/index$/i, '')
  const segments = cleaned.split('/').map((part) => slugify(part.trim()))
  if (segments.some((part) => !part)) {
    throw new Error(`Invalid slug: ${raw}`)
  }
  return segments.join('/')
}

const dateField = z
  .union([z.string(), z.date()])
  .transform((value, ctx) => {
    const str =
      value instanceof Date
        ? value.toISOString().slice(0, 10)
        : value.trim()
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(str) ||
      !Number.isFinite(Date.parse(str)) ||
      new Date(str).toISOString().slice(0, 10) !== str
    ) {
      ctx.addIssue({
        code: 'custom',
        message: `Invalid date "${String(value)}"; expected YYYY-MM-DD`,
      })
      return z.NEVER
    }
    return str
  })

const posts = defineCollection({
  loader: glob({
    base: './src/content/posts',
    pattern: '**/*.md',
    generateId: ({ entry, data }) => {
      const explicit = typeof data.slug === 'string' && data.slug.trim() ? data.slug.trim() : null
      return normalizeSlug(explicit ?? entry)
    },
  }),
  schema: z
    .object({
      title: z.string().trim().min(1, 'Missing title'),
      published: dateField,
      updated: dateField.optional(),
      description: z.string().optional().default(''),
      image: z.string().optional().default(''),
      category: z.string().optional().default(''),
      tags: z.array(z.string().trim().min(1)).optional().default([]),
      draft: z.boolean().optional().default(false),
      slug: z.string().optional(),
      lang: z.string().optional().default(''),
    })
    .refine((data) => !data.updated || data.updated >= data.published, {
      message: 'updated precedes published',
      path: ['updated'],
    }),
})

const spec = defineCollection({
  loader: glob({
    base: './src/content/spec',
    pattern: '*.md',
    generateId: ({ entry }) => entry.replace(/\.md$/i, ''),
  }),
  schema: z.looseObject({}),
})

export const collections = { posts, spec }
