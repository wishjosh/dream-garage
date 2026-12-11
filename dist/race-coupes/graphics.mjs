// Original 24-unit silhouettes used by both the picker and the painted decals.
export const stickerPaths={
  none:'M3 19L19 3L21 5L5 21Z',
  star:'M12 2L15 8.6L22 9.4L17 14.5L18.3 22L12 18.4L5.7 22L7 14.5L2 9.4L9 8.6Z',
  bolt:'M13 1L3 14H10L8 23L22 9H14L17 1Z',
  flame:'M11 1Q15 7 12 11Q17 9 16 5Q26 17 16 22Q8 25 4 18Q1 13 7 8Q6 14 10 13Q14 11 11 1Z',
  crown:'M2 6L8 11L12 3L16 11L22 6L19 18H5ZM5 20H19V22H5Z',
  rocket:'M7 12Q12 3 22 2Q21 12 12 17L6 15ZM6 15L3 22L10 19ZM7 10L2 11L4 7L11 6ZM13 18L14 22L18 18L19 13Z',
  flag:'M3 2H5V23H3ZM6 3H11V7H6ZM11 7H16V11H11ZM16 3H21V7H16ZM6 11H11V15H6ZM16 11H21V15H16Z',
  moon:'M16 2A10 10 0 1 0 22 18A10 10 0 0 1 16 2Z',
  mountain:'M1 20L9 6L12 11L16 4L23 20ZM8 12L9 14L10 12L9 10ZM14 11L16 13L18 11L16 8Z',
};
export const patternPaths={
  twins:'M7 0H10V24H7ZM14 0H17V24H14Z',slash:'M0 0H24L0 24Z',
  twoTone:'M0 12H24V24H0Z',sash:'M0 11L24 7V13L0 17Z',
  checker:'M0 0H8V8H0ZM16 0H24V8H16ZM8 8H16V16H8ZM0 16H8V24H0ZM16 16H24V24H16Z',
  solid:'',chevron:'M0 13L12 5L24 13V18L12 10L0 18Z',offset:'M4 0H10V24H4Z',
};
export function drawing(path,background='none',ink='currentColor'){
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><rect width="24" height="24" rx="3" fill="${background}"/><path d="${path}" fill="${ink}" fill-rule="evenodd"/></svg>`;
}
