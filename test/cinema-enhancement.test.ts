import { describe, expect, it } from 'vitest';
import { cinemaFragment } from '../src/cinema.js';

describe('Comfield-style production controls', () => {
  it('compiles shot-level production controls into the prompt', () => {
    const result = cinemaFragment({ shotSize: 'medium close-up', movement: 'slow lateral tracking left', lighting: 'cool window key from camera right', composition: 'subject on left third with negative space', transition: 'match cut on the hand movement' });
    expect(result.phrase).toContain('Shot size: medium close-up');
    expect(result.phrase).toContain('Camera movement: slow lateral tracking left');
    expect(result.phrase).toContain('Lighting: cool window key from camera right');
    expect(result.phrase).toContain('Transition: match cut on the hand movement');
  });
});
