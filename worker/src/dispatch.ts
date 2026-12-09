/** Starts .github/workflows/video.yml for one upload. */
export async function dispatchVideo(
  uploadId: string,
  {repository, token}: {repository: string; token: string},
  fetchFn: typeof fetch = fetch,
) {
  const response = await fetchFn(`https://api.github.com/repos/${repository}/dispatches`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      // GitHub refuses requests without one.
      'User-Agent': 'openframe-video-worker',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({event_type: 'video-uploaded', client_payload: {uploadId}}),
  })
  if (!response.ok) console.error(`repository_dispatch failed with HTTP ${response.status}`)
  return response.ok
}
