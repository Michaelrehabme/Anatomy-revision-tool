import { beforeEach, describe, expect, it } from 'vitest';
import { clearCustomSetup, getCustomSetup, lengthPickerState, parseCustomSetup, saveCustomSetup, type CustomSetupChoices } from '../customSetup';

const choices: CustomSetupChoices = {
  areas: ['shoulder'],
  types: ['mcq', 'oina'],
  categories: ['muscle'],
  mode: 'assessment',
  count: 25,
  allCards: false,
  useSrs: false,
  oinaFacts: ['origin', 'insertion'],
  groups: ['rotator-cuff'],
  timerMinutes: 20,
};

describe('customSetup', () => {
  beforeEach(() => localStorage.clear());

  it('round-trips the last setup per account', () => {
    saveCustomSetup('u1', choices);
    expect(getCustomSetup('u1')).toEqual(choices);
    expect(getCustomSetup('u2')).toBeNull();
    expect(getCustomSetup(null)).toBeNull();
  });

  it('forgets a setup on reset, for that account only', () => {
    saveCustomSetup('u1', choices);
    saveCustomSetup('u2', choices);
    clearCustomSetup('u1');
    expect(getCustomSetup('u1')).toBeNull();
    expect(getCustomSetup('u2')).toEqual(choices);
  });

  it('drops retired formats and unknown values but keeps the rest', () => {
    const parsed = parseCustomSetup({ ...choices, types: ['mcq', 'no-such-format'], categories: ['muscle', 'organ'], mode: 'weird' });
    expect(parsed?.types).toEqual(['mcq']);
    expect(parsed?.categories).toEqual(['muscle']);
    expect(parsed?.mode).toBe('practice');
  });

  it('treats an unbuildable save as nothing saved', () => {
    expect(parseCustomSetup({ ...choices, types: [] })).toBeNull();
    expect(parseCustomSetup({ ...choices, count: 0 })).toBeNull();
    expect(parseCustomSetup('garbage')).toBeNull();
    localStorage.setItem('anatomy-revision:v1:customSetup:u1', '{not json');
    expect(getCustomSetup('u1')).toBeNull();
  });

  it('falls back to every OINA fact rather than none', () => {
    expect(parseCustomSetup({ ...choices, oinaFacts: [] })?.oinaFacts.length).toBeGreaterThan(0);
  });

  it('shows a preset length on its chip and anything else in the Custom box', () => {
    expect(lengthPickerState(20, [10, 20, 40])).toEqual({ customActive: false, customLength: '' });
    expect(lengthPickerState(25, [10, 20, 40])).toEqual({ customActive: true, customLength: '25' });
  });
});
