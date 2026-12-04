import type { APIRoute } from 'astro'
import { CONTACT_FROM, CONTACT_TO, RESEND_API_KEY } from 'astro:env/server'
import { Resend } from 'resend'
import { z } from 'zod'

export const prerender = false

export const POST: APIRoute = async ({ request }) => {
  const data = await request.formData().catch(() => null)

  if (!RESEND_API_KEY || !CONTACT_TO || !CONTACT_FROM) {
    return Response.json(
      {
        status: 'error'
      },
      {
        status: 500
      }
    )
  }

  if (!data) {
    return Response.json(
      {
        status: 'invalid'
      },
      {
        status: 400
      }
    )
  }

  const { data: payload, success } = z
    .object({
      firstName: z.string().trim().min(1).max(100),
      lastName: z.string().trim().max(100).default(''),
      email: z.string().trim().max(254).pipe(z.email()),
      message: z.string().trim().min(1).max(5000)
    })
    .safeParse(Object.fromEntries(data))

  if (!success) {
    return Response.json(
      {
        status: 'invalid'
      },
      {
        status: 400
      }
    )
  }

  const resend = new Resend(RESEND_API_KEY)

  const { error } = await resend.emails.send({
    from: CONTACT_FROM,
    to: CONTACT_TO.split(',').map((address) => address.trim()),
    replyTo: payload.email,
    subject: `New Contact Message`,
    text: [
      'Name:' + `${payload.firstName} ${payload.lastName}`.trim().replace(/\s+/g, ' '),
      `Email: ${payload.email}`,
      `Message: ${payload.message}`
    ].join('\n')
  })

  if (error) {
    console.error('Resend failed to send the contact message', error)

    return Response.json(
      {
        status: 'error'
      },
      {
        status: 500
      }
    )
  }

  return Response.json(
    {
      status: 'sent'
    },
    {
      status: 200
    }
  )
}
