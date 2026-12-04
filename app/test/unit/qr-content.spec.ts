import { describe, expect, it } from 'vitest';

import type { Qr } from '@/api/types';
import { normalizeDestination } from '@/features/links/form';
import {
  cleanContent,
  contrastRatio,
  defaultContent,
  emptyQrForm,
  toQrIn,
} from '@/features/qr/content';
import { qrFileName } from '@/features/qr/download';

describe('contrastRatio', () => {
  it('matches WCAG for black on white', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
    expect(contrastRatio('#fff', '#000000')).toBeNaN();
  });
});

describe('QR content', () => {
  it('has defaults per type', () => {
    expect(defaultContent('wifi')).toEqual({
      ssid: '',
      security: 'WPA',
      password: '',
      hidden: false,
    });
    expect(defaultContent('url')).toEqual({});
  });

  it('drops empty fields and trims', () => {
    expect(cleanContent({ ssid: ' Cafe ', password: '', hidden: false })).toEqual({
      ssid: 'Cafe',
      hidden: false,
    });
  });
});

describe('toQrIn', () => {
  it('makes a website code with a new short link', () => {
    const form = emptyQrForm('url');
    form.title = 'Poster';
    form.destination = 'example.com';
    expect(toQrIn(form, normalizeDestination)).toEqual({
      type: 'url',
      title: 'Poster',
      link: { destination: 'https://example.com', title: 'Poster' },
      dark: '#000000',
      light: '#ffffff',
      error_correction: 'M',
    });
  });

  it('makes a website code for an existing link', () => {
    const form = emptyQrForm('url');
    form.linkMode = 'existing';
    form.linkId = 7;
    expect(toQrIn(form, normalizeDestination)).toMatchObject({ type: 'url', link_id: 7 });
    expect(toQrIn(form, normalizeDestination)).not.toHaveProperty('link');
  });

  it('makes a static code from its content', () => {
    const form = emptyQrForm('phone');
    form.content = { number: '+251911000000' };
    form.design.errorCorrection = 'H';
    expect(toQrIn(form, normalizeDestination)).toMatchObject({
      type: 'phone',
      content: { number: '+251911000000' },
      error_correction: 'H',
    });
  });
});

describe('qrFileName', () => {
  const qr = { id: 'abc', title: null } as Qr;
  it('uses the title, keeping Amharic', () => {
    expect(qrFileName({ ...qr, title: 'ቡና poster: 2026/12' }, 'png')).toBe('ቡና-poster-202612.png');
    expect(qrFileName(qr, 'svg')).toBe('qr-abc.svg');
  });
});
