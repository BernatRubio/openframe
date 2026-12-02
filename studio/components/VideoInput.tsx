import {Badge, Card, Stack, Text} from '@sanity/ui'
import type {ObjectInputProps} from 'sanity'
import type {VideoStatus} from '../schemaTypes/rules'

type VideoValue = {
  status?: VideoStatus
  sources?: {url?: string; width?: number; height?: number}[]
  poster?: string
  error?: string
}

const TONES = {
  uploading: 'primary',
  processing: 'caution',
  ready: 'positive',
  failed: 'critical',
} as const

/**
 * Shows what the video pipeline (ADR-0003) has written to this video, then the Caption fields.
 *
 * Uploading isn't wired up yet: it needs the Cloudflare Worker that hands out R2 upload URLs.
 * Until then the Designer can place videos and write their Captions, and upload later.
 */
export function VideoInput(props: ObjectInputProps<VideoValue>) {
  const {status, sources, poster, error} = props.value ?? {}

  return (
    <Stack gap={4}>
      <Card padding={3} radius={2} tone={status ? TONES[status] : 'transparent'} border>
        <Stack gap={3}>
          {status ? (
            <Badge tone={TONES[status]} style={{width: 'fit-content'}}>
              {status}
            </Badge>
          ) : (
            <Text size={1}>
              Video upload isn’t connected yet. You can add this video’s caption now and upload the
              file once it is.
            </Text>
          )}
          {status === 'processing' && (
            <Text size={1} muted>
              Preparing the video for the web. This takes a few minutes.
            </Text>
          )}
          {status === 'failed' && error && <Text size={1}>{error}</Text>}
          {status === 'ready' && sources?.[0]?.url && (
            <video
              controls
              preload="metadata"
              poster={poster}
              style={{width: '100%', maxHeight: 360, background: 'black'}}
            >
              {sources.map((s) => s.url && <source key={s.url} src={s.url} type="video/mp4" />)}
            </video>
          )}
        </Stack>
      </Card>
      {props.renderDefault(props)}
    </Stack>
  )
}
