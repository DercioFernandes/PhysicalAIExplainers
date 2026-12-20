import { getCollection, type CollectionEntry } from 'astro:content';

export type Topic = CollectionEntry<'topics'>;
export type Status = Topic['data']['status'];
export type Difficulty = Topic['data']['difficulty'];

/** Visible topics (not hidden), sorted by `order`. */
export async function getTopics(): Promise<Topic[]> {
  const all = await getCollection('topics', ({ data }) => !data.hidden);
  return all.sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title));
}

/** Every tag used by visible topics, sorted alphabetically. */
export function allTags(topics: Topic[]): string[] {
  return [...new Set(topics.flatMap((t) => t.data.tags))].sort((a, b) => a.localeCompare(b));
}

export const statusLabel: Record<Status, string> = {
  planned: 'Planned',
  draft: 'Draft',
  published: 'Published',
};

export const difficultyLabel: Record<Difficulty, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

/** 1-3, for difficulty pips. */
export const difficultyLevel: Record<Difficulty, number> = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
};

export function topicHref(id: string): string {
  return url(`/topics/${id}/`);
}

/** Prefix a site-relative path with the configured base (GitHub Pages project sites live under /<repo>/). */
export function url(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  if (/^https?:\/\//.test(path)) return path;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}
