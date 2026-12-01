export function emailConfirmed(user) {
  const stamp = user?.email_confirmed_at || user?.confirmed_at
  return typeof stamp === 'string' && stamp.trim().length > 0
}
