// An Upload is named by a random UUID, chosen by the Worker. It reaches the Worker in a URL and the Action in a
// dispatch payload, so both check it before using it in a key.

const UPLOAD_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

export const newUploadId = () => crypto.randomUUID()

export const isUploadId = (value: unknown): value is string =>
  typeof value === 'string' && UPLOAD_ID.test(value)
