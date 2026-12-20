import { defineCollection, reference } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

/** One bibliography entry. `<Ref id="..."/>` in MDX points at `id`. */
export const referenceSchema = z.object({
  id: z.string(),
  authors: z.string(),
  title: z.string(),
  venue: z.string().optional(),
  year: z.number().int().optional(),
  url: z.string().url().optional(),
  note: z.string().optional(),
});

const topics = defineCollection({
  // Files starting with "_" are ignored (use them for drafts you don't want built).
  loader: glob({ pattern: ['**/*.{md,mdx}', '!**/_*'], base: './src/content/topics' }),
  schema: z.object({
    title: z.string(),
    /** One-liner shown under the title and on cards. Empty = "subtitle coming soon". */
    subtitle: z.string().default(''),
    status: z.enum(['planned', 'draft', 'published']).default('planned'),
    difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
    /** Estimated reading time in minutes. */
    readingTime: z.number().int().positive().default(10),
    tags: z.array(z.string()).default([]),
    /** Other topics (by file name, without extension) a reader should know first. */
    prerequisites: z.array(reference('topics')).default([]),
    /** Which part of the series: 'math' = Math foundations (read first), 'main' = robotics & robot learning. */
    track: z.enum(['math', 'main']).default('main'),
    /** Position in the suggested learning order (1 = first). */
    order: z.number(),
    references: z.array(referenceSchema).default([]),
    /** Hidden topics are built but left out of cards, the learning path and prev/next. */
    hidden: z.boolean().default(false),
    updated: z.coerce.date().optional(),
  }),
});

export const collections = { topics };
