import { defineCollection, z } from "astro:content";

import { glob, file } from "astro/loaders";

const bookshelf = defineCollection({
  loader: glob({
    pattern: "**/*.md",
    base: "src/content/bookshelf",
  }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
  }),
});

const links = defineCollection({
  loader: file("src/data/links.json"),
  schema: z.object({
    url: z.string(),
    title: z.string(),
    note: z.string().optional(),
  }),
});

export const collections = { bookshelf, links };
