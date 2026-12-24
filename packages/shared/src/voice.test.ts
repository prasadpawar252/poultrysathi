import { describe, expect, it } from 'vitest';
import { extractNumbers, parseVoice } from './voice.js';
import { activitiesOn } from './programme.js';
import { classificationError, DEFAULT_CATEGORIES } from './classification.js';

const p = (s: string) => { const d = parseVoice(s); return [d.intent, d.quantity, d.locale]; };
describe('voice', () => {
  it.each([
    ['आज १५ पक्षी मेले.', 'MORTALITY', 15, 'mr'], ['आज २०० किलो खाद्य वापरले.', 'FEED', 200, 'mr'], ['आज ५०० अंडी गोळा केली.', 'EGGS', 500, 'mr'],
    ['आज पंधरा पक्षी मेले', 'MORTALITY', 15, 'mr'], ['आज दोनशे पंचवीस किलो खाद्य वापरले', 'FEED', 225, 'mr'], ['एक हजार दोनशे अंडी', 'EGGS', 1200, 'mr'],
    ['आज 12 मुर्गियां मर गईं', 'MORTALITY', 12, 'hi'], ['आज दो सौ किलो दाना दिया', 'FEED', 200, 'hi'], ['Today 1,250 eggs collected', 'EGGS', 1250, 'en'], ['two hundred and fifty kg feed used', 'FEED', 250, 'en'],
  ])('%s', (s, i, q, l) => expect(p(s)).toEqual([i, q, l]));
  it('questions are not entries', () => { expect(p('माझ्या फार्मवर किती पक्षी आहेत?')[0]).toBe('ASK'); expect(p('आज कोणती कामे करायची आहेत?')[0]).toBe('ASK'); });
  it('never guesses', () => {
    expect(parseVoice('आज पक्षी मेले')).toMatchObject({ quantity: null, issues: ['NUMBER_MISSING'] });
    expect(parseVoice('5 birds died and 200 kg feed')).toMatchObject({ intent: null, quantity: null });
    expect(parseVoice('आज चार पोती खाद्य')).toMatchObject({ quantity: null, issues: ['BAGS_NEED_KG'] });
    expect(parseVoice('साडे तीनशे अंडी')).toMatchObject({ quantity: null, issues: ['NUMBER_UNCLEAR'] });
    expect(parseVoice('नमस्कार')).toMatchObject({ intent: null });
  });
  it('yesterday', () => expect(parseVoice('काल ५ पक्षी मेले').day).toBe('YESTERDAY'));
  it('decimals', () => expect(extractNumbers('212.5 kg').numbers).toEqual([212.5]));
});
describe('classification and programme', () => {
  it('starter categories are self-consistent', () => DEFAULT_CATEGORIES.forEach((c) => expect(classificationError({ purpose: c.purpose, sex: c.defaultSex, eggShellColour: c.eggShellColour })).toBeNull()));
  it('a cockerel can never be a white-egg bird', () => expect(classificationError({ purpose: 'COCKEREL_GROWOUT', sex: 'MALE', eggShellColour: 'WHITE' })).toBe('MALE_HAS_NO_EGG_COLOUR'));
  it('activities follow age and purpose', () => {
    const codes = (x: string, d: number) => activitiesOn(x, d).map((a) => a.code);
    expect(codes('BROILER', 7)).toContain('WEIGHING'); expect(codes('BROILER', 8)).not.toContain('WEIGHING');
    expect(codes('BROILER', 200)).not.toContain('EGG_COLLECTION'); expect(codes('LAYER', 200)).toContain('EGG_COLLECTION');
  });
});
