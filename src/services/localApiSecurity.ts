export function isLoopbackAddress(address: string | undefined): boolean {
  if (!address) return false;
  const normalized = address.toLowerCase().split('%')[0];
  if (normalized === '::1') return true;

  const ipv4Address = normalized.startsWith('::ffff:')
    ? normalized.slice('::ffff:'.length)
    : normalized;
  const octets = ipv4Address.split('.');
  if (octets.length !== 4 || !octets.every((octet) => /^\d{1,3}$/.test(octet))) {
    return false;
  }

  const values = octets.map(Number);
  return values.every((octet) => octet >= 0 && octet <= 255) && values[0] === 127;
}

export function rejectNonLocalApiRequest(
  address: string | undefined,
  reject: (statusCode: number, message: string) => void
): boolean {
  if (isLoopbackAddress(address)) return false;
  reject(403, 'Local database API is only available from this machine');
  return true;
}
