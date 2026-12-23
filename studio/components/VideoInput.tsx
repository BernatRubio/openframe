import {UploadIcon} from '@sanity/icons/Upload'
import {createImageUrlBuilder} from '@sanity/image-url'
import {Badge, Button, Card, Flex, Stack, Text} from '@sanity/ui'
import {useMemo, useRef, useState, useSyncExternalStore} from 'react'
import {set, unset, useClient, type ObjectInputProps} from 'sanity'
import {
  MASTER_EXTENSIONS,
  PROCESSING_LIMIT_MINUTES,
  sanityStore,
  videoDocuments,
  type Change,
  type Video,
} from 'video'
import {videoBaseUrl, videoWorkerUrl} from '../env'
import type {Video as StoredVideo} from '../sanity.types'
import {displayState, videoUrl, type Display} from './videoState'
import {getUpload, subscribe, upload} from './videoUpload'
import {workerTransport} from './workerTransport'

const transport = workerTransport(videoWorkerUrl)

// One tone per display state; the badge names the stored status in the Designer's words.
const LOOK = {
  empty: {tone: 'default', badge: undefined},
  sending: {tone: 'primary', badge: 'uploading'},
  starting: {tone: 'primary', badge: 'uploading'},
  processing: {tone: 'caution', badge: 'processing'},
  interrupted: {tone: 'caution', badge: 'uploading'},
  ready: {tone: 'positive', badge: 'ready'},
  failed: {tone: 'critical', badge: 'failed'},
} as const

/**
 * Uploads a video's Master and shows what the video pipeline (ADR-0003) has made of it, then the Designer's
 * own fields. The pipeline's fields are hidden in the schema and shown here instead.
 */
export function VideoInput(props: ObjectInputProps<Video & Pick<StoredVideo, 'poster'>>) {
  const {value, onChange, readOnly} = props
  const client = useClient({apiVersion: '2025-02-19'})
  const documents = useMemo(() => videoDocuments(sanityStore(client)), [client])
  const local = useSyncExternalStore(subscribe, () => getUpload(value?.uploadId))
  const display = displayState(value, local)
  const [problem, setProblem] = useState<string>()
  const [requesting, setRequesting] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  async function choose(file: File) {
    setProblem(undefined)
    setRequesting(true)
    const started = await upload(file, {
      // The Worker checks who's asking with the Studio's own session (see auth in sanity.config.ts).
      token: client.config().token,
      record: (change: Change) =>
        onChange([
          ...Object.entries(change.set).map(([field, v]) => set(v, [field])),
          ...change.unset.map((field) => unset([field])),
        ]),
      documents,
      transport,
    })
    setRequesting(false)
    if ('problem' in started) setProblem(started.problem)
  }

  const busy = requesting || display.kind === 'sending' || display.kind === 'starting'
  const urls = (value?.sources ?? []).map((s) => videoUrl(videoBaseUrl, s.key)).filter(Boolean)
  // The Designer's own Poster replaces the automatic one, as it will on the site (ADR-0003).
  const poster = value?.poster?.asset
    ? createImageUrlBuilder(client).image(value.poster).width(1280).fit('max').url()
    : videoUrl(videoBaseUrl, value?.posterKey)
  const {tone, badge} = LOOK[display.kind]

  return (
    <Stack gap={4}>
      <Card padding={3} radius={2} tone={tone} border>
        <Stack gap={3}>
          {badge && (
            <Badge tone={tone} style={{width: 'fit-content'}}>
              {badge}
            </Badge>
          )}
          <Status display={display} />
          {display.kind === 'ready' &&
            (urls.length > 0 ? (
              <video
                controls
                preload="metadata"
                poster={poster}
                style={{width: '100%', maxHeight: 360, background: 'black'}}
              >
                {urls.map((url) => (
                  <source key={url} src={url} type="video/mp4" />
                ))}
              </video>
            ) : (
              <Text size={1} muted>
                The preview needs the Developer to set the bucket’s address.
              </Text>
            ))}
          {videoWorkerUrl ? (
            <Flex gap={3} align="center" wrap="wrap">
              <Button
                icon={UploadIcon}
                mode="ghost"
                text={value?.status ? 'Replace video' : 'Upload video'}
                disabled={readOnly || busy}
                loading={requesting}
                onClick={() => fileInput.current?.click()}
              />
              <input
                ref={fileInput}
                type="file"
                accept={['video/*', ...MASTER_EXTENSIONS].join(',')}
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (file) void choose(file)
                }}
              />
              {problem && (
                <Text size={1} weight="medium">
                  {problem}
                </Text>
              )}
            </Flex>
          ) : (
            <Text size={1} muted>
              Video upload isn’t set up yet. You can add this video’s caption now and upload the
              file once it is.
            </Text>
          )}
        </Stack>
      </Card>
      {props.renderDefault(props)}
    </Stack>
  )
}

function Status({display}: {display: Display}) {
  switch (display.kind) {
    case 'empty':
      return (
        <Text size={1}>
          Upload the exported video, up to 5.3 GB. It’s prepared for the web automatically.
        </Text>
      )
    case 'sending':
      return (
        <Stack gap={2}>
          <progress value={display.progress} style={{width: '100%'}} />
          <Text size={1}>
            Uploading… {Math.floor(display.progress * 100)}%. Keep this tab open until it finishes;
            you can go on editing.
          </Text>
        </Stack>
      )
    case 'starting':
      return <Text size={1}>Uploaded. Starting to prepare the video…</Text>
    case 'processing':
      return (
        <Text size={1}>
          Preparing the video for the web. This takes a few minutes. If it’s still processing after{' '}
          {PROCESSING_LIMIT_MINUTES} minutes, upload it again.
        </Text>
      )
    case 'interrupted':
      return (
        <Text size={1}>
          This upload didn’t finish in this window. Unless it’s still running in another tab, choose
          the file again.
        </Text>
      )
    case 'ready':
      return null
    case 'failed':
      return (
        <Text size={1}>{display.error ?? 'Something went wrong. Upload the video again.'}</Text>
      )
  }
}
