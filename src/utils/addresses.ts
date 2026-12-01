import { type SendEmailOptions } from 'payload'

import { type useSendEmailOptions } from '../types.js'
import { UseSendError } from './error.js'

export function mailbox(value: unknown, field: string): string {
  if (
    typeof value !== 'string' ||
    /\p{Cc}/u.test(value) ||
    !/^[^\s@<>(),;]+@[^\s@<>(),;]+$/.test(value.trim())
  ) {
    throw new UseSendError(`Invalid email address in ${field}`, 400)
  }

  return value.trim()
}

function extractMailbox(value: string, field: string): string {
  if (/\p{Cc}/u.test(value)) {
    throw new UseSendError(`Invalid email address in ${field}`, 400)
  }

  const text = value.trim()
  const start = text.lastIndexOf('<')

  if (start !== -1 && text.endsWith('>')) {
    return mailbox(text.slice(start + 1, -1), field)
  }

  return mailbox(text, field)
}

function formatSender(name: string, address: string): string {
  if (typeof name !== 'string' || /\p{Cc}/u.test(name)) {
    throw new UseSendError('Invalid sender name', 400)
  }

  const label = name.trim()
  if (!label) return address

  const formatted = [...label].some((char) => '()<>@,;:".[]\\'.includes(char))
    ? `"${label.replace(/["\\]/g, '\\$&')}"`
    : label

  return `${formatted} <${address}>`
}

export function mapFromAddress(
  address: SendEmailOptions['from'],
  defaultFromName: string,
  defaultFromAddress: string
): useSendEmailOptions['from'] {
  if (!address) {
    return formatSender(defaultFromName, mailbox(defaultFromAddress, 'from'))
  }

  if (typeof address === 'string') {
    if (splitAddresses(address).length !== 1) {
      throw new UseSendError('Only one sender is supported', 400)
    }

    extractMailbox(address, 'from')
    return address.trim()
  }

  return formatSender(address.name ?? '', mailbox(address.address, 'from'))
}

function splitAddresses(value: string): string[] {
  const addresses: string[] = []
  let quoted = false
  let angled = false
  let closed = false
  let start = 0

  for (let index = 0; index < value.length; index++) {
    const char = value[index]

    if (quoted && char === '\\') {
      index++
    } else if (char === '"') {
      quoted = !quoted
    } else if (!quoted) {
      if (char === '<') {
        if (angled || closed) throw new UseSendError('Invalid email address list', 400)
        angled = true
      } else if (char === '>') {
        if (!angled) throw new UseSendError('Invalid email address list', 400)
        angled = false
        closed = true
      } else if (char === ',' && !angled) {
        addresses.push(value.slice(start, index))
        start = index + 1
        closed = false
      }
    }
  }

  if (quoted || angled) {
    throw new UseSendError('Invalid email address list', 400)
  }

  addresses.push(value.slice(start))
  return addresses
}

export function mapAddresses(
  addresses: SendEmailOptions['to'],
  field: string
): string | string[] | undefined {
  if (addresses == null || addresses === '' || (Array.isArray(addresses) && !addresses.length)) {
    return undefined
  }

  const entries = Array.isArray(addresses) ? addresses : [addresses]
  const mapped = entries.flatMap((address) => {
    if (typeof address === 'string') {
      return splitAddresses(address).map((value) => extractMailbox(value, field))
    }

    return [mailbox(address?.address, field)]
  })

  if (field === 'to' && mapped.length > 50) {
    throw new UseSendError('Maximum of 50 recipients allowed in to', 400)
  }

  return typeof addresses === 'string' && mapped.length === 1 ? mapped[0] : mapped
}
