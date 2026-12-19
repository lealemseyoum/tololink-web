import { describe, expect, it } from 'vitest';

import { emptyQrForm, toQrIn } from '@/features/qr/content';
import { gs1ValueProblem, gtinProblem, printSize } from '@/features/qr/gs1';

describe('gtinProblem', () => {
  it.each(['9506000134352', '950-6000 134352', '40170725', '036000291452', '19506000134359'])(
    'accepts %s',
    (v) => expect(gtinProblem(v)).toBe(''),
  );
  it('explains what is wrong', () => {
    expect(gtinProblem('')).toMatch(/Enter the GTIN/);
    expect(gtinProblem('95060001343')).toMatch(/has 11/);
    expect(gtinProblem('9506000134353')).toMatch(/last digit/);
    expect(gtinProblem('abc')).toMatch(/digits only/);
  });
});

it('checks lot and serial numbers', () => {
  expect(gs1ValueProblem('LOT-7/a')).toBe('');
  expect(gs1ValueProblem('two words')).not.toBe('');
  expect(gs1ValueProblem('x'.repeat(21))).not.toBe('');
});

it('works out the print size from the version', () => {
  expect(printSize('3-M')).toEqual({ min: 15, target: 19 }); // 29 + 8 squares
  expect(printSize(null)).toBeNull();
});

it('builds the body of a product code', () => {
  const form = { ...emptyQrForm('gs1_digital_link'), title: 'Coffee', destination: 'shop.et' };
  form.content = { gtin: '9506000134352', lot: '', serial: '', expiry: '2027-12-31' };
  const url = (v: string) => `https://${v}`;
  expect(toQrIn(form, url)).toMatchObject({
    type: 'gs1_digital_link',
    content: { gtin: '9506000134352', expiry: '2027-12-31' },
    link: { destination: 'https://shop.et', title: 'Coffee' },
  });
  const again = toQrIn({ ...form, linkMode: 'existing', linkId: 7, content: { expiry: '' } }, url);
  expect(again).toMatchObject({ link_id: 7, content: {} });
  expect(again.link).toBeUndefined();
});
