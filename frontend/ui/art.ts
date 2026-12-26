const icons:Record<string,string>={
 pencil:'M3 21L8 20L21 7L17 3L4 16ZM14 6L18 10M4 16L8 20',
 eye:'M1 12Q12 -1 23 12Q12 25 1 12ZM12 1V6M12 18V23M5 3L7 7M19 3L17 7M5 21L7 17M19 21L17 17M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12M12 11V13',
 plus:'M12 4V20M4 12H20',close:'M5 5L19 19M19 5L5 19',arrow:'M4 12H20M14 6L20 12L14 18',
 search:'M17 10A7 7 0 1 0 3 10A7 7 0 1 0 17 10M15 15L21 21',
 user:'M15 8A4 4 0 1 0 7 8A4 4 0 1 0 15 8M3 21Q3 14 11 14T19 21M18 5Q23 8 18 11M20 15Q23 16 23 20',
 folder:'M2 6V20H22V7H11L9 4H2ZM2 10H22',
 dice:'M12 1L22 7V17L12 23L2 17V7ZM2 7L12 5L22 7L18 17H6L2 7M6 17L12 5L18 17L12 23L6 17M12 1V5M2 17H6M18 17H22',
 upload:'M12 16V3M6 9L12 3L18 9M3 15V21H21V15',
 backup:'M3 5C3 1 21 1 21 5S3 9 3 5V19C3 23 21 23 21 19V5M3 12C3 16 21 16 21 12',
 star:'M12 2L15 9L22 10L17 15L18 22L12 18L6 22L7 15L2 10L9 9Z',
 grid:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
 list:'M3 5H5M9 5H21M3 12H5M9 12H21M3 19H5M9 19H21',
 heart:'M12 21L3 12C-2 4 8 1 12 7C16 1 26 4 21 12Z',
 bolt:'M14 2L4 14H11L10 22L20 10H13Z',
 more:'M5 12h.1M12 12h.1M19 12h.1'
}
export const icon=(key:string)=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="${key==='more'?3.5:1.7}"><path d="${icons[key]}"/></svg>`
const radial=(n:number,shape:string)=>Array.from({length:n},(_,i)=>`<g transform="rotate(${360*i/n})">${shape}</g>`).join('')
const sword=`<path d="M0 -68L6 -48L4 28L25 34L19 38L4 35L3 52L7 57L0 65L-7 57L-3 52L-4 35L-19 38L-25 34L-4 28L-6 -48Z" fill="#211620"/><path d="M0 -63V27M-4 39L4 42L-3 45L3 48L-3 51M0 53L4 57L0 61L-4 57Z"/>`
const symbols=[
  [-45,45].map(r=>`<g transform="rotate(${r})">${sword}</g>`).join('')+`<path d="M0 -30Q-33 -29 -25 1L-21 9L-22 15L-13 18L-11 27L0 30L11 27L13 18L22 15L21 9L25 1Q33 -29 0 -30Z" fill="#25131a"/><path d="M-20 -5L-5 1Q-19 17 -20 -5M20 -5L5 1Q19 17 20 -5M0 7L-3 14H3ZM-8 21V28M-3 21V29M3 21V29M8 21V28M-8 -28L-3 -19L-7 -16L0 -11M-25 0L-23 -13L-14 -21M25 0L23 -13L14 -21"/>`,
  radial(4,'<path d="M0 -65L12 -12L0 0L-12 -12Z" fill="#101b25"/><path d="M0 -60V-1L-8 -13Z" fill="currentColor"/><path d="M14 -16L36 -36L16 -14M12 -25L23 -33L17 -21"/>')+'<circle r="12" fill="#101b25"/><circle r="6"/>',
  `<path d="M0 -58L52 32H-52ZM0 58L-52 -32H52ZM0 -48L44 27H-44Z"/>`+radial(2,'<path d="M-18 -53Q0 -19 18 -53Q0 -33 -18 -53Z" fill="currentColor"/>')+`<path d="M-45 0Q0 -42 45 0Q0 42 -45 0Z" fill="#20142f"/><circle r="18"/><circle r="15" stroke-dasharray="1 2" stroke-width="4"/><path d="M0 -12Q-11 0 0 12Q11 0 0 -12Z" fill="currentColor"/>`
]
export function sigil(i:number){
  return `<svg class="sigil" viewBox="-180 -78 360 156" stroke="currentColor" fill="none" stroke-width=".65" aria-hidden="true">
  <g opacity=".36"><circle r="106"/><circle r="102" stroke-dasharray="1 4"/><circle r="99"/>${radial(12,'<path d="M0 -140L-55 -69L0 -90L55 -69ZM0 -150V-64"/>')}</g>
  ${radial(2,'<path d="M72 0H166M96 -3L100 1L104 -3M118 0L126 -4L134 0L126 4Z"/><path d="M141 0L146 -2L148 -12L150 -2L155 0L150 2L148 12L146 2Z" fill="currentColor"/>')}
  <circle r="70"/><circle r="66" stroke-dasharray="1 3"/><circle r="62"/><circle r="51" opacity=".6"/>
  ${radial(8,'<path d="M0 -75L4 -68L0 -59L-4 -68Z" fill="#16121c"/><circle cy="-68" r="1.5" fill="currentColor"/>')}
  <g stroke-width="1.55">${symbols[i]||symbols[1]}</g></svg>`
}
