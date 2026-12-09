// What the Designer reads in the Studio when processing fails. The dataset is public, so these are the only
// texts the Action writes to `error`: never ffmpeg output, paths or anything from a credential.

export const MESSAGES = {
  unreadable:
    'This file couldn’t be read as a video. Export it again, e.g. as H.264 or ProRes in a .mov or .mp4, and upload it.',
  masterMissing: 'The upload didn’t finish. Upload the video again.',
  failed:
    'Preparing the video for the web failed. Upload it again, and tell the Developer if it keeps failing.',
  stopped:
    'Preparing the video for the web stopped unexpectedly. Upload it again, and tell the Developer if it keeps failing.',
} as const
