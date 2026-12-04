import { defineCollection, type SchemaContext } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const seo = ({ image }: SchemaContext) =>
  z.object({
    title: z
      .string()
      .min(30, 'SEO title should be at least 30 characters')
      .max(60, 'SEO title should be at most 60 characters'),
    description: z
      .string()
      .min(120, 'SEO description should be at least 120 characters')
      .max(160, 'SEO description should be at most 160 characters'),
    canonical: z.string().optional(),
    image: z
      .object({
        src: image(),
        alt: z.string()
      })
      .optional(),
    noindex: z.boolean(),
    nofollow: z.boolean()
  })

const people = defineCollection({
  loader: glob({
    pattern: ['*/index.md', '!_base/**'],
    base: './src/content/people'
  }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      credentials: z.string(),
      role: z.string(),
      portrait: image(),
      photo: image(),
      website: z.url().or(z.literal(''))
    })
})

const work = defineCollection({
  loader: glob({
    pattern: ['*/index.md', '!_base/**'],
    base: './src/content/work'
  }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      image: z.object({
        src: image(),
        alt: z.string()
      }),
      label: z.string(),
      url: z.url()
    })
})

const questions = defineCollection({
  loader: glob({
    pattern: ['*/index.md', '!_base/**'],
    base: './src/content/questions'
  }),
  schema: z.object({
    text: z.string()
  })
})

const pages = defineCollection({
  loader: glob({
    pattern: ['*/index.mdx', '!_base/**'],
    base: './src/content/pages'
  }),
  schema: (context) =>
    z.object({
      title: z.string(),
      date: z.object({
        updated: z.date()
      }),
      seo: seo(context)
    })
})

export const collections = {
  pages,
  people,
  work,
  questions
}
