// Where an Upload's files live in R2. Every key contains the upload ID, so Uploads never overwrite each other
// and each file's content never changes.

export const masterKey = (uploadId: string) => `masters/${uploadId}`
export const renditionKey = (uploadId: string, name: string) => `videos/${uploadId}/${name}.mp4`
export const posterKey = (uploadId: string) => `videos/${uploadId}/poster.jpg`
