// Original line drawings from the C garage mockup, December 2026.
const paths = {
  "flag": "<path d=\"M5 21V4\"/><path d=\"M5 4h13l-2.5 4 2.5 4H5\"/>",
  "trophy": "<path d=\"M8 4h8v5a4 4 0 0 1-8 0z\"/><path d=\"M8 6H5a3 3 0 0 0 3 3.5\"/><path d=\"M16 6h3a3 3 0 0 1-3 3.5\"/><path d=\"M12 13v4\"/><path d=\"M8 20h8\"/>",
  "medal": "<circle cx=\"12\" cy=\"15\" r=\"5\"/><path d=\"M8.5 3l3.5 7 3.5-7\"/>",
  "coin": "<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M14.5 9.5a3.5 3.5 0 1 0 0 5\"/>",
  "menu": "<path d=\"M4 7h16\"/><path d=\"M4 12h16\"/><path d=\"M4 17h16\"/>",
  "tune": "<path d=\"M4 7h9\"/><path d=\"M17 7h3\"/><circle cx=\"15\" cy=\"7\" r=\"2\"/><path d=\"M4 17h3\"/><path d=\"M11 17h9\"/><circle cx=\"9\" cy=\"17\" r=\"2\"/>",
  "car": "<path d=\"M4 16v-3l2-5h12l2 5v3\"/><path d=\"M3 16h18\"/><circle cx=\"7.5\" cy=\"17.5\" r=\"1.6\"/><circle cx=\"16.5\" cy=\"17.5\" r=\"1.6\"/>",
  "chart": "<path d=\"M5 20V11\"/><path d=\"M12 20V4\"/><path d=\"M19 20v-6\"/>",
  "paint": "<path d=\"M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z\"/>",
  "wheel": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"2.2\"/><path d=\"M12 3v6.800\"/><path d=\"M12 14.200V21\"/><path d=\"M3 12h6.800\"/><path d=\"M14.200 12H21\"/>",
  "engine": "<path d=\"M13 2L5 13h6l-1 9 8-11h-6z\"/>",
  "tire": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"5\"/>",
  "brake": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\"/><path d=\"M12 5.500v1\"/><path d=\"M12 17.500v1\"/><path d=\"M5.500 12h1\"/><path d=\"M17.500 12h1\"/>",
  "pattern": "<rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"3\"/><path d=\"M10 4v16\"/><path d=\"M14 4v16\"/>",
  "palette": "<circle cx=\"9\" cy=\"9\" r=\"5\"/><circle cx=\"15\" cy=\"15\" r=\"5\"/>",
  "wing": "<path d=\"M3 7l9 2 9-2\"/><path d=\"M3 4.500v5\"/><path d=\"M21 4.500v5\"/><path d=\"M8 8.500l1.500 10\"/><path d=\"M16 8.500l-1.500 10\"/><path d=\"M4 19h16\"/>",
  "glass": "<path d=\"M3 17l3-10h12l3 10zM8 14l3-4m1 4 3-4\"/>",
  "splitter": "<path d=\"M3 9v6l4 2h10l4-2V9M3 13l5 1h8l5-1\"/>",
  "diffuser": "<path d='M2 8h20l-2 7H4zM6 12v6m4-6v7m4-7v7m4-7v6'/>",
  "stopLamp": "<path d='M3 9h18v6H3zM7 9v6m5-6v6m5-6v6M9 5l-1-2m7 2 1-2M9 19l-1 2m7-2 1 2'/>",
  "exhaust": "<path d=\"M3 9h18v4H3zM5 14h4v4H5zM15 14h4v4h-4z\"/>",
  "height": "<path d=\"m3 13 2-4h14l2 4v3H3zM6 17v2m12-2v2M3 22h18M10 4l2 2 2-2\"/>",
  "number": "<path d=\"M9 4L7 20\"/><path d=\"M17 4l-2 16\"/><path d=\"M4.500 9h16\"/><path d=\"M3.500 15h16\"/>",
  "sticker": "<path d=\"M12 3l2.800 5.700 6.200.900-4.500 4.400 1.100 6.200L12 17.300l-5.600 2.900 1.100-6.200L3 9.600l6.200-.900z\"/>",
  "lock": "<rect x=\"5.500\" y=\"11\" width=\"13\" height=\"9\" rx=\"2\"/><path d=\"M8.500 11V8a3.500 3.500 0 0 1 7 0v3\"/>",
  "check": "<path d=\"M5 12.500l4.500 4.500L19 7\"/>",
  "next": "<path d=\"M9 5l7 7-7 7\"/>",
  "prev": "<path d=\"M15 5l-7 7 7 7\"/>",
  "arrow": "<path d=\"M5 12h14\"/><path d=\"M13 6l6 6-6 6\"/>",
  "home": "<path d=\"M4 11l8-7 8 7\"/><path d=\"M6 10v10h12V10\"/>",
  "alert": "<path d=\"m12 3 10 17H2zM12 9v5m0 2v1\"/>"
};

export function icon(name, large = false) {
  return `<svg class="icon${large ? ' large' : ''}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
}
