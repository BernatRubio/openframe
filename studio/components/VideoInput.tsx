import {UploadIcon} from '@sanity/icons/Upload'
import {Badge, Button, Card, Flex, Stack, Text} from '@sanity/ui'
import {useEffect, useRef, useState, useSyncExternalStore} from 'react'
import {set, unset, useClient, type ObjectInputProps} from 'sanity'
import {videoBaseUrl, videoWorkerUrl} from '../env'
import {masterContentType, masterProblem} from '../schemaTypes/rules'
import {
  displayState,
  PIPELINE_RESULT_FIELDS,
  videoUrl,
  type Display,
  type VideoValue,
} from './videoState'
import {getUpload, requestUpload, sendUpload, subscribe, UploadError} from './videoUpload'

const TONES = {
  empty: 'transparent',
  sending: 'primary',
  starting: 'primary',
  processing: 'caution',
  interrupted: 'caution',
  ready: 'positive',
  failed: 'critical',
} as const

const BADGES = {
  empty: undefined,
  sending: {text: 'uploading', tone: 'primary'},
  starting: {text: 'uploading', tone: 'primary'},
  processing: {text: 'processing', tone: 'caution'},
  interrupted: {text: 'uploading', tone: 'caution'},
  ready: {text: 'ready', tone: 'positive'},
  failed: {text: 'failed', tone: 'critical'},
} as const

/**
 * Uploads a video's Master and shows what the video pipeline (ADR-0003) has made of it, then the Designer's
 * own fields. The pipeline's fields are hidden in the schema and shown here instead.
 */
export function VideoInput(props: ObjectInputProps<VideoValue>) {
  const {value, onChange, readOnly} = props
  const client = useClient({apiVersion: '2025-02-19'})
  const local = useSyncExternalStore(subscribe, () => getUpload(value?.uploadId))
  const display = displayState(value, local)
  const [problem, setProblem] = useState<string>()
  const [requesting, setRequesting] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  // An upload from this window failed: record it, so it doesn't look stuck to anyone else.
  useEffect(() => {
    if (local?.phase === 'failed' && value?.status === 'uploading') {
      onChange([set('failed', ['status']), set(local.error, ['error'])])
    }
  }, [local, value?.status, onChange])

  async function upload(file: File) {
    setProblem(undefined)
    const fileProblem = masterProblem(file)
    if (fileProblem) return setProblem(fileProblem)
    // The Worker checks who's asking with the Studio's own session (see auth in sanity.config.ts).
    const token = client.config().token
    if (!token) return setProblem('Log out of the Studio and in again, then upload the video.')

    setRequesting(true)
    try {
      const ticket = await requestUpload(token, file.size, masterContentType(file)!)
      onChange([
        set('uploading', ['status']),
        set(ticket.uploadId, ['uploadId']),
        ...PIPELINE_RESULT_FIELDS.map((field) => unset([field])),
      ])
      void sendUpload(file, ticket, token)
    } catch (error) {
      setProblem(error instanceof UploadError ? error.message : 'Something went wrong. Try again.')
    } finally {
      setRequesting(false)
    }
  }

  const busy = requesting || display.kind === 'sending' || display.kind === 'starting'
  const urls = (value?.sources ?? []).map((s) => videoUrl(videoBaseUrl, s.key)).filter(Boolean)
  const badge = BADGES[display.kind]

  return (
    <Stack gap={4}>
      <Card padding={3} radius={2} tone={TONES[display.kind]} border>
        <Stack gap={3}>
          {badge && (
            <Badge tone={badge.tone} style={{width: 'fit-content'}}>
              {badge.text}
            </Badge>
          )}
          <Status display={display} />
          {display.kind === 'ready' &&
            (urls.length > 0 ? (
              <video
                controls
                preload="metadata"
                poster={videoUrl(videoBaseUrl, value?.posterKey)}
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
                accept="video/*,.mov,.mp4,.m4v,.mkv"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (file) void upload(file)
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
          Preparing the video for the web. This takes a few minutes. If it’s still processing after
          30 minutes, upload it again.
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
