export class UseSendError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'UseSendError'
    this.status = status
  }
}
