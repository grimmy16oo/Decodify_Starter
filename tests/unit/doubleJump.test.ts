import { afterEach, describe, expect, it, vi } from 'vitest';
import { InputManager } from '@/systems/InputManager';
import { JumpState } from '@/systems/JumpState';

type TestKeyEvent = {
  code: string;
  repeat: boolean;
  preventDefault: () => void;
};
type TestKeyListener = (event: TestKeyEvent) => void;

function makeKeyboard(): { tap: (code: string) => boolean; destroy: () => void } {
  const listeners = new Map<string, TestKeyListener[]>();
  const fakeWindow = {
    addEventListener(type: string, listener: TestKeyListener) {
      const current = listeners.get(type) ?? [];
      current.push(listener);
      listeners.set(type, current);
    },
    removeEventListener(type: string, listener: TestKeyListener) {
      listeners.set(type, (listeners.get(type) ?? []).filter((entry) => entry !== listener));
    },
  };
  vi.stubGlobal('window', fakeWindow);
  const manager = new InputManager();

  const dispatch = (type: string, code: string, repeat = false) => {
    for (const listener of listeners.get(type) ?? []) {
      listener({ code, repeat, preventDefault: () => undefined });
    }
  };

  return {
    tap(code) {
      dispatch('keydown', code);
      const pressed = manager.consumeJump();
      const interacted = manager.consumeInteract();
      dispatch('keyup', code);
      // Jump keys must not also activate nearby switches or portals.
      expect(interacted).toBe(false);
      return pressed;
    },
    destroy: () => manager.destroy(),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each([
  ['Space', 'Space'],
  ['W', 'KeyW'],
])('%s double jump', (_label, keyCode) => {
  it('uses the first press on the ground, the second in air, and blocks a third in air', () => {
    const keyboard = makeKeyboard();
    const jumps = new JumpState();

    expect(jumps.step(16, true, keyboard.tap(keyCode), 110, 130)).toBe('ground');
    expect(jumps.jumpsCount).toBe(1);

    expect(jumps.step(16, false, false, 110, 130)).toBeNull();
    expect(jumps.step(16, false, keyboard.tap(keyCode), 110, 130)).toBe('double');
    expect(jumps.jumpsCount).toBe(2);

    expect(jumps.step(16, false, keyboard.tap(keyCode), 110, 130)).toBe('blocked');
    expect(jumps.jumpsCount).toBe(2);

    // A buffered third press only fires after landing, preserving jump buffering.
    expect(jumps.step(16, true, false, 110, 130)).toBe('ground');
    expect(jumps.jumpsCount).toBe(1);
    keyboard.destroy();
  });

  it('does not count key-repeat events as a second press while held', () => {
    const keyboard = makeKeyboard();
    const jumps = new JumpState();
    const listeners = new Map<string, TestKeyListener[]>();
    keyboard.destroy();

    // Use a fresh test keyboard and dispatch the native repeat sequence.
    const fakeWindow = {
      addEventListener(type: string, listener: TestKeyListener) {
        const current = listeners.get(type) ?? [];
        current.push(listener);
        listeners.set(type, current);
      },
      removeEventListener(type: string, listener: TestKeyListener) {
        listeners.set(type, (listeners.get(type) ?? []).filter((entry) => entry !== listener));
      },
    };
    vi.stubGlobal('window', fakeWindow);
    const manager = new InputManager();
    const dispatch = (type: string, repeat = false) => {
      for (const listener of listeners.get(type) ?? []) {
        listener({ code: keyCode, repeat, preventDefault: () => undefined });
      }
    };

    dispatch('keydown');
    expect(jumps.step(16, true, manager.consumeJump(), 110, 130)).toBe('ground');
    dispatch('keydown', true);
    expect(manager.consumeJump()).toBe(false);
    expect(jumps.step(16, false, manager.consumeJump(), 110, 130)).toBeNull();
    dispatch('keyup');
    dispatch('keydown');
    expect(jumps.step(16, false, manager.consumeJump(), 110, 130)).toBe('double');
    dispatch('keyup');

    manager.destroy();
  });
});

describe('JumpState landing and ledge rules', () => {
  it('resets both jump charges on landing', () => {
    const jumps = new JumpState();
    jumps.step(16, true, true, 110, 130);
    jumps.step(16, false, true, 110, 130);
    expect(jumps.jumpsCount).toBe(2);

    expect(jumps.step(16, true, false, 110, 130)).toBeNull();
    expect(jumps.jumpsCount).toBe(0);
  });

  it('keeps one air jump after coyote time expires on a ledge fall', () => {
    const jumps = new JumpState();
    jumps.step(16, true, false, 110, 130);

    expect(jumps.step(111, false, false, 110, 130)).toBeNull();
    expect(jumps.jumpsCount).toBe(1);
    expect(jumps.step(16, false, true, 110, 130)).toBe('double');
    expect(jumps.jumpsCount).toBe(2);
  });

  it('uses the coyote window for a normal first jump', () => {
    const jumps = new JumpState();
    jumps.step(16, true, false, 110, 130);

    expect(jumps.step(40, false, true, 110, 130)).toBe('ground');
    expect(jumps.jumpsCount).toBe(1);
  });
});
