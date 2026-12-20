/// <reference types="astro/client" />

type ReferenceEntry = import('astro/zod').infer<typeof import('./content.config').referenceSchema>;

declare namespace App {
  interface Locals {
    /** Set by the topic page before rendering MDX so <Ref id> can number citations. */
    references?: ReferenceEntry[];
    /** Written by <Ref>: how many times each reference id has been cited on this page. */
    citeCounts?: Record<string, number>;
  }
}
