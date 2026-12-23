// Only members of the Sanity project who can edit may upload. The Studio sends the Designer's own session token,
// and Sanity tells us who it belongs to.

export type AuthResult = {ok: true} | {ok: false; status: 401 | 403; error: string}

type Me = {id?: string; role?: string; roles?: {name?: string}[]}

const SIGN_IN_AGAIN = 'Your Studio session has expired. Log out and in again, then retry.'

export async function verifyUser(
  authorization: string | null,
  projectId: string,
  fetchFn: typeof fetch = fetch,
): Promise<AuthResult> {
  const token = authorization?.match(/^Bearer (\S+)$/)?.[1]
  if (!token) return {ok: false, status: 401, error: SIGN_IN_AGAIN}

  const response = await fetchFn(`https://${projectId}.api.sanity.io/v2021-06-07/users/me`, {
    headers: {Authorization: `Bearer ${token}`},
  })
  // Sanity's trouble, not the session's: the handler answers "try again".
  if (response.status === 429 || response.status >= 500)
    throw new Error(`Sanity answered with HTTP ${response.status}`)
  if (!response.ok) return {ok: false, status: 401, error: SIGN_IN_AGAIN}

  // Sanity answers {} with 200 for a token it doesn't recognise.
  const me = (await response.json().catch(() => ({}))) as Me
  if (!me.id) return {ok: false, status: 401, error: SIGN_IN_AGAIN}

  return canEdit(me)
    ? {ok: true}
    : {ok: false, status: 403, error: 'Your role in this Sanity project can’t upload videos.'}
}

// Anyone with a role on the project except a Viewer.
function canEdit(me: Me) {
  const roles = me.roles?.map((r) => r.name) ?? (me.role ? [me.role] : [])
  return roles.some((name) => name && name !== 'viewer')
}
