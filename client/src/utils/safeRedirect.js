export function getSafeRedirectPath(from) {
  let raw = ''
  if (typeof from === 'string') {
    raw = from
  } else if (from && typeof from.pathname === 'string') {
    raw = `${from.pathname}${from.search || ''}${from.hash || ''}`
  }

  if (!raw.startsWith('/') || raw.startsWith('//')) {
    return '/dashboard'
  }

  if (raw.includes('://') || raw.includes('\\')) {
    return '/dashboard'
  }

  const pathname = raw.split(/[?#]/)[0]
  if (pathname === '/login' || pathname === '/register') {
    return '/dashboard'
  }

  return raw
}
