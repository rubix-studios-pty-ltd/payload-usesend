import { type SendEmailOptions } from 'payload'

import { type useSendEmailOptions } from '../types.js'
import { UseSendError } from './error.js'

export function mapAttachments(
  attachments: SendEmailOptions['attachments'],
  maxAttachmentBytes?: number
): useSendEmailOptions['attachments'] {
  if (!attachments) {
    return []
  }

  if (attachments.length > 10) {
    throw new UseSendError('Maximum of 10 attachments allowed', 400)
  }

  let totalBytes = 0

  return attachments.map((attachment) => {
    if (
      typeof attachment.filename !== 'string' ||
      !attachment.filename.trim() ||
      /\p{Cc}/u.test(attachment.filename) ||
      attachment.content == null
    ) {
      throw new UseSendError('Attachment is missing a valid filename or content', 400)
    }

    let content: Buffer

    if (typeof attachment.content === 'string') {
      const encoding = attachment.encoding ?? 'utf8'

      if (!Buffer.isEncoding(encoding)) {
        throw new UseSendError('Unsupported attachment encoding', 400)
      }

      content = Buffer.from(attachment.content, encoding)
    } else if (Buffer.isBuffer(attachment.content)) {
      content = attachment.content
    } else {
      throw new UseSendError('Attachment content must be a string or a buffer', 400)
    }

    totalBytes += content.length

    if (maxAttachmentBytes !== undefined && totalBytes > maxAttachmentBytes) {
      throw new UseSendError('Maximum total attachment size exceeded', 400)
    }

    return {
      content: content.toString('base64'),
      filename: attachment.filename,
    }
  })
}
