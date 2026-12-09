import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listPublicEvents } from './publicEventRepository';

const { supabaseMock } = vi.hoisted(() => ({
  supabaseMock: { rpc: vi.fn() },
}));

vi.mock('../lib/supabase', () => ({ supabase: supabaseMock }));

describe('publicEventRepository', () => {
  beforeEach(() => vi.resetAllMocks());

  it('maps published event data and accepts only safe registration URLs', async () => {
    supabaseMock.rpc.mockResolvedValue({
      data: [{
        event_id: 'event_1',
        title: 'Campus Cup',
        description: 'Community finals',
        image_path: null,
        starts_at: '2026-12-20T12:00:00Z',
        ends_at: '2026-12-20T18:00:00Z',
        location: 'Yozgat',
        capacity: 120,
        registration_url: 'https://example.com/register',
        university_id: 'university_1',
        university_name: 'Bozok Üniversitesi',
      }, {
        event_id: 'event_2',
        title: 'Workshop',
        description: '',
        image_path: null,
        starts_at: '2026-12-21T12:00:00Z',
        ends_at: null,
        location: null,
        capacity: null,
        registration_url: 'javascript:alert(1)',
        university_id: null,
        university_name: null,
      }],
      error: null,
    });

    const events = await listPublicEvents();
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      event_id: 'event_1',
      title: 'Campus Cup',
      capacity: 120,
      registration_url: 'https://example.com/register',
      university_name: 'Bozok Üniversitesi',
    });
    expect(events[1].registration_url).toBeNull();
    expect(supabaseMock.rpc).toHaveBeenCalledWith('list_public_events');
  });

  it('rejects malformed event records and database errors', async () => {
    supabaseMock.rpc.mockResolvedValue({ data: [{ event_id: 'missing-fields' }], error: null });
    await expect(listPublicEvents()).rejects.toThrow('starts_at');

    const error = new Error('RPC unavailable');
    supabaseMock.rpc.mockResolvedValue({ data: null, error });
    await expect(listPublicEvents()).rejects.toBe(error);
  });
});
