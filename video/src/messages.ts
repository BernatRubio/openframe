// Everything the pipeline tells the Designer about a video's file or its processing. The dataset is public,
// so these are the only texts that reach a video's `error`: never tool output, paths or credentials.

/** How long processing can take before the run is stopped. Twin of the job's timeout-minutes in video.yml. */
export const PROCESSING_LIMIT_MINUTES = 50

export const MESSAGES = {
  emptyFile: 'This file is empty.',
  tooLarge:
    'This video is larger than 5.3 GB, the most that can be uploaded. Export it lighter, e.g. as ProRes 422 LT.',
  notVideo: 'This file isn’t a video. Choose an exported .mov or .mp4.',
  unreadable:
    'This file couldn’t be read as a video. Export it again, e.g. as H.264 or ProRes in a .mov or .mp4, and upload it.',
  masterMissing: 'The upload didn’t finish. Upload the video again.',
  unexpected:
    'Preparing the video for the web failed. Upload it again, and tell the Developer if it keeps failing.',
  stopped:
    'Preparing the video for the web stopped unexpectedly. Upload it again, and tell the Developer if it keeps failing.',
} as const
