import { randomUUID } from 'node:crypto'
import { type SendEmailOptions } from 'payload'

import {
  type useSendAdapterArgs,
  type useSendEmailAdapter,
  type useSendEmailOptions,
} from './types.js'
import { mapAddresses, mapFromAddress } from './utils/addresses.js'
import { mapAttachments } from './utils/attachments.js'
import { UseSendError } from './utils/error.js'
import { emailUrl, validateConfiguration, validateKey } from './utils/validation.js'

export type { useSendAdapterArgs } from './types.js'

/**
 * Email adapter for [useSend](https://usesend.com) REST API
 */
export const sendAdapter = (args: useSendAdapterArgs): useSendEmailAdapter => {
  const {
    apiKey,
    defaultFromAddress,
    defaultFromName,
    idempotencyKey,
    maxAttachmentBytes,
    scheduledAt,
    templateId,
    useSendUrl,
    variables,
  } = args

  validateConfiguration(args)

  const url = emailUrl(useSendUrl)

  const adapter: useSendEmailAdapter = () => ({
    name: 'usesend-rest',
    defaultFromName,
    defaultFromAddress,
    sendEmail: async (message) => {
      const sendEmailOptions = mapPayloadToUseSendEmail(
        defaultFromName,
        defaultFromAddress,
        message,
        maxAttachmentBytes
      )

      const payload = {
        ...sendEmailOptions,
        ...(scheduledAt ? { scheduledAt } : {}),
        ...(templateId ? { templateId } : {}),
        ...(variables ? { variables } : {}),
      }

      const key =
        typeof idempotencyKey === 'function'
          ? idempotencyKey(message)
          : (idempotencyKey ?? randomUUID())

      validateKey(key)

      const body = JSON.stringify(payload)
      const res = await retryRequest(() =>
        fetch(url, {
          body,
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': key,
          },
          method: 'POST',
          redirect: 'manual',
          signal: AbortSignal.timeout(30_000),
        })
      )

      const data: unknown = await res.json().catch(() => null)

      if (res.ok) {
        if (isRecord(data) && typeof data.emailId === 'string' && data.emailId.trim()) {
          return { ...data, emailId: data.emailId }
        }

        throw new UseSendError('Invalid useSend success response', 502)
      }

      let formattedError = `Error sending email: ${res.status}`

      if (isRecord(data) && isRecord(data.error)) {
        const { code, message } = data.error

        if (typeof code === 'string' && code) formattedError += ` ${code}`
        if (typeof message === 'string' && message) formattedError += ` - ${message}`
      }

      throw new UseSendError(formattedError, res.status)
    },
  })

  return adapter
}

function mapPayloadToUseSendEmail(
  defaultFromName: string,
  defaultFromAddress: string,
  message: SendEmailOptions,
  maxAttachmentBytes?: number
): useSendEmailOptions {
  const to = mapAddresses(message.to, 'to')

  if (!to) {
    throw new UseSendError('At least one recipient is required in to', 400)
  }

  const emailOptions: useSendEmailOptions = {
    from: mapFromAddress(message.from, defaultFromName, defaultFromAddress),
    subject: message.subject,
    to,
    headers: mapHeaders(message.headers),
  }

  if (message.text?.toString().trim()) {
    emailOptions.text = message.text.toString()
  } else {
    emailOptions.text = 'Please view this email in an HTML-compatible client.'
  }

  if (message.html?.toString().trim()) {
    emailOptions.html = message.html.toString()
  }

  if (message.attachments?.length) {
    emailOptions.attachments = mapAttachments(message.attachments, maxAttachmentBytes)
  }

  if (message.replyTo) {
    emailOptions.replyTo = mapAddresses(message.replyTo, 'replyTo')
  }

  if (message.cc) {
    emailOptions.cc = mapAddresses(message.cc, 'cc')
  }

  if (message.bcc) {
    emailOptions.bcc = mapAddresses(message.bcc, 'bcc')
  }

  return emailOptions
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function mapHeaders(headers: SendEmailOptions['headers']): Record<string, string> | undefined {
  if (!headers) {
    return undefined
  }

  if (Array.isArray(headers)) {
    return headers.reduce<Record<string, string>>((acc, { key, value }) => {
      acc[key] = value
      return acc
    }, {})
  }

  return Object.entries(headers).reduce<Record<string, string>>((acc, [key, value]) => {
    if (typeof value === 'string') {
      acc[key] = value
    } else if (Array.isArray(value)) {
      acc[key] = value.join(', ')
    } else if (value && typeof value === 'object' && 'value' in value) {
      const headerValue = (value as { value?: unknown }).value
      acc[key] = typeof headerValue === 'string' ? headerValue : String(headerValue ?? '')
    }
    return acc
  }, {})
}

async function retryRequest(request: () => Promise<Response>): Promise<Response> {
  for (let attempt = 0; attempt < 3; attempt++) {
    let response: Response

    try {
      response = await request()
    } catch (error) {
      if (attempt === 2) {
        throw error
      }

      await sleep(500 * 2 ** attempt)
      continue
    }

    if (attempt === 2 || ![429, 500, 502, 503, 504].includes(response.status)) {
      return response
    }

    const delay = retryDelay(response.headers.get('retry-after'), attempt)
    await response.body?.cancel().catch(() => undefined)
    await sleep(delay)
  }

  throw new Error('Email retries exhausted')
}

function retryDelay(header: null | string, attempt: number): number {
  if (header) {
    const seconds = Number(header)
    const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - Date.now()

    if (Number.isFinite(delay) && delay >= 0) {
      return Math.min(delay, 30_000)
    }
  }

  return 500 * 2 ** attempt
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
