import { type useSendAdapterArgs } from '../types.js'
import { mailbox } from './addresses.js'
import { UseSendError } from './error.js'

export function validateConfiguration(args: useSendAdapterArgs): void {
  if (typeof args.apiKey !== 'string' || !args.apiKey || /[^!-~]/.test(args.apiKey)) {
    throw new UseSendError('A valid useSend API key is required', 400)
  }

  mailbox(args.defaultFromAddress, 'defaultFromAddress')

  if (typeof args.defaultFromName !== 'string' || /\p{Cc}/u.test(args.defaultFromName)) {
    throw new UseSendError('Invalid default sender name', 400)
  }

  if (args.idempotencyKey !== undefined && typeof args.idempotencyKey !== 'function') {
    validateKey(args.idempotencyKey)
  }

  if (
    args.maxAttachmentBytes !== undefined &&
    (!Number.isSafeInteger(args.maxAttachmentBytes) || args.maxAttachmentBytes < 1)
  ) {
    throw new UseSendError('maxAttachmentBytes must be a positive safe integer', 400)
  }
}

export function validateKey(key: unknown): asserts key is string {
  if (
    typeof key !== 'string' ||
    key.length === 0 ||
    key.length > 256 ||
    key !== key.trim() ||
    /[^ -~]/.test(key)
  ) {
    throw new UseSendError('Invalid useSend idempotency key', 400)
  }
}

export function emailUrl(value: string): string {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value) || /\p{Cc}/u.test(value)) {
    throw new UseSendError('Invalid useSend base URL', 400)
  }

  let url: URL

  try {
    url = new URL(value)
  } catch {
    throw new UseSendError('Invalid useSend base URL', 400)
  }

  if (url.username || url.password || url.search || url.hash) {
    throw new UseSendError('useSend base URL must not contain credentials, query or fragment', 400)
  }

  const pathname = url.pathname
  let end = pathname.length

  while (end > 0 && pathname[end - 1] === '/') {
    end--
  }

  url.pathname = `${pathname.slice(0, end)}/api/v1/emails`
  return url.href
}
