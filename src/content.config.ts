import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// Every project is a "game" in your library.
// Add a new one by dropping a .md file into src/content/projects/
// and its screenshots into public/shots/.
const projects = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/projects" }),
  schema: z.object({
    title: z.string(),
    version: z.string().default("v1.0"),
    summary: z.string(),            // one or two sentences, shown in the library
    cover: z.string(),              // main screenshot, in /public/shots
    gallery: z
      .array(z.object({ src: z.string(), caption: z.string() }))
      .default([]),                 // extra screenshots on the project page
    stack: z.array(z.string()).default([]),
    role: z.string().optional(),
    order: z.number().default(99),  // lower = earlier in the library row
    links: z
      .object({ live: z.string().optional(), repo: z.string().optional() })
      .default({}),
  }),
});

export const collections = { projects };
