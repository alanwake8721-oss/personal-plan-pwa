'use strict';
const paths={
 home:'M3 11 12 3 21 11V21H14V14H10V21H3Z',
 workout:'M3 9V15M6 6V18M18 6V18M21 9V15M6 12H18',
 food:'M4 3V9Q4 12 7 12Q10 12 10 9V3M7 3V21M19 21V3Q14 5 14 14H19',
 diary:'M6 3H20V21H6Q4 21 4 19V5Q4 3 6 3M8 3V21M11 8H16M11 12H15',
 profile:'M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7M4 21V19Q4 14 12 14Q20 14 20 19V21',
 arrow:'M4 12H20M13 5L20 12 13 19',back:'M20 12H4M11 5L4 12 11 19',
 check:'M4 12 10 18 21 6', lock:'M6 10V7A6 6 0 0 1 18 7V10M4 10H20V21H4ZM12 14V17',
 cart:'M2 3H5L8 16H19L22 7H6M10 20H11M17 20H18',
 watch:'M12 7V12L15 14M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3',
 close:'M6 6L18 18M6 18L18 6',swap:'M3 7H20L16 3M21 17H4L8 21',
 energy:'M14 2 4 14H11L10 22 20 9H13Z',up:'M3 18 10 10 14 14 21 5M14 5H21V12',
 meal:'M3 11H21Q20 19 12 19Q4 19 3 11M8 21H16M8 7Q5 5 8 3M14 7Q11 5 14 3',
 fresh:'M20 3C20 16 13 21 5 17C2 8 11 5 20 3M4 21L14 10',
 sun:'M4 15H20M6 15A6 6 0 0 1 18 15M3 19H21M12 3V5M5 6L7 8M19 6L17 8'
};
function icon(key){return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]||paths.meal}"/></svg>`}
function bodyMap(pr) {
 const tone=['#239572','#ffc448','#d93a56'];
 const part=(k,d)=>`<path data-muscle="${k}" d="${d}" fill="${tone[pr[k]||0]}" stroke="#fff" stroke-width="1.6"/>`;
 const outline='M0 33C-5 33-10 30-10 21L-10 14C-8 1 7 1 10 14L10 22Q10 30 5 33L6 40 22 45Q32 47 34 61L39 84 47 111 53 123 52 132 47 130 40 117 28 92 19 71 15 94Q22 110 21 125L17 166Q20 179 13 208L18 220 5 220 3 209 3 163 0 131-3 163-3 209-5 220-18 220-13 208Q-20 179-17 166L-21 125Q-22 110-15 94L-19 71-28 92-40 117-47 130-52 132-53 123-47 111-39 84-34 61Q-32 47-22 45L-6 40-5 33Z';
 const one=rear=>`<path d="${outline}" fill="#cdc9de"/>`+[1,-1].map(s=>`<g transform="scale(${s} 1)">${part('delts','M19 45Q33 45 34 65L25 63 17 53Z')}${part(rear?'tri':'bi','M24 64 34 66 38 86 31 90 23 73Z')}${part('calf','M4 169 16 166Q19 178 11 202L6 199Z')}${part('legs',rear?'M2 131 20 126 16 163 4 165Z':'M3 107 17 102Q24 118 16 164L4 165 1 127Z')}${rear?part('hips','M1 106 16 100Q24 116 19 127Q9 133 1 127Z')+part('back','M1 40 16 44 24 58 16 82 15 99 1 104Z'):part('chest','M1 47 15 45 23 59 19 69Q6 72 1 66Z')+part('abs','M1 70 17 73 14 94 1 108Z')}</g>`).join('');
 return `<svg viewBox="0 0 246 230" role="img" aria-label="Мышцы спереди и со спины. Цвет обозначает выбранный приоритет"><g transform="translate(61 2)">${one(false)}</g><g transform="translate(185 2)">${one(true)}</g></svg>`;
}

let photos={};
function exercisePicture(x,zoom=false){
 const pics=(x.pictures||[]).filter(k=>photos[k]);
 if(!pics.length)return '';
 const alt=(j)=>x.caption?'Положение тела':pics.length===1?'Положение тела':['Первое положение','Второе положение'][j];
 const frames=pics.map((k,i)=>`<figure><img alt="${x.name}. ${alt(i)}" src="${photos[k]}" loading="lazy">${pics.length>1?'<figcaption>'+ (i+1)+'</figcaption>':''}</figure>`).join('');
 return zoom?`<div class="zoom">${frames}</div>${x.caption?'<small>'+x.caption+'</small>':''}<p>${x.tech}</p>`:`<div class="picture"><button class="pose" type="button" aria-label="Увеличить. ${x.name}" data-act="zoom" data-value="${x.id}">${frames}</button><small>${x.caption||'Коснитесь изображения, чтобы увеличить'}</small></div>`
}
function heroArt(){
 if(!photos['129end'])return '';
 return `<div class="coverart" aria-hidden="true"><img src="${photos['129end']}" alt=""></div>`
}
