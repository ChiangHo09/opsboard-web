import { primaryModifierLabel } from './platform';

describe('primaryModifierLabel', () => {
  it('macOS 与 iOS 平台返回 Command', () => {
    expect(
      primaryModifierLabel('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15')
    ).toBe('Command');
    expect(primaryModifierLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe(
      'Command'
    );
    expect(primaryModifierLabel('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)')).toBe('Command');
  });

  it('Windows 与 Linux 平台返回 Ctrl', () => {
    expect(
      primaryModifierLabel('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36')
    ).toBe('Ctrl');
    expect(
      primaryModifierLabel('Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:125.0) Gecko/20100101')
    ).toBe('Ctrl');
    expect(primaryModifierLabel('Mozilla/5.0 (Linux; Android 14; Pixel 8)')).toBe('Ctrl');
  });
});
