/** Colour looks. Each is a few flat layers, blended the same way on screen (CSS) and in the saved picture (canvas). */
type Layer = [GlobalCompositeOperation & React.CSSProperties['mixBlendMode'], string];
export type Filter = { name: string; swatch: string; layers: Layer[] };
export const FILTERS: Filter[] = [
  { name: 'Normal', swatch: '#fff', layers: [] },
  { name: 'Warm', swatch: 'linear-gradient(145deg,#ffd36e,#f0703a)', layers: [['soft-light', 'rgba(255,150,50,.6)']] },
  { name: 'Mono', swatch: 'linear-gradient(145deg,#eee,#333)', layers: [['saturation', 'rgb(128,128,128)']] },
  { name: 'Film', swatch: 'linear-gradient(145deg,#d9b38c,#5d5063)', layers: [['soft-light', 'rgba(255,205,150,.45)'], ['lighten', 'rgb(46,38,56)']] },
  { name: 'Bold', swatch: 'linear-gradient(145deg,#ff4d6d,#5b3df5)', layers: [['color-burn', 'rgb(222,222,222)'], ['color-dodge', 'rgb(30,30,30)']] },
  { name: 'Rose', swatch: 'linear-gradient(145deg,#ffd1dc,#e0709a)', layers: [['soft-light', 'rgba(255,120,170,.55)'], ['screen', 'rgb(24,10,18)']] },
  { name: 'Cool', swatch: 'linear-gradient(145deg,#9be7ff,#2f6df6)', layers: [['soft-light', 'rgba(50,125,255,.6)']] },
];
