import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  archiveManagedEvent,
  listManagedEvents,
  saveManagedEvent,
} from './eventManagementRepository';

const { supabaseMock } = vi.hoisted(() => ({
  supabaseMock: { functions: { invoke: vi.fn() } },
}));

vi.mock('../lib/supabase', () => ({ supabase: supabaseMock }));

describe('eventManagementRepository', () => {
  beforeEach(() => vi.resetAllMocks());

  it('loads managed events and university options through the protected function', async () => {
    supabaseMock.functions.invoke.mockResolvedValue({
      data: { events: [{ id: 'event_1', title: 'Campus Cup' }], universities: [{ id: 'u1', name: 'Bozok' }] },
      error: null,
    });

    await expect(listManagedEvents()).resolves.toMatchObject({
      events: [{ id: 'event_1', title: 'Campus Cup' }],
      universities: [{ id: 'u1', name: 'Bozok' }],
    });
    expect(supabaseMock.functions.invoke).toHaveBeenCalledWith('manage-events', { body: { action: 'list' } });
  });

  it('creates or updates events and archives without deleting records', async () => {
    supabaseMock.functions.invoke
      .mockResolvedValueOnce({ data: { success: true, event_id: 'event_new' }, error: null })
      .mockResolvedValueOnce({ data: { success: true, event_id: 'event_existing' }, error: null })
      .mockResolvedValueOnce({ data: { success: true }, error: null });

    const input = {
      title: 'Campus Cup',
      description: '',
      starts_at: '2026-12-20T10:00:00.000Z',
      ends_at: '2026-12-20T18:00:00.000Z',
      location: '',
      capacity: null,
      registration_url: '',
      university_id: '',
      visibility: 'public' as const,
      status: 'published' as const,
    };
    await expect(saveManagedEvent(input)).resolves.toBe('event_new');
    await expect(saveManagedEvent({ ...input, event_id: 'event_existing' })).resolves.toBe('event_existing');
    await expect(archiveManagedEvent('event_existing')).resolves.toBeUndefined();

    expect(supabaseMock.functions.invoke).toHaveBeenNthCalledWith(1, 'manage-events', {
      body: { action: 'create', ...input },
    });
    expect(supabaseMock.functions.invoke).toHaveBeenNthCalledWith(2, 'manage-events', {
      body: { action: 'update', ...input, event_id: 'event_existing' },
    });
    expect(supabaseMock.functions.invoke).toHaveBeenNthCalledWith(3, 'manage-events', {
      body: { action: 'archive', event_id: 'event_existing' },
    });
  });

  it('surfaces function errors instead of hiding them', async () => {
    supabaseMock.functions.invoke.mockResolvedValue({
      data: { error: 'Yalnızca yöneticiler.' },
      error: { message: 'FunctionsHttpError' },
    });
    await expect(listManagedEvents()).rejects.toThrow('Yalnızca yöneticiler.');
  });
});
