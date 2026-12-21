const paths = {
  sparkle: 'm12 2 2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7Z',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 15v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5',
  image: 'M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm-1 14 6-6 4 4 3-3 5 5M8 7h.01',
  check: 'm5 12 4 4L19 6',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5Zm7 5v2',
  help: 'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4m.1 3h.01M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0Z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  rotate: 'M3 10a9 9 0 1 1 1 7M3 4v6h6',
  flipX: 'M12 3v18M8 6 2 18h6Zm8 0 6 12h-6Z',
  flipY: 'M3 12h18M6 8l12-6v6Zm0 8 12 6v-6Z',
  center: 'M12 2v5m0 10v5M2 12h5m10 0h5M7 7h10v10H7Z',
  reset: 'M3 10a9 9 0 1 1 2 8M3 4v6h6m3-3v5l3 2',
  expand: 'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5',
  grid: 'M3 3h18v18H3Zm0 6h18M3 15h18M9 3v18m6-18v18',
  layers: 'm12 3 10 6-10 6L2 9Zm-10 12 10 6 10-6M2 12l10 6 10-6',
  info: 'M12 11v6m0-10h.01M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0Z',
  close: 'm6 6 12 12M6 18 18 6',
  move: 'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4m12-8 4 4-4 4',
  print: 'M6 9V2h12v7M6 17H3V9h18v8h-3M6 14h12v8H6Zm11-2h.01',
  leaf: 'M20 3C9 2 2 8 5 16s15 3 15-13ZM4 21 16 9',
  minus: 'M5 12h14', plus: 'M5 12h14m-7-7v14',
}
export default function Icon({ name, size = 20, ...props }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d={paths[name] || paths.sparkle} /></svg>
}
