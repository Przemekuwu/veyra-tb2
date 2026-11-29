// Pruebas de la sesión local por pestaña, cierre de sesión y almacenamiento bloqueado.
// Inyectan implementaciones mínimas de Storage para ejecutarse sin una pestaña real del navegador.
import { describe, expect, test } from 'bun:test';
import { readSessionUser, SESSION_USER_KEY, writeSessionUser } from './session-storage';

const user = { id: '6ae52349d02bd08d021c6796', name: 'Test user', email: 'test@example.com', phone: null, role: '' };

describe('Tab session user storage', () => {
  test('persists only the user fields and clears them on logout', () => {
    const values = new Map<string, string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); }, removeItem: (key: string) => { values.delete(key); } };
    writeSessionUser({ ...user, password: 'never-stored' } as typeof user, storage);
    expect(readSessionUser(storage)).toEqual(user);
    expect([...values.keys()]).toEqual([SESSION_USER_KEY]);
    expect(values.get(SESSION_USER_KEY)).not.toContain('never-stored');
    writeSessionUser(null, storage);
    expect(readSessionUser(storage)).toBeNull();
  });
  test('handles blocked storage without crashing the session', () => {
    const blocked = { getItem: () => { throw new Error('Blocked'); }, setItem: () => { throw new Error('Blocked'); }, removeItem: () => { throw new Error('Blocked'); } };
    expect(readSessionUser(blocked)).toBeNull();
    expect(() => writeSessionUser(user, blocked)).not.toThrow();
  });
  test('rejects empty, corrupt or incomplete stored values', () => {
    const storage = (value: string) => ({ getItem: () => value, setItem: () => {}, removeItem: () => {} });
    expect(readSessionUser(storage('   '))).toBeNull();
    expect(readSessionUser(storage('{invalid'))).toBeNull();
    expect(readSessionUser(storage(JSON.stringify({ ...user, id: '' })))).toBeNull();
    expect(readSessionUser(storage('a'.repeat(8193)))).toBeNull();
  });
});
