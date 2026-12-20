import type { Topic } from '../../lib/topics';

export interface PathNode {
  topic: Topic;
  id: string;
  /** Visible prerequisite ids. */
  prereqs: string[];
  /** Visible topics that list this one as a prerequisite. */
  dependents: string[];
  /** Longest prerequisite chain depth (0 = no prerequisites). */
  layer: number;
}

/**
 * Build the prerequisite DAG from frontmatter. Topics are expected sorted by `order`.
 * Prerequisites pointing at hidden/missing topics are ignored. Throws on cycles.
 */
export function buildLearningPath(topics: Topic[]): PathNode[] {
  const byId = new Map(topics.map((t) => [t.id, t]));
  const prereqsOf = new Map<string, string[]>(
    topics.map((t) => [t.id, t.data.prerequisites.map((p) => p.id).filter((id) => byId.has(id) && id !== t.id)]),
  );
  for (const t of topics) {
    if (t.data.prerequisites.some((p) => p.id === t.id)) {
      throw new Error(`[learning path] Topic "${t.id}" lists itself as a prerequisite.`);
    }
  }

  const layer = new Map<string, number>();
  const visiting: string[] = [];
  function depth(id: string): number {
    const known = layer.get(id);
    if (known !== undefined) return known;
    if (visiting.includes(id)) {
      const cycle = [...visiting.slice(visiting.indexOf(id)), id].join(' → ');
      throw new Error(
        `[learning path] Prerequisite cycle detected: ${cycle}. Fix the "prerequisites" frontmatter of these topics.`,
      );
    }
    visiting.push(id);
    const ps = prereqsOf.get(id) ?? [];
    const d = ps.length ? Math.max(...ps.map(depth)) + 1 : 0;
    visiting.pop();
    layer.set(id, d);
    return d;
  }
  topics.forEach((t) => depth(t.id));

  return topics.map((t) => ({
    topic: t,
    id: t.id,
    prereqs: prereqsOf.get(t.id) ?? [],
    dependents: topics.filter((o) => (prereqsOf.get(o.id) ?? []).includes(t.id)).map((o) => o.id),
    layer: layer.get(t.id) ?? 0,
  }));
}
