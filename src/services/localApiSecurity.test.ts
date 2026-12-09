import { describe, expect, it, vi } from 'vitest';
import { isLoopbackAddress, rejectNonLocalApiRequest } from './localApiSecurity';

describe('local database API address guard', () => {
  it('allows IPv4 and IPv6 loopback addresses', () => {
    expect(isLoopbackAddress('127.0.0.1')).toBe(true);
    expect(isLoopbackAddress('127.19.2.3')).toBe(true);
    expect(isLoopbackAddress('::1')).toBe(true);
    expect(isLoopbackAddress('::ffff:127.0.0.1')).toBe(true);
  });

  it('rejects external, invalid, and missing peer addresses', () => {
    expect(isLoopbackAddress('192.168.1.10')).toBe(false);
    expect(isLoopbackAddress('10.0.0.2')).toBe(false);
    expect(isLoopbackAddress('::ffff:192.168.1.10')).toBe(false);
    expect(isLoopbackAddress('not-an-ip')).toBe(false);
    expect(isLoopbackAddress(undefined)).toBe(false);
  });

  it('rejects remote API peers with HTTP 403 while allowing loopback requests', () => {
    const reject = vi.fn();

    expect(rejectNonLocalApiRequest('192.168.1.25', reject)).toBe(true);
    expect(reject).toHaveBeenCalledWith(
      403,
      'Local database API is only available from this machine'
    );
    expect(rejectNonLocalApiRequest('127.0.0.1', reject)).toBe(false);
    expect(reject).toHaveBeenCalledTimes(1);
  });
});
