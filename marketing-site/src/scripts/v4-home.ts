interface PosClaimsConfig {
  kot: { label: string; confirmed: boolean };
  gstEveryBill: { label: string; confirmed: boolean };
  upiCardCash: { label: string; confirmed: boolean };
  billToPhone: { label: string; confirmed: boolean };
  dayEndReport: { label: string; confirmed: boolean };
  staffLogins: { label: string; confirmed: boolean };
  setupHelp: { label: string; confirmed: boolean };
  learnInADay: { label: string; confirmed: boolean };
}

export function initV4Home() {
  const claimsEl = document.getElementById('v4-pos-claims');
  const posClaims: PosClaimsConfig = claimsEl?.textContent
    ? JSON.parse(claimsEl.textContent)
    : {
        kot: { label: 'KOT to kitchen', confirmed: false },
        gstEveryBill: { label: 'CGST/SGST on every bill', confirmed: false },
        upiCardCash: { label: 'UPI, card and cash', confirmed: false },
        billToPhone: { label: "Bill sent to customer's phone", confirmed: false },
        dayEndReport: { label: 'Day-end report', confirmed: false },
        staffLogins: { label: 'Staff logins', confirmed: false },
        setupHelp: { label: 'Setup help and training', confirmed: false },
        learnInADay: { label: 'Learn in a day', confirmed: false },
      };

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches && !reduce;
  const H = document.documentElement;
  const $ = (id: string) => document.getElementById(id)!;
  const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ss = (t: number) => t * t * (3 - 2 * t);
  const tick = '<svg viewBox="0 0 12 12"><path d="M2.5 6.5l2.3 2.3L9.5 3.5"/></svg>';
  if (fine) H.classList.add('fine');

  /* ===== device screens ===== */
  const staff = [
    ['HA', 'Housekeeper, Wing A', '06:41'],
    ['HB', 'Housekeeper, Wing B', '06:44'],
    ['HC', 'Housekeeper, Wing C', '06:47'],
    ['SV', 'Supervisor', '06:38'],
    ['HG', 'Housekeeper, grounds', '06:52'],
  ];
  const areas = [
    ['Lobby', '09:10'],
    ['Lift 1', '09:16'],
    ['Lift 2', '09:19'],
    ['Stairs, Wing A', '09:31'],
    ['Corridor, floor 3', '09:44'],
    ['Washroom', '09:52'],
  ];

  const phonePages = [
    `<div class="ap"><div class="hd"><b>Today</b><span>Sample society</span></div><p style="margin:0 0 6px;font-size:11px;color:#625F58">5 of 6 checked in</p>${staff
      .map(
        (s, i) =>
          `<div class="li"><span class="av">${s[0]}</span><div>${s[1]}<small>At the gate, ${s[2]}</small></div><span class="tk" style="transition-delay:${0.2 + i * 0.18}s">${tick}</span></div>`
      )
      .join('')}<div class="li"><span class="av" style="background:#EAE5DC;color:#524F48">HD</span><div style="color:#524F48">Housekeeper, Wing D<small style="color:#524F48">Not checked in</small></div></div></div>`,
    `<div class="ap"><div class="hd"><b>Cover</b><span>07:05 · sample</span></div><div class="alert"><b>Housekeeper, Wing D hasn't checked in</b><small>Shift offered to relievers nearby</small></div><div class="ok2"><b style="display:block">Reliever accepted</b><small style="color:#625F58">Arriving at 07:18 · nothing for you to do</small></div><div class="card" style="margin-top:14px"><b>6 of 6 staff on site by 07:20</b><small>Your committee sees this live</small></div></div>`,
    `<div class="ap"><div class="hd"><b>Round 2</b><span>Sample</span></div><div class="g6">${areas
      .map(
        (a, i) =>
          `<div class="ph" style="transition-delay:${0.1 + i * 0.15}s">${a[0]}<small>${a[1]}</small><i>${tick}</i></div>`
      )
      .join('')}</div></div>`,
    `<div class="ap"><div class="hd"><b>Monthly report</b><span>Sample</span></div><p style="margin:0;font-size:11px;color:#625F58">Checklists completed, by week</p><div class="bars"><span data-h="72"></span><span data-h="86"></span><span class="h" data-h="96"></span><span data-h="90"></span></div><div class="wk"><span>Wk 1</span><span>Wk 2</span><span>Wk 3</span><span>Wk 4</span></div><div class="card"><b>Attendance log</b><small>Every check-in, with time and place</small></div><div class="card"><b>Complaints</b><small>When each was raised and fixed</small></div><div class="card"><b>Invoice attached</b><small>Matches the staff and shifts in your scope</small></div></div>`,
  ];

  const menu: Array<[string, number]> = [
    ['Paneer tikka', 280],
    ['Dal makhani', 230],
    ['Butter naan', 60],
    ['Masala chaas', 60],
    ['Veg biryani', 260],
    ['Gulab jamun', 90],
    ['Jeera rice', 160],
    ['Tandoori roti', 30],
    ['Fresh lime soda', 80],
  ];
  const order: Array<[number, number]> = [
    [0, 1],
    [1, 2],
    [2, 4],
    [3, 2],
  ];
  const sub = order.reduce((a, [i, q]) => a + menu[i][1] * q, 0);
  const rs = (n: number) =>
    '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const gst = Math.round(sub * 0.025 * 100) / 100;
  const billLines = order
    .map(([i, q]) => `<div><em>${q}×</em><span>${menu[i][0]}</span><span>${rs(menu[i][1] * q)}</span></div>`)
    .join('');
  const posBase = (extra: string) =>
    `<div class="pos"><div class="menu"><div class="cats"><span class="a">Main course</span><span>Breads</span><span>Drinks</span><span>Desserts</span></div><div class="items">${menu
      .map((m) => `<div class="it">${m[0]}<small>${rs(m[1])}</small></div>`)
      .join('')}</div></div><div class="bill"><div class="bh"><b>Table 4</b><span>Dine-in · sample</span></div><div class="bl">${billLines}</div><div class="tot"><div><span>Subtotal</span><span>${rs(sub)}</span></div><div class="g"><span>Before tax</span><span>${rs(sub)}</span></div></div><div class="pay"><span>Place order</span><span>Hold</span></div></div></div>${extra}`;

  const kotBlock = posClaims.kot.confirmed
    ? `<div class="kot"><b>KOT #23 · Table 4</b>${order
        .map(([i, q]) => `${q} × ${menu[i][0]}<br>`)
        .join('')}<span style="color:#625F58">Sent to kitchen 19:42</span></div>`
    : `<div class="kot"><b>Table 4 · Order #23</b>${order
        .map(([i, q]) => `${q} × ${menu[i][0]}<br>`)
        .join('')}<span style="color:#625F58">Dine-in · 19:42</span></div>`;

  const gstLines = posClaims.gstEveryBill.confirmed
    ? `<div class="r"><span>CGST 2.5%</span><span>${rs(gst)}</span></div><div class="r"><span>SGST 2.5%</span><span>${rs(gst)}</span></div><div class="r t"><span>Total</span><span>${rs(sub + gst * 2)}</span></div>`
    : `<div class="r t"><span>Total</span><span>${rs(sub)}</span></div>`;

  const payChips = posClaims.upiCardCash.confirmed
    ? `<div class="pay" style="margin:0"><span>UPI</span><span>Card</span><span>Cash</span></div>`
    : `<div class="pay" style="margin:0"><span>Print bill</span><span>Hold</span></div>`;

  const billPhoneNote = posClaims.billToPhone.confirmed
    ? `<small>Bill sent to the customer's phone</small>`
    : `<small>Counter receipt recorded</small>`;

  const tabPages = [
    posBase(''),
    posBase(kotBlock),
    `<div class="inv"><div class="paper"><b>${posClaims.gstEveryBill.confirmed ? 'Tax invoice' : 'Counter bill'}</b><div style="color:#625F58;margin:2px 0 8px">Sample restaurant</div>${order
      .map(([i, q]) => `<div class="r"><span>${q} × ${menu[i][0]}</span><span>${rs(menu[i][1] * q)}</span></div>`)
      .join('')}<div class="r" style="border-top:1px dashed #D8D2C6;margin-top:6px;padding-top:6px"><span>Subtotal</span><span>${rs(sub)}</span></div>${gstLines}</div><div class="side">${payChips}<div class="done"><b>${posClaims.upiCardCash.confirmed ? 'Paid by UPI' : 'Order settled'}</b>${billPhoneNote}</div></div></div>`,
    `<div class="dc"><div><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font:500 19px/1 var(--serif)">Today</b><span style="font-size:10.5px;color:#625F58">Sample data</span></div><p style="margin:6px 0 0;font-size:11px;color:#625F58">Orders by hour</p><div class="bars"><span data-h="20"></span><span data-h="46"></span><span data-h="64"></span><span data-h="38"></span><span data-h="22"></span><span data-h="58"></span><span class="h" data-h="94"></span><span data-h="78"></span></div><div class="wk"><span>12</span><span>13</span><span>14</span><span>15</span><span>18</span><span>19</span><span>20</span><span>21</span></div></div><div class="big3"><div><small>Bills today</small><b>86</b></div><div><small>Best seller</small><b>Dal makhani</b></div><div><small>Digital payments</small><b>52 of 86</b></div></div></div>`,
  ];

  const mount = (el: HTMLElement, pages: string[]) => {
    el.innerHTML = pages.map((p) => `<div class="pg">${p}</div>`).join('') + '<span class="sm">Sample data</span>';
    return [...el.querySelectorAll('.pg')] as HTMLElement[];
  };

  const setPage = (pages: HTMLElement[], i: number) =>
    pages.forEach((p, k) => {
      const on = k === i;
      p.classList.toggle('on', on);
      p.querySelectorAll<HTMLElement>('.bars span').forEach((b) => {
        b.style.height = on ? `${b.dataset.h}%` : '0';
      });
    });

  let posT: ReturnType<typeof setTimeout>[] = [];
  const playOrder = (page: HTMLElement, loop: boolean) => {
    if (!loop) {
      posT.forEach(clearTimeout);
      posT = [];
    }
    const lines = [...page.querySelectorAll('.bl div')];
    const its = page.querySelectorAll('.it');
    lines.forEach((l) => l.classList.remove('s'));
    order.forEach(([i], k) => {
      const id = setTimeout(
        () => {
          its[i]?.classList.add('hit');
          setTimeout(() => its[i]?.classList.remove('hit'), 380);
          lines[k]?.classList.add('s');
        },
        reduce ? 0 : 350 + k * 520
      );
      if (!loop) posT.push(id);
    });
  };

  const phA = mount($('ph'), phonePages);
  const tbB = mount($('tb'), tabPages);
  tbB[1].querySelectorAll('.bl div').forEach((d) => d.classList.add('s'));
  setPage(phA, 0);
  setPage(tbB, 0);

  /* hero devices */
  const hTab = document.createElement('div');
  hTab.className = 'tab';
  hTab.innerHTML = '<div class="scr"></div>';
  $('heroTab').appendChild(hTab);

  const hPh = document.createElement('div');
  hPh.className = 'phone';
  hPh.innerHTML = '<div class="scr"></div>';
  $('heroPh').appendChild(hPh);

  const hT = mount(hTab.firstElementChild as HTMLElement, tabPages);
  const hP = mount(hPh.firstElementChild as HTMLElement, phonePages);
  hT[0].classList.add('on');
  hP[0].classList.add('on');

  const heroLoop = () => {
    hP[0].classList.remove('on');
    void hP[0].offsetWidth;
    hP[0].classList.add('on');
    playOrder(hT[0], true);
  };
  if (!reduce) {
    setTimeout(heroLoop, 900);
    setInterval(() => {
      if ($('top').getBoundingClientRect().bottom > 0) heroLoop();
    }, 6500);
  } else {
    hT[0].querySelectorAll('.bl div').forEach((d) => d.classList.add('s'));
  }

  /* ===== marquee ===== */
  const ico: Record<string, string> = {
    b: '<path d="M4 20V8l8-4 8 4v12M9 20v-6h6v6"/>',
    f: '<path d="M7 3v8a2 2 0 0 0 4 0V3M9 11v10M16 3c-2 0-3 3-3 6s1 4 3 4v8"/>',
    h: '<path d="M4 20V6h16v14M10 10h4M12 8v4"/>',
    c: '<path d="M5 9h11v5a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5zM16 11h2a2 2 0 0 1 0 4h-2"/>',
    o: '<rect x="4" y="4" width="16" height="16"/><path d="M4 10h16M10 4v16"/>',
  };
  const cells: Array<[string, string, string]> = [
    ['Housing societies', 'b', ''],
    ['Restaurants', 'f', 's'],
    ['HOSPITALS', 'h', 'u'],
    ['cafés', 'c', 's'],
    ['Offices', 'o', ''],
    ['CLOUD KITCHENS', 'f', 'u'],
    ['Clubhouses', 'b', 's'],
  ];
  const set1 = cells
    .map(([t, i, c]) => `<div class="c ${c}"><svg viewBox="0 0 24 24" aria-hidden="true">${ico[i]}</svg>${t}</div>`)
    .join('');
  $('mq').innerHTML = set1 + set1 + set1;

  /* ===== reveals ===== */
  const ro = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          ro.unobserve(e.target);
        }
      }),
    { rootMargin: '0px 0px -12% 0px' }
  );
  document.querySelectorAll<HTMLElement>('.rv,#intro h1,#band h2').forEach((el, i) => {
    if (el.classList.contains('rv')) el.style.transitionDelay = `${(i % 4) * 70}ms`;
    ro.observe(el);
  });

  /* ===== Morello chapters ===== */
  const rul = $('rul');
  for (let hh = 6; hh <= 22; hh++) {
    const x = ((hh - 6) / 16) * 100;
    const t = document.createElement('i');
    t.style.left = `${x}%`;
    if (hh % 4 === 2) t.className = 'mj';
    rul.appendChild(t);
    if (hh % 4 === 2) {
      const l = document.createElement('span');
      l.style.left = `${x}%`;
      l.textContent = `${String(hh).padStart(2, '0')}:00`;
      rul.appendChild(l);
    }
  }
  const rulM = [405, 425, 600, 1320];
  let rulX = 405;
  let rulT = 405;
  const gb = $('gbars');
  const gh = [24, 52, 88, 70, 46, 30];
  gb.innerHTML =
    gh.map((h, i) => `<span${i === 2 ? ' class="h"' : ''} data-h="${h}"></span>`).join('') +
    '<div class="gl" style="bottom:60%"></div>';

  function chapter(
    sec: HTMLElement,
    pin: HTMLElement,
    pages: HTMLElement[],
    dash: HTMLElement,
    onStep?: (i: number) => void
  ) {
    const blks = [...sec.querySelectorAll<HTMLElement>('.blk')];
    let cur = -1;
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (!e.isIntersecting) return;
          const target = e.target as HTMLElement;
          const i = Number(target.dataset.i);
          if (i === cur) return;
          cur = i;
          blks.forEach((b, k) => b.classList.toggle('on', k === i));
          setPage(pages, i);
          [...dash.children].forEach((d, k) => d.classList.toggle('on', k === i));
          pin.style.setProperty('--dc', target.dataset.dc || '#141414');
          if (onStep) onStep(i);
        }),
      { rootMargin: '-50% 0px -50% 0px' }
    );
    blks.forEach((b) => io.observe(b));
  }

  chapter($('clean'), $('pinA'), phA, $('dashA'), (i) => {
    rulT = rulM[i];
  });
  chapter($('pos'), $('pinB'), tbB, $('dashB'), (i) => {
    if (i === 0) playOrder(tbB[0], false);
    const on = i === 3;
    $('glassc').classList.toggle('on', on);
    gb.querySelectorAll<HTMLElement>('span').forEach((s) => {
      s.style.height = on ? `${s.dataset.h}%` : '0';
    });
  });

  /* ===== nav tone (instant) ===== */
  const hdr = $('hdr');
  const toneSecs = [...document.querySelectorAll<HTMLElement>('[data-nav]')];
  const navTone = () => {
    let tone = 'lt';
    for (const s of toneSecs) {
      const r = s.getBoundingClientRect();
      if (r.top <= 40 && r.bottom > 40) {
        tone = s.dataset.nav || 'lt';
      }
    }
    hdr.classList.toggle('dk', tone === 'dk');
    hdr.classList.toggle('cb', tone === 'cb');
  };
  addEventListener('scroll', navTone, { passive: true });
  navTone();

  /* ===== device sizing ===== */
  function sizeDevices() {
    const w = innerWidth;
    const h = innerHeight;
    const narrow = w <= 900;
    const fit = (dv: HTMLElement, nw: number, nh: number, maxW: number, maxH: number) => {
      const s = Math.min(1, maxW / nw, maxH / nh);
      const child = dv.firstElementChild as HTMLElement;
      child.style.transform = `scale(${s})`;
      child.style.transformOrigin = 'top left';
      dv.style.width = `${nw * s}px`;
      dv.style.height = `${nh * s}px`;
      return nh * s;
    };
    const ha = fit($('dvA'), 300, 620, narrow ? w * 0.56 : w * 0.4, narrow ? h * 0.34 : h * 0.72);
    fit($('dvB'), 640, 450, narrow ? w - 40 : w * 0.44, narrow ? h * 0.32 : h * 0.62);
    $('pinA').style.setProperty('--devh', `${ha}px`);

    const duoH = Math.min(h * 0.5, w * 0.5);
    const sT = (duoH * 0.78) / 450;
    const sP = duoH / 620;
    const dw = 640 * sT + 300 * sP * 0.62;
    $('duo').style.setProperty('--dw', `${dw}px`);
    $('duo').style.setProperty('--dh', `${duoH}px`);
    ($('heroTab').firstElementChild as HTMLElement).style.transform = `scale(${sT})`;
    ($('heroTab').firstElementChild as HTMLElement).style.transformOrigin = 'top left';
    ($('heroPh').firstElementChild as HTMLElement).style.transform = `scale(${sP})`;
    ($('heroPh').firstElementChild as HTMLElement).style.transformOrigin = 'top right';
    $('heroPh').style.width = '300px';
    $('heroPh').style.right = '0px';
  }
  sizeDevices();
  addEventListener('resize', sizeDevices);

  /* ===== paper texture ===== */
  const names = ['Staff A.', 'Staff B.', 'Staff C.', 'Staff D.', 'Staff E.', 'Staff F.', 'Staff G.', 'Staff H.', 'Staff I.'];
  function drawPaper(c: HTMLCanvasElement, w: number, h: number, mode: 'hero' | 'band') {
    const g = c.getContext('2d')!;
    c.width = w;
    c.height = h;
    let seed = 7;
    const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.fillStyle = '#EFE9DD';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < (w * h) / 200; i++) {
      g.fillStyle = `rgba(${120 + R() * 40},${110 + R() * 30},${90 + R() * 20},${R() * 0.06})`;
      g.fillRect(R() * w, R() * h, 1 + R() * 2, 1);
    }
    const rowH = Math.max(26, h / 22);
    const hand = (sz: number) => `500 ${sz}px Caveat, "Segoe Print", cursive`;
    const ink = '#3A2A20';

    type RowSpec = { t: Array<[string, number]>; sig?: boolean; x?: boolean; c?: string };
    const page = (x0: number, x1: number, title: string, rows: RowSpec[]) => {
      g.strokeStyle = 'rgba(140,110,80,.25)';
      g.lineWidth = 1;
      for (let y = rowH * 3; y < h - rowH * 0.5; y += rowH) {
        g.beginPath();
        g.moveTo(x0, y);
        g.lineTo(x1, y);
        g.stroke();
      }
      g.strokeStyle = 'rgba(190,60,50,.38)';
      g.beginPath();
      g.moveTo(x0 + 70, 0);
      g.lineTo(x0 + 70, h);
      g.stroke();
      g.fillStyle = 'rgba(20,20,20,.55)';
      g.font = `600 ${Math.round(rowH * 0.42)}px "Inter Tight", Arial`;
      g.textBaseline = 'alphabetic';
      g.fillText(title, x0 + 84, rowH * 2.2);
      g.fillStyle = ink;
      rows.forEach((r, i) => {
        const y = rowH * (3.75 + i);
        if (y > h - rowH) return;
        g.save();
        g.translate(0, (R() - 0.5) * 3);
        g.rotate((R() - 0.5) * 0.012);
        g.font = hand(Math.round(rowH * 0.72));
        g.fillStyle = r.c || ink;
        r.t.forEach(([txt, fx]) => g.fillText(txt, x0 + 84 + (x1 - x0 - 100) * fx, y));
        if (r.sig) {
          g.strokeStyle = ink;
          g.lineWidth = 1.4;
          g.beginPath();
          const sx = x0 + (x1 - x0) * 0.8;
          const sy = y - rowH * 0.2;
          g.moveTo(sx, sy);
          for (let k = 0; k < 5; k++) {
            g.quadraticCurveTo(sx + k * 9 + 4, sy - 10 + R() * 14, sx + k * 9 + 9, sy + (R() - 0.5) * 6);
          }
          g.stroke();
        }
        if (r.x) {
          g.strokeStyle = 'rgba(190,40,30,.8)';
          g.lineWidth = 2;
          g.beginPath();
          g.arc(x0 + 84 + (x1 - x0 - 100) * 0.62, y - rowH * 0.22, rowH * 0.36, 0, 6.3);
          g.stroke();
        }
        g.restore();
      });
    };

    const reg: RowSpec[] = names.map((n, i) => ({
      t: [
        [String(i + 1) + '.', 0],
        [n, 0.07],
        [i === 3 ? 'A' : `6:${String(38 + i * 3).padStart(2, '0')}`, 0.6],
      ],
      sig: i !== 3,
      x: i === 3,
    }));
    const bill: RowSpec[] = [
      { t: [['Table 4', 0]] },
      { t: [['Paneer tikka', 0.02], ['280', 0.78]] },
      { t: [['Dal makhani x2', 0.02], ['460', 0.78]] },
      { t: [['Butter naan x4', 0.02], ['240', 0.78]] },
      { t: [['Chaas x2', 0.02], ['120', 0.78]] },
      { t: [['', 0]] },
      { t: [['Total', 0.02], ['1100', 0.76]] },
      { t: [['+ GST ??', 0.3]], c: 'rgba(190,40,30,.85)' },
    ];

    if (mode === 'band') {
      page(
        0,
        w,
        'ATTENDANCE REGISTER · CONTINUED',
        names.concat(names).map((n, i) => ({
          t: [
            [String(i + 10) + '.', 0],
            [n, 0.05],
            [`6:${String(36 + (i % 9) * 3).padStart(2, '0')}`, 0.32],
          ],
          sig: false,
        }))
      );
    } else if (w > h * 0.9) {
      page(0, w / 2 - 10, 'ATTENDANCE REGISTER · WING A', reg);
      page(w / 2 + 10, w, 'BILL BOOK · No. 0423', bill);
      const gr = g.createLinearGradient(w / 2 - 60, 0, w / 2 + 60, 0);
      gr.addColorStop(0, 'rgba(60,40,20,0)');
      gr.addColorStop(0.5, 'rgba(60,40,20,.22)');
      gr.addColorStop(1, 'rgba(60,40,20,0)');
      g.fillStyle = gr;
      g.fillRect(w / 2 - 60, 0, 120, h);
    } else {
      page(0, w, 'ATTENDANCE REGISTER · WING A', reg.slice(0, 6));
      g.save();
      g.translate(0, h * 0.52);
      page(0, w, 'BILL BOOK · No. 0423', bill.slice(0, 5));
      g.restore();
    }

    for (let i = 0; i < 2; i++) {
      const x = w * (0.18 + R() * 0.7);
      const y = h * (0.15 + R() * 0.7);
      const r = 34 + R() * 30;
      g.strokeStyle = 'rgba(120,80,40,.16)';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(x, y, r, 0, 5.6);
      g.stroke();
    }
    if (mode !== 'band') {
      g.save();
      g.translate(w * 0.84, h * 0.78);
      g.rotate(-0.2);
      g.strokeStyle = 'rgba(190,40,30,.5)';
      g.fillStyle = 'rgba(190,40,30,.5)';
      g.lineWidth = 3;
      g.strokeRect(-62, -24, 124, 48);
      g.font = '700 26px "Inter Tight", Arial';
      g.textAlign = 'center';
      g.fillText('PAID', 0, 9);
      g.restore();
    }
    return c;
  }

  /* ===== torn-paper WebGL ===== */
  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;
uniform sampler2D uP;uniform vec2 uR;uniform float uT,uO,uM,uL;uniform vec4 uTr[18];uniform vec3 uC;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
float smx(float a,float b,float k){float q=clamp(.5+.5*(b-a)/k,0.,1.);return mix(a,b,q)+k*q*(1.-q);}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*uR)/uR.y;
 float f;
 if(uM<.5){vec2 q=p-vec2(0.,-.03);q.x*=1.14;f=.235*uO*1.45-length(q)+(fbm(q*3.+7.)-.5)*.16*uO;if(uO<=0.)f=-1.;}
 else{float x=gl_FragCoord.x/uR.x;float ln=mix(1.25,uL,uO)+(fbm(vec2(p.y*2.4,3.1))-.5)*.34+p.y*.08;f=(x-ln)*uR.x/uR.y;}
 for(int i=0;i<18;i++){vec4 t=uTr[i];if(t.w>0.){f=smx(f,t.z*t.w-length(p-t.xy),.045);}}
 if(uC.z>0.)f=smx(f,.075*uC.z-length(p-uC.xy),.045);
 f+=(n(p*13.)-.5)*.1+(n(p*42.)-.5)*.044+(n(p*120.)-.5)*.012;
 vec2 uv=gl_FragCoord.xy/uR;
 vec3 pa=texture2D(uP,uv).rgb;
 float core=.007+.016*n(p*30.+3.);
 vec4 o;
 if(f>0.){float s=1.-smoothstep(0.,.05,f);o=vec4(.10,.06,.03,.34*s*s);}
 else if(f>-core){float fb=n(p*260.)*.06;vec3 c=vec3(.984,.980,.965)-fb-.05*smoothstep(-core,0.,f);o=vec4(c,1.);}
 else{float lip=1.-smoothstep(0.,.05,-f-core);vec3 c=pa*(1.-.13*lip);c+=smoothstep(.006,0.,abs(-f-core-.004))*.05;o=vec4(c,1.);}
 o.rgb+=(h(gl_FragCoord.xy+uT)-.5)*.018*o.a;
 gl_FragColor=vec4(o.rgb*o.a,o.a);
}`;

  interface TearInstance {
    resize: () => void;
    draw: (now: number) => void;
  }

  function Tear(canvas: HTMLCanvasElement, host: HTMLElement, mode: number, life: number): TearInstance | null {
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) return null;
    const rendererStr = String(gl.getParameter(gl.RENDERER) || '').toLowerCase();
    const isSoftwareGl = /swiftshader|llvmpipe|software|microsoft basic/.test(rendererStr);
    const sh = (t: number, src: string) => {
      const x = gl.createShader(t)!;
      gl.shaderSource(x, src);
      gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) || 'Shader error');
      return x;
    };
    const pr = gl.createProgram()!;
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    gl.useProgram(pr);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (name: string) => gl.getUniformLocation(pr, name);
    const u = {
      P: U('uP'),
      R: U('uR'),
      T: U('uT'),
      O: U('uO'),
      M: U('uM'),
      L: U('uL'),
      Tr: U('uTr'),
      C: U('uC'),
    };
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const paperC = document.createElement('canvas');
    const S = {
      tears: [] as Array<{ x: number; y: number; r: number; b: number; l: number }>,
      cur: { x: 0, y: 0, on: 0 },
      last: null as { x: number; y: number } | null,
      open: reduce || isSoftwareGl ? 1 : 0,
      start: null as number | null,
      w: 0,
      h: 0,
      dpr: 1,
      vis: true,
      dirty: true,
      doneOpen: reduce || isSoftwareGl,
    };

    const resize = () => {
      const r = host.getBoundingClientRect();
      S.w = r.width;
      S.h = r.height;
      S.dpr = isSoftwareGl ? 0.5 : Math.min(devicePixelRatio || 1, innerWidth < 768 ? 1 : 1.25);
      canvas.width = Math.round(S.w * S.dpr);
      canvas.height = Math.round(S.h * S.dpr);
      drawPaper(paperC, Math.max(1, Math.round(S.w)), Math.max(1, Math.round(S.h)), mode === 1 ? 'band' : 'hero');
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, paperC);
      gl.viewport(0, 0, canvas.width, canvas.height);
      S.dirty = true;
    };

    const toP = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      return { x: (e.clientX - r.left - r.width / 2) / r.height, y: (r.height / 2 - (e.clientY - r.top)) / r.height };
    };

    host.addEventListener('pointermove', (e) => {
      const p = toP(e);
      S.cur = { x: p.x, y: p.y, on: 1 };
      S.dirty = true;
      if (!S.last || Math.hypot(p.x - S.last.x, p.y - S.last.y) > 0.055) {
        S.last = p;
        S.tears.push({ x: p.x, y: p.y, r: 0.085 + Math.random() * 0.03, b: performance.now(), l: life });
        if (S.tears.length > 18) S.tears.shift();
      }
    });
    host.addEventListener('pointerdown', (e) => {
      const p = toP(e);
      S.tears.push({ x: p.x, y: p.y, r: 0.17, b: performance.now(), l: 4200 });
      if (S.tears.length > 18) S.tears.shift();
      S.dirty = true;
    });
    host.addEventListener('pointerleave', () => {
      S.cur.on = 0;
      S.last = null;
      S.dirty = true;
    });

    new IntersectionObserver((es) => {
      S.vis = es[0].isIntersecting;
      if (S.vis) {
        if (S.start === null) S.start = performance.now();
        S.dirty = true;
      }
    }).observe(host);

    const arr = new Float32Array(72);
    const draw = (now: number) => {
      if (!S.vis) return;
      if (S.start !== null && !reduce && !S.doneOpen) {
        const q = (now - S.start) / 1000 - (mode === 0 ? 0.35 : 0.2);
        const d = mode === 0 ? 1.5 : 1.4;
        const t = clamp(q / d);
        S.open = q <= 0 ? 0 : 1 - Math.pow(1 - t, 4) + Math.sin(t * Math.PI) * 0.06;
        if (t >= 1) {
          S.open = 1;
          S.doneOpen = true;
        }
        S.dirty = true;
      }
      const hadTears = S.tears.length > 0;
      S.tears = S.tears.filter((t) => now - t.b < t.l);
      if (hadTears || S.tears.length > 0 || S.cur.on > 0) S.dirty = true;
      if (!S.dirty) return;
      S.dirty = !S.doneOpen || S.tears.length > 0 || S.cur.on > 0;

      arr.fill(0);
      let k = 0;
      for (const t of S.tears) {
        const a = (now - t.b) / t.l;
        const al = reduce ? 1 : Math.min(1, a / 0.07) * (1 - ss(clamp((a - 0.2) / 0.8)));
        arr.set([t.x, t.y, t.r, al], k * 4);
        k++;
      }
      gl.useProgram(pr);
      gl.uniform2f(u.R, canvas.width, canvas.height);
      gl.uniform1f(u.T, (now / 1000) % 100);
      gl.uniform1f(u.O, S.open);
      gl.uniform1f(u.M, mode);
      gl.uniform1f(u.L, S.w < 700 ? 0.18 : 0.6);
      gl.uniform4fv(u.Tr, arr);
      gl.uniform3f(u.C, S.cur.x, S.cur.y, S.cur.on);
      gl.uniform1i(u.P, 0);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const t0 = performance.now();
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (performance.now() - t0 > 90 && !S.doneOpen) {
        S.open = 1;
        S.doneOpen = true;
      }
    };

    return { resize, draw };
  }

  let T1: TearInstance | null = null;
  let T2: TearInstance | null = null;
  const startTear = () => {
    try {
      T1 = Tear($('tear') as HTMLCanvasElement, $('top'), 0, 2800);
      T2 = Tear($('bandC') as HTMLCanvasElement, $('band'), 1, 3600);
    } catch {
      T1 = T2 = null;
    }
    if (!T1) {
      H.classList.add('notear');
      return;
    }
    T1.resize();
    if (T2) T2.resize();
    let rt: ReturnType<typeof setTimeout>;
    addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        T1?.resize();
        T2?.resize();
      }, 150);
    });
    $('top').addEventListener('pointermove', () => $('hint').classList.add('gone'), { once: true });
  };
  const fl = document.fonts
    ? Promise.race([
        Promise.all([document.fonts.load('500 30px Caveat'), document.fonts.load('600 14px "Inter Tight"')]),
        new Promise((r) => setTimeout(r, 1800)),
      ])
    : Promise.resolve();
  fl.then(startTear, startTear);

  /* ===== Vasari shelf ===== */
  const allFeats: Array<[string, string, string, string, boolean]> = [
    ['hk', 'Trained staff', 'Uniformed housekeepers placed at your site for the shifts in your scope.', 'b', true],
    ['hk', 'Site supervisor', 'One named person who runs your site and answers your calls.', 'o', true],
    ['hk', 'Attendance check', 'Staff check in on the app at your gate, with time and place.', 'h', true],
    ['hk', 'Photo checklists', 'Each area ticked off with a photo after every round.', 'c', true],
    ['hk', 'Absence cover', 'A reliever is offered the shift when someone is absent.', 'b', true],
    ['hk', 'Complaint log', 'Residents raise issues; you see when each was fixed.', 'o', true],
    ['hk', 'Monthly report', 'Attendance, checklists and complaints, sent with the invoice.', 'h', true],
    ['hk', 'Upkeep only', 'Housekeeping and upkeep. We do not provide security guards.', 'c', true],
    ['pos', 'Menu and prices', 'Items, categories and prices that you control.', 'f', true],
    ['pos', 'Dine-in and takeaway', 'Tables, holds and parcel orders from one screen.', 'o', true],
    ['pos', 'Kitchen tickets', 'A KOT goes to the kitchen the moment the order is placed.', 'f', posClaims.kot.confirmed],
    ['pos', 'GST bills', 'CGST and SGST worked out on every bill.', 'h', posClaims.gstEveryBill.confirmed],
    ['pos', 'UPI, card, cash', 'Record how every bill was paid.', 'c', posClaims.upiCardCash.confirmed],
    ['pos', 'Day-end report', 'Sales by hour, best sellers and payment totals.', 'o', posClaims.dayEndReport.confirmed],
    ['pos', 'Staff logins', 'Each person bills under their own name.', 'b', posClaims.staffLogins.confirmed],
    ['pos', 'Setup help', 'We set up your menu and train your counter staff.', 'f', posClaims.setupHelp.confirmed],
  ];
  const feats = allFeats.filter(([, , , , ok]) => ok);
  const N = feats.length;
  const COPIES = 3;
  const palette: Array<[string, string]> = [
    ['#7A5235', '#F3F0EA'],
    ['#141414', '#F3F0EA'],
    ['#E2DCD0', '#141414'],
    ['#F3F0EA', '#7A5235'],
  ];
  const art: Record<string, string> = {
    b: '<path d="M14 86V34l36-18 36 18v52M38 86V58h24v28M8 86h84"/>',
    o: '<rect x="18" y="18" width="64" height="64"/><path d="M18 42h64M42 18v64"/>',
    h: '<path d="M20 86V20h60v66M40 46h20M50 36v20M10 86h80"/>',
    c: '<path d="M20 38h46v22a20 20 0 0 1-20 20h-6a20 20 0 0 1-20-20zM66 44h6a8 8 0 0 1 0 16h-6M34 14c0 6 6 6 6 12M48 14c0 6 6 6 6 12"/>',
    f: '<path d="M30 12v30a8 8 0 0 0 16 0V12M38 42v46M66 12c-8 0-12 12-12 24s4 16 12 16v36"/>',
  };

  const hkCount = feats.filter(([pr]) => pr === 'hk').length;
  const posCount = feats.filter(([pr]) => pr === 'pos').length;

  const stage = $('stage');
  stage.innerHTML = Array.from({ length: N * COPIES }, (_, v) => {
    const i = v % N;
    const [pr, ti, ds, ic] = feats[i];
    const [bg, fg] = palette[(i + (pr === 'pos' ? 1 : 0)) % 4];
    const idxInPr = pr === 'hk' ? i + 1 : i - hkCount + 1;
    const totalInPr = pr === 'hk' ? hkCount : posCount;
    return `<div class="tape" data-v="${v}" style="--bg:${bg};--fg:${fg}"><div class="face sp"><span class="ic"><svg viewBox="0 0 100 100">${art[ic]}</svg></span><b>${ti}</b><small>${pr === 'hk' ? 'HK' : 'POS'}</small></div><div class="face cv"><span class="tp">Altsan ${pr === 'hk' ? 'Housekeeping' : 'POS'}</span><h3>${ti}</h3><div class="art"><svg viewBox="0 0 100 100">${art[ic]}</svg></div><p>${ds}</p><span class="bd">${String(idxInPr).padStart(2, '0')} / ${String(totalInPr).padStart(2, '0')}</span></div></div>`;
  }).join('');

  const tapes = [...stage.children] as HTMLElement[];
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;height:var(--H);visibility:hidden';
  $('included').appendChild(probe);

  let Hh = 300;
  let ws = 50;
  let d = 158;
  let gap = 10;
  let Uu = 390;
  let XS: number[] = [];
  const P = 1400;

  function measure() {
    Hh = probe.offsetHeight || 300;
    ws = (Hh * 142) / 840;
    d = (Hh * 474) / 900;
    gap = Hh * 0.035;
    Uu = Hh * (innerWidth < 768 ? 1.05 : 1.3);
    XS = [0];
    let acc = 0;
    for (let uu = 2; uu <= 3 * Uu + 2; uu += 2) {
      acc += 2 / (1 + Math.pow(uu / Uu, 1.6));
      XS.push(acc);
    }
    tapes.forEach((t) => {
      const sp = t.children[0] as HTMLElement;
      const cv = t.children[1] as HTMLElement;
      sp.style.width = `${ws}px`;
      sp.style.left = `${-ws / 2}px`;
      sp.style.transform = `translateZ(${d / 2}px)`;
      cv.style.width = `${d}px`;
      cv.style.left = `${-d / 2}px`;
      cv.style.transform = `rotateY(90deg) translateZ(${ws / 2}px)`;
    });
    const fl = $('floor');
    fl.style.top = `calc(50% + ${Hh * 0.47}px)`;
    fl.style.width = `${Math.min(innerWidth * 0.96, Hh * 3.6)}px`;
    fl.style.height = `${Hh * 0.26}px`;
    fl.style.marginTop = `${-Hh * 0.13}px`;
    const sr = $('shelf').getBoundingClientRect();
    const ir = $('included').getBoundingClientRect();
    const cyy = sr.top - ir.top + sr.height / 2;
    const ax = Math.min(innerWidth * 0.19, 250);
    $('aPrev').style.cssText = `left:calc(50% - ${ax}px - 22px);top:${cyy + Hh / 2 + 22}px`;
    $('aNext').style.cssText = `left:calc(50% + ${ax}px - 22px);top:${cyy + Hh / 2 + 22}px`;
  }

  const B = (r: number) => (Math.abs(r) < 1 ? (r + Math.sin(Math.PI * r) / Math.PI) / 2 : Math.sign(r) * 0.5);
  const F = (r: number) => r * (ws + gap) + (d - ws + 1.4 * gap) * B(r);
  const scl = (uu: number) => 1 / (1 + Math.pow(Math.abs(uu) / Uu, 1.6));
  const xsc = (uu: number) => {
    const a = Math.abs(uu) / 2;
    const i = Math.min(XS.length - 1, Math.floor(a));
    return Math.sign(uu) * XS[i];
  };

  let s = Math.min(5, N - 1) + N;
  let T = s;
  let drag: { x: number; T0: number; moved: boolean; wasMoved?: boolean } | null = null;
  let lastAct = -1;
  let tiltX = 0;
  let tiltY = 0;
  const lifts = new Float32Array(N * COPIES);
  let hoverV = -1;

  const rel = (v: number, ss_: number) => {
    let r = (((v - ss_) % (N * COPIES)) + N * COPIES) % (N * COPIES);
    if (r >= (N * COPIES) / 2) r -= N * COPIES;
    return r;
  };
  const step = (k: number) => {
    T = Math.round(T) + k;
  };
  $('aPrev').onclick = () => step(-1);
  $('aNext').onclick = () => step(1);

  const shelf = $('shelf');
  shelf.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, T0: T, moved: false };
  });
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 5) drag.moved = true;
    if (drag.moved) T = drag.T0 - dx / (ws + gap);
  });
  addEventListener('pointerup', () => {
    if (drag) {
      if (drag.moved) T = Math.round(T);
      const m = drag.moved;
      drag.wasMoved = m;
      setTimeout(() => {
        drag = null;
      }, 0);
    }
  });
  shelf.addEventListener('click', (e) => {
    if (drag && drag.wasMoved) return;
    if ((e.target as HTMLElement).closest('#playr')) {
      openSheet();
      return;
    }
    const t = (e.target as HTMLElement).closest('.tape') as HTMLElement | null;
    if (!t) return;
    const r = rel(Number(t.dataset.v), s);
    if (Math.abs(r) < 0.5 && Math.abs(T - s) < 0.45) openSheet();
    else T = Math.round(T + r);
  });
  $('cTi').style.cursor = 'pointer';
  $('cTi').addEventListener('click', () => openSheet());

  let wt: ReturnType<typeof setTimeout> | undefined;
  shelf.addEventListener(
    'wheel',
    (e) => {
      if (sheetOpen) return;
      const dl = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : 0;
      if (!dl) return;
      e.preventDefault();
      T += (dl / (ws + gap)) * 0.5;
      clearTimeout(wt);
      wt = setTimeout(() => {
        T = Math.round(T);
      }, 160);
    },
    { passive: false }
  );

  shelf.addEventListener('pointerover', (e) => {
    const t = (e.target as HTMLElement).closest('.tape') as HTMLElement | null;
    hoverV = t ? Number(t.dataset.v) : -1;
  });
  shelf.addEventListener('pointerleave', () => {
    hoverV = -1;
  });

  addEventListener('keydown', (e) => {
    if (sheetOpen) {
      if (e.key === 'Escape') closeSheet();
      return;
    }
    const r = $('included').getBoundingClientRect();
    if (r.top > innerHeight || r.bottom < 0) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'Enter' && document.activeElement === document.body) openSheet();
  });

  const tl = $('tline');
  const firstPosIdx = Math.max(0, feats.findIndex(([pr]) => pr === 'pos'));
  for (let i = 0; i < N; i++) {
    const x = (i / (N - 1)) * 100;
    const t = document.createElement('i');
    t.style.left = `${x}%`;
    if (i === 0 || i === firstPosIdx || i === N - 1) t.className = 'mj';
    tl.appendChild(t);
  }
  [
    ['Housekeeping', 0, 'left'],
    ['Restaurant POS', (firstPosIdx / Math.max(1, N - 1)) * 100, 'left'],
    [`${N} in all`, 100, 'right'],
  ].forEach(([lb, x, al]) => {
    const sp = document.createElement('span');
    sp.textContent = String(lb);
    sp.style.left = `${x}%`;
    if (al === 'right') sp.style.transform = 'translateX(-100%)';
    tl.appendChild(sp);
  });
  tl.addEventListener('click', (e) => {
    const r = tl.getBoundingClientRect();
    const i = Math.round(clamp((e.clientX - r.left) / r.width) * (N - 1));
    const curIdx = ((Math.round(s) % N) + N) % N;
    let dlt = i - curIdx;
    if (dlt > N / 2) dlt -= N;
    if (dlt < -N / 2) dlt += N;
    T = Math.round(T) + dlt;
  });

  let tdx = 0;
  const swap = (el: HTMLElement, txt: string, dir: number) => {
    if (reduce || !el.animate) {
      el.innerHTML = `<span>${txt}</span>`;
      return;
    }
    const old = [...el.children] as HTMLElement[];
    const n = document.createElement('span');
    n.textContent = txt;
    n.style.position = old.length ? 'absolute' : '';
    n.style.left = '0';
    n.style.right = '0';
    n.style.top = '0';
    el.appendChild(n);
    n.animate([{ transform: `translateY(${dir * 105}%)` }, { transform: 'none' }], {
      duration: 650,
      easing: 'cubic-bezier(.2,.8,.2,1)',
      fill: 'both',
    });
    old.forEach((o) => {
      const curTf = getComputedStyle(o).transform;
      const a = o.animate(
        [{ transform: curTf === 'none' ? 'none' : curTf }, { transform: `translateY(${-dir * 105}%)` }],
        { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' }
      );
      a.onfinish = () => {
        o.remove();
        n.style.position = '';
      };
    });
  };
  measure();
  addEventListener('resize', measure);

  let shelfVis = false;
  let footerVis = false;
  let shelfTop = 0;
  let shelfHeight = 420;
  let shelfWidth = innerWidth;
  const updateShelfRect = () => {
    const r = shelf.getBoundingClientRect();
    shelfTop = r.top;
    shelfHeight = r.height;
    shelfWidth = r.width;
  };
  new IntersectionObserver((es) => {
    shelfVis = es[0].isIntersecting;
    if (shelfVis) updateShelfRect();
  }).observe($('included'));
  new IntersectionObserver((es) => {
    footerVis = es[0].isIntersecting;
  }).observe(document.querySelector('footer')!);
  addEventListener('scroll', () => {
    if (shelfVis) updateShelfRect();
  }, { passive: true });
  addEventListener('resize', updateShelfRect, { passive: true });

  function shelfFrame(dt: number) {
    const k = drag && drag.moved ? 18 : 5.2;
    s = reduce ? T : s + (T - s) * (1 - Math.exp(-k * dt));
    if (Math.abs(s - T) < 0.0005) s = T;
    if (s > 4 * N + N && T > 4 * N + N) {
      s -= N;
      T -= N;
    }
    if (s < N && T < N) {
      s += N;
      T += N;
    }
    const settled = Math.abs(T - s) < 0.3 && !sheetOpen;
    const cxs = innerWidth / 2;
    const cys = shelfTop + shelfHeight / 2;
    const onCover = settled && Math.abs(mx - cxs) < 0.55 * d && Math.abs(my - cys) < 0.55 * Hh;
    const ty = onCover ? ((mx - cxs) / (0.55 * d)) * 8 : ((mx - cxs) / innerWidth) * 4;
    const tx = onCover ? (-(my - cys) / (Hh / 2)) * 5 : 0;
    const ke = reduce ? 1 : 1 - Math.exp(-7 * dt);
    tiltY += (ty - tiltY) * ke;
    tiltX += (tx - tiltX) * ke;

    for (let v = 0; v < tapes.length; v++) {
      const t = tapes[v];
      const r = rel(v, s);
      const o = ss(Math.max(0, 1 - Math.abs(r)));
      const uu = F(r);
      if (Math.abs(uu) > Uu * 1.95) {
        t.style.visibility = 'hidden';
        continue;
      }
      t.style.visibility = 'visible';
      const lt = hoverV === v && Math.abs(r) > 0.5 ? 1 : 0;
      lifts[v] += (lt - lifts[v]) * (reduce ? 1 : 1 - Math.exp(-12 * dt));
      const sc = scl(uu);
      const kk = 1 / sc;
      const z = P * (1 - kk) + o * Hh * 0.1;
      const x = xsc(uu) * kk;
      const y = (Hh * 0.5 * (1 - sc) * 0.42 + o * Hh * 0.012 - lifts[v] * Hh * 0.05) * kk;
      const ry = Math.sign(uu) * Math.min(1, Math.abs(uu) / Uu) * 26 * (1 - o) - 90 * o + tiltY * o;
      const rx = tiltX * o;
      t.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,${z.toFixed(2)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      t.style.zIndex = String(Math.round(3000 + z));
      (t.children[0] as HTMLElement).style.setProperty('--shade', String(Math.min(0.6, o * 0.55 + (1 - sc) * 0.32)));
      (t.children[1] as HTMLElement).style.setProperty('--shade', String((1 - o) * 0.82));
    }

    const act = ((Math.round(s) % N) + N) % N;
    if (act !== lastAct) {
      const dir = lastAct < 0 ? 1 : Math.sign(T - s) || 1;
      lastAct = act;
      const [pr, ti] = feats[act];
      const idxInPr = pr === 'hk' ? act + 1 : act - hkCount + 1;
      const totalInPr = pr === 'hk' ? hkCount : posCount;
      swap($('cTi'), ti, dir);
      swap($('cSu'), pr === 'hk' ? 'Altsan Housekeeping' : 'Altsan POS · restaurants', dir);
      swap(
        $('cYr'),
        `${String(idxInPr).padStart(2, '0')} of ${String(totalInPr).padStart(2, '0')} — ${pr === 'hk' ? 'for buildings' : 'for restaurants'}`,
        dir
      );
    }
    const want = ((((s % N) + N) % N) / Math.max(1, N - 1)) * 100;
    tdx += (Math.min(100, want) - tdx) * (reduce || Math.abs(want - tdx) > 40 ? 1 : 1 - Math.exp(-14 * dt));
    $('tdot').style.left = `${tdx}%`;

    const pl = $('playr');
    const sc2 = sheetOpen ? 0 : ss(Math.max(0, 1 - Math.abs(T - s) * 3));
    pl.style.left = `${shelfWidth / 2 - d / 2 - 6}px`;
    pl.style.top = `${shelfHeight / 2 + 0.36 * Hh}px`;
    pl.style.transform = `scale(${sc2})`;
    return onCover;
  }

  /* ===== detail sheet with ink bleed ===== */
  const sheet = $('sheet');
  let sheetOpen = false;
  let sheetAnim: Animation | null = null;
  let lastTrigger: HTMLElement | null = null;
  const blotSpec = [
    [150, 330, 0],
    [340, 600, 120],
    [250, 120, 220],
    [90, 760, 300],
    [400, 250, 360],
    [260, 860, 420],
    [230, 470, 180],
  ];
  $('blots').innerHTML = blotSpec.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0"/>`).join('');
  const coverEl = () => tapes[((Math.round(T) % tapes.length) + tapes.length) % tapes.length].children[1] as HTMLElement;

  function openSheet() {
    if (sheetOpen) return;
    lastTrigger = document.activeElement as HTMLElement | null;
    T = Math.round(T);
    const i = ((Math.round(T) % N) + N) % N;
    const [pr, ti, ds, ic] = feats[i];
    const [bg, fg] = palette[(i + (pr === 'pos' ? 1 : 0)) % 4];
    const idxInPr = pr === 'hk' ? i + 1 : i - hkCount + 1;
    const totalInPr = pr === 'hk' ? hkCount : posCount;

    $('sSu').textContent = pr === 'hk' ? 'Altsan Housekeeping · for buildings' : 'Altsan POS · for restaurants';
    $('sTi').textContent = ti;
    $('sMe').textContent = `${String(idxInPr).padStart(2, '0')} / ${String(totalInPr).padStart(2, '0')}  ·  Included as standard`;
    $('sSy').textContent = ds;
    $('sCr').textContent = pr === 'hk' ? 'Part of every Altsan Housekeeping contract.' : 'Part of every Altsan POS plan.';
    $('sGo').textContent = pr === 'hk' ? 'Ask about housekeeping' : 'Book a POS demo';

    $('pArt').innerHTML = `<rect width="474" height="900" fill="${bg}"/><text x="40" y="78" fill="${fg}" font-family="Inter Tight, Arial" font-size="18" font-weight="600" letter-spacing="3">ALTSAN ${pr === 'hk' ? 'HOUSEKEEPING' : 'POS'}</text><text x="40" y="190" fill="${fg}" font-family="Newsreader, Georgia, serif" font-size="74" letter-spacing="-2">${ti.split(' ').slice(0, 2).join(' ')}</text><text x="40" y="270" fill="${fg}" font-family="Newsreader, Georgia, serif" font-size="74" letter-spacing="-2">${ti.split(' ').slice(2).join(' ')}</text><g transform="translate(77 330) scale(3.2)" fill="none" stroke="${fg}" stroke-width=".9">${art[ic]}</g><rect x="40" y="820" width="110" height="34" fill="none" stroke="${fg}"/><text x="56" y="843" fill="${fg}" font-family="Inter Tight, Arial" font-size="15" font-weight="600" letter-spacing="3">${String(idxInPr).padStart(2, '0')} / ${String(totalInPr).padStart(2, '0')}</text>`;

    const circles = [...$('blots').children];
    circles.forEach((c) => c.setAttribute('r', reduce ? '720' : '0'));
    const r = coverEl().getBoundingClientRect();
    sheet.classList.add('show');
    sheetOpen = true;
    H.style.overflow = 'hidden';
    sheet.scrollTop = 0;

    const from = `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 3px)`;
    if (!reduce && sheet.animate) {
      sheetAnim = sheet.animate(
        [{ clipPath: from }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }],
        { duration: 1050, easing: 'cubic-bezier(.76,0,.18,1)', fill: 'both' }
      );
    }
    [...sheet.querySelectorAll<HTMLElement>('.l .m>*')].forEach((el, k) => {
      if (el.animate && !reduce) {
        el.animate([{ transform: 'translateY(110%)' }, { transform: 'none' }], {
          duration: 900,
          delay: 620 + k * 75,
          easing: 'cubic-bezier(.2,.8,.2,1)',
          fill: 'both',
        });
      } else {
        el.style.transform = 'none';
      }
    });
    if (!reduce) {
      const t0 = performance.now() + 520;
      const grow = (now: number) => {
        if (!sheetOpen) return;
        let doneAll = true;
        circles.forEach((c, k) => {
          const q = clamp((now - t0 - blotSpec[k][2]) / 1250);
          if (q < 1) doneAll = false;
          c.setAttribute('r', (720 * (1 - Math.pow(1 - q, 3))).toFixed(1));
        });
        if (!doneAll) requestAnimationFrame(grow);
      };
      requestAnimationFrame(grow);
    }
    $('sX').focus();
  }

  function closeSheet() {
    if (!sheetOpen) return;
    const end = () => {
      sheet.classList.remove('show');
      sheetOpen = false;
      H.style.overflow = '';
      if (sheetAnim) sheetAnim.cancel();
      sheet.querySelectorAll<HTMLElement>('.l .m>*').forEach((el) => el.getAnimations?.().forEach((a) => a.cancel()));
      lastTrigger?.focus?.();
    };
    if (reduce || !sheet.animate) return end();
    const r = coverEl().getBoundingClientRect();
    const a = sheet.animate(
      [
        { clipPath: 'inset(0px 0px 0px 0px round 0px)' },
        { clipPath: `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 3px)` },
      ],
      { duration: 850, easing: 'cubic-bezier(.76,0,.18,1)', fill: 'both' }
    );
    a.onfinish = () => {
      end();
      a.cancel();
    };
  }

  $('sX').addEventListener('click', closeSheet);
  $('sGo').addEventListener('click', () => {
    const isPos = $('sSu').textContent?.includes('POS') ?? false;
    ($((isPos ? 'w-pos' : 'w-clean')) as HTMLInputElement).checked = true;
    updOrg();
    sheet.classList.remove('show');
    sheetOpen = false;
    H.style.overflow = '';
    if (sheetAnim) sheetAnim.cancel();
  });

  /* ===== form ===== */
  const updOrg = () => {
    const posChecked = ($('w-pos') as HTMLInputElement).checked;
    $('orgL').firstChild!.textContent = posChecked ? 'Restaurant name' : 'Society or organisation';
  };
  document.querySelectorAll('input[name=want]').forEach((r) => r.addEventListener('change', updOrg));

  const tsEl = $('form_ts') as HTMLInputElement;
  if (tsEl) tsEl.value = String(Date.now());

  const contactEmail = $('contact').dataset.contactEmail || 'inquiries@altsan.com';
  const formEl = $('form') as HTMLFormElement;
  formEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sent = $('sent');
    const submitBtn = $('f-submit') as HTMLButtonElement;
    sent.classList.remove('err');

    const want = (document.querySelector('input[name="want"]:checked') as HTMLInputElement)?.value || 'Housekeeping';
    const name = ($('f-name') as HTMLInputElement).value.trim();
    const phone = ($('f-phone') as HTMLInputElement).value.trim();
    const organisation = ($('f-org') as HTMLInputElement).value.trim();
    const city = ($('f-city') as HTMLInputElement).value.trim();
    const message = ($('f-msg') as HTMLTextAreaElement).value.trim();
    const hp = ($('b_website_hp') as HTMLInputElement).value;

    if (!name || !phone) {
      sent.textContent = 'Please enter your name and phone number.';
      sent.classList.add('err');
      return;
    }

    submitBtn.disabled = true;
    sent.textContent = 'Sending...';

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          organisation,
          city,
          product: want,
          message,
          b_website_hp: hp,
          form_ts: Number(tsEl?.value || Date.now()),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        sent.textContent = 'Thank you. We received your details and will call you back.';
        formEl.reset();
        if (tsEl) tsEl.value = String(Date.now());
        updOrg();
      } else {
        sent.classList.add('err');
        sent.textContent =
          data?.message ||
          `We could not submit the form right now. Please write to ${contactEmail}.`;
      }
    } catch {
      sent.classList.add('err');
      sent.textContent = `We could not submit the form right now. Please write to ${contactEmail}.`;
    } finally {
      submitBtn.disabled = false;
    }
  });

  /* ===== cursor & main loop ===== */
  const cur = $('cur');
  const curL = $('curL');
  let mx = innerWidth / 2;
  let my = innerHeight / 2;
  let cx = mx;
  let cy = my;
  let curEl: EventTarget | null = null;
  addEventListener(
    'pointermove',
    (e) => {
      mx = e.clientX;
      my = e.clientY;
      curEl = e.target;
    },
    { passive: true }
  );

  // Initialize shelf once so captions & initial geometry are ready before scroll
  shelfFrame(0.016);

  let last = performance.now();
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (T1) T1.draw(now);
    if (T2) T2.draw(now);
    const onCover = shelfVis || Math.abs(T - s) >= 0.0005 ? shelfFrame(dt) : false;
    if (rulX !== rulT) {
      rulX += (rulT - rulX) * (reduce ? 1 : 1 - Math.exp(-5 * dt));
      if (Math.abs(rulX - rulT) < 0.5) rulX = rulT;
      $('rulDot').style.left = `${((rulX - 360) / 960) * 100}%`;
    }
    if (footerVis) {
      const bm = $('bigm');
      const br = bm.getBoundingClientRect();
      bm.style.setProperty('--p', String(reduce ? 1 : clamp((innerHeight - br.top) / (br.height * 1.2))));
    }
    if (fine) {
      const kk = 1 - Math.exp(-16 * dt);
      cx += (mx - cx) * kk;
      cy += (my - cy) * kk;
      cur.style.transform = `translate3d(${cx}px,${cy}px,0)`;
      const el = (document.elementFromPoint(mx, my) || curEl) as HTMLElement | null;
      const inSheet = sheetOpen;
      const btn = el?.closest?.('a,button,input,textarea,label,.tline');
      const tape = el?.closest?.('.tape');
      const inHero = el?.closest?.('#top,#band') && !btn;
      let mode = '';
      if (!inSheet && onCover && tape) mode = 'open';
      else if (!inSheet && tape) mode = 'spine';
      else if (inHero) mode = 'open';
      else if (btn) mode = 'btn';
      cur.className = mode;
      curL.textContent = inHero ? 'Tear' : 'Open';
      const dark = el?.closest?.('[data-nav=dk],[data-nav=cb]') && !inSheet;
      cur.style.setProperty('--cc', dark && !inHero ? '#F3F0EA' : '#141414');
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

