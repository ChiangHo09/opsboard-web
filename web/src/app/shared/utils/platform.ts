const MAC_LIKE = /mac|iphone|ipad|ipod/i;

export function primaryModifierLabel(userAgent: string = navigator.userAgent): string {
  return MAC_LIKE.test(userAgent) ? 'Command' : 'Ctrl';
}
