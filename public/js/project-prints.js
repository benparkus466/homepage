/* Small, single-ink plates shared by the Projects index and the FX page. */
(() => {
  const tau = 2 * Math.PI;
  const {sin, cos, sqrt} = Math;
  function line(count, point, weight = .85) {
    const pts = Array.from({length: count + 1}, (_, i) =>
      point(i / count).map(n => n.toFixed(2)).join(','));
    return '<path stroke-width="' + weight + '" d="M' + pts.join(' ') + '"/>';
  }

  function note() {
    let art = '';
    for (let i = 0; i < 34; i++) {
      const a = i * tau / 34;
      art += line(220, t => {
        const x = t * 480, u = t * tau;
        const swell = 28 + 20 * cos(3 * u);
        return [x, 68 + swell * sin(a + 1.35 * sin(u * 4)) + 11 * sin(2 * a + u * 6)];
      }, .7);
    }
    for (let i = 0; i < 22; i++) {
      art += line(500, t => {
        const a = t * tau;
        const r = 42 + .63 * i + (7 - 2 * cos(i / 4)) * cos(a * 24 + i * .37);
        return [240 + r * cos(a), 68 + r * sin(a)];
      }, .74);
    }
    return art + '<circle cx="240" cy="68" r="34" stroke-width="2" fill="var(--bg)"/>' +
      '<circle cx="240" cy="68" r="30"/>' +
      '<path stroke-width="3.2" d="M223 53l9 30 8-30 8 30 9-30M219 64h42m-42 7h42"/>';
  }

  // A two-pillar dollar plate inspired by the Spanish silver pillar dollar.
  function dollar() {
    let art = '';
    for (let j=0;j<26;j++) {
      const p=tau*j/26;
      art+=line(270,t=>{
        const u=t*tau, envelope=11+24*(.5+.5*cos(u*4));
        return [480*t,68+envelope*sin(p+1.5*sin(u*3))+9*sin(3*p+u*6)];
      },.67);
    }
    const paper='var(--bg)';
    const pillar = '<g fill="'+paper+'" stroke-width="1.35">' +
      '<path d="M-10 28H10L12 113H-12Z"/><path d="M-9 32L-10 110M-6 32L-7 110M-2 32L-2 110M2 32L2 110M6 32L7 110M9 32L10 110" stroke-width=".95"/>'+
      '<path d="M-16 22H16V26L12 28V31H-12V28L-16 26ZM-14 112H14V116H17V120H20V124H-20V120H-17V116H-14Z"/>'+
      '<path d="M-16 25H16M-13 28H13M-14 115H14M-17 119H17M-19 122H19"/>'+
      '<path d="M-11 20L-15 13Q-18 5-7 8Q0 2 7 8Q18 5 15 13L11 20Z"/>'+
      '<path d="M-13 16H13M-7 8Q-10 11-5 16M7 8Q10 11 5 16M0 2V16M-3 4H3"/>'+
      '<path d="M-14 45C-25 44-26 54-16 57L12 68Q26 72 18 87L10 82Q19 77 8 75L-18 65Q-34 56-21 45Z"/>'+
      '<path d="M-17 60L12 71M-14 90L-22 102L-23 96L-32 97L-19 85Z"/></g>';
    art += '<ellipse cx="240" cy="68" rx="74" ry="61" fill="'+paper+'" stroke-width="1.6"/>';
    for(let i=0;i<10;i++)art+=line(240,t=>{
      const a=t*tau, delta=2.2*cos(32*a+i*.47);
      return [240+(65+i*.68+delta)*cos(a),68+(51+i*.66+delta)*sin(a)];
    },.68);
    art += '<g transform="translate(175 1)">'+pillar+'</g><g transform="translate(305 1) scale(-1 1)">'+pillar+'</g>';
    art += '<path stroke-width="1.9" d="M261 33V54H259C256 30 224 30 224 45C224 61 265 56 265 84C265 103 246 113 226 103L220 106H218V82H220C226 113 256 103 256 90C256 72 215 76 215 50C215 34 233 25 253 34Z"/>';
    art += '<path d="M257 43C245 25 219 33 219 48C219 68 261 62 261 86C261 106 233 111 222 93" stroke-width="2"/>';
    for(let i=0;i<3;i++)art+=
      '<path d="M222 49C222 65 259 61 259 86" transform="translate(0 '+(i*2-2)+')" stroke-width=".94"/>';
    return art;
  }

  function engraving() {
    let art = '';
    const paper = 'var(--bg)';
    for (let y = 4; y < 110; y += 3) {
      art += line(1, t => [t * 480, y], .65);
    }
    art += '<circle cx="323" cy="44" r="33" fill="' + paper + '" stroke-width="1.5"/>';
    for (let i = -26; i <= 30; i += 3) {
      art += line(1, t => [323 + (2*t-1)*sqrt(940-i*i), 44 + i], .4 + (i+26)*.024);
    }
    const ridges = [
      x => 85 - 55 * Math.exp(-((x-159)**2)/5100) - 30*Math.exp(-((x-380)**2)/4700) + 4*sin(x*.11) + 2*sin(x*.24) + sin(x*.83),
      x => 85 + 21*sin(x*.019-1.6) + 9*sin(x*.04) + 3*sin(x*.1) + sin(x*.85),
      x => 120 - 58*Math.exp(-((x-475)**2)/13900) - 33*Math.exp(-x*x/8300) + 2*sin(x*.13) + sin(x*.67)
    ];
    ridges.forEach((ridge, j) => {
      const silhouette = line(480, t => [480*t, ridge(480*t)], 1.6);
      art += silhouette.replace('"/>', 'L480 144H0Z" fill="' + paper + '"/>');
      for (let i = -80; i <= 560; i += 2.9) {
        const slope = j === 1 ? .88 : -.74;
        art += line(22, t => [i + slope * t * 110 + 3*sin(t * 7 + i/30) - 3*sin(i/30),
          ridge(i) + t * 116], .87 + .36*j + .32*sin(i*.24));
      }
    });
    return art;
  }

  for (const plate of document.querySelectorAll('[data-print]')) {
    const art = plate.dataset.print === 'press' ? engraving() : plate.dataset.print === 'dollar' ? dollar() : note();
    plate.innerHTML = '<g stroke="currentColor" fill="none" stroke-linejoin="round">' + art + '</g>';
  }

  // Use the existing catalogue's search and empty state for these links too.
  const category = document.querySelector('[data-tree] .tree__cat');
  for (const section of category ? [...document.querySelectorAll('.project-tools, .project-pages')].reverse() : []) {
    section.classList.add('tree__sub');
    category.querySelector('.cat__title').after(section);
  }
})();
