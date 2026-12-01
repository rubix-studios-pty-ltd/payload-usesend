# PayloadCMS + useSend Email Adapter

useSend is an API-first email delivery platform built for transactional and marketing email workflows. It adopts an architectural model comparable to Resend while remaining fully open source and self-hostable. This combination enables teams to standardise email delivery without surrendering control over infrastructure, deployment topology, or data locality.

The platform exposes a REST-based interface for email delivery and supports provider-native capabilities such as templates, dynamic variables, and scheduled sends. By abstracting the underlying delivery infrastructure, useSend simplifies application integration while allowing organisations to retain operational and regulatory control.

This adapter integrates [PayloadCMS](https://payloadcms.com) with the [useSend](https://usesend.com) REST API for transactional and marketing emails.

[![npm version](https://img.shields.io/npm/v/@rubixstudios/payload-usesend.svg)](https://www.npmjs.com/package/@rubixstudios/payload-usesend)
![Release](https://github.com/rubix-studios-pty-ltd/payload-usesend/actions/workflows/release.yml/badge.svg)

## Documentation

See the [full documentation](https://rubixstudios.com.au/documents/usesend) for comprehensive guides, features, comparisons, and configuration examples.

## Installation

```sh
pnpm add @rubixstudios/payload-usesend
```

## Usage

- Sign up for a [useSend](https://usesend.com) account
- Set up a domain
- Create an API key
- Set API key as USESEND_API_KEY environment variable
- Set your useSend base url as USESEND_URL environment variable
- Configure your Payload config

## Configuration

```ts
// payload.config.js
import { sendAdapter } from '@rubixstudios/payload-usesend'

export default buildConfig({
  email: sendAdapter({
    apiKey: process.env.USESEND_API_KEY!,
    defaultFromAddress: 'example@mail.com',
    defaultFromName: 'Rubix Studios',
    useSendUrl: process.env.USESEND_URL!,

    // Optional
    // idempotencyKey: () => crypto.randomUUID(),
    // maxAttachmentBytes: 10 * 1024 * 1024,
    // scheduledAt: '2025-08-01T10:00:00Z',
    // templateId: 'template-uuid',
    // variables: { firstName: 'Vincent' },
  }),
})
```

Custom email headers are set on the email message itself and are forwarded to useSend as the `headers` object:

```ts
await payload.sendEmail({
  to: 'user@example.com',
  from: 'Rubix Studios <example@mail.com>',
  subject: 'Welcome',
  html: '<p>Hello</p>',
  headers: {
    'List-Unsubscribe': '<https://example.com/unsubscribe>',
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  },
})
```

| Option               | Type                 | Required | Default | Description                         |
| -------------------- | -------------------- | -------- | ------- | ----------------------------------- |
| `apiKey`             | `string`             | Yes      | -       | useSend API key                     |
| `useSendUrl`         | `string`             | Yes      | -       | useSend base URL                    |
| `defaultFromAddress` | `string`             | Yes      | -       | Default sender email                |
| `defaultFromName`    | `string`             | Yes      | -       | Default sender name                 |
| `idempotencyKey`     | `string \| function` | No       | Auto    | Unique key per logical send         |
| `maxAttachmentBytes` | `number`             | No       | -       | Total decoded attachment size limit |
| `scheduledAt`        | `string`             | No       | -       | ISO 8601 scheduled delivery date    |
| `templateId`         | `string`             | No       | -       | Email template ID                   |
| `variables`          | `object`             | No       | -       | Email template variables            |

## Notes

- Idempotency keys default to a new UUID per send and are reused across internal retries. Use a stable callback for application-level retries. A static key is only appropriate for a single logical email; reusing it for different messages causes a conflict.
- Configure the final useSend base URL directly. Redirects are not followed. Use HTTPS for remote deployments; HTTP remains supported for trusted self-hosted networks.
- Attachments accept strings with an optional Node.js encoding or buffers. The optional size limit applies to their combined decoded byte length.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support or inquiries:

- LinkedIn: [rubixvi](https://www.linkedin.com/in/rubixvi/)
- Website: [Rubix Studios](https://rubixstudios.com.au)

## Author

Rubix Studios  
[https://rubixstudios.com.au](https://rubixstudios.com.au)
