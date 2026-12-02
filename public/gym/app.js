/* Gym Trainer — entrena con la biblioteca de MUSCLEPRO.
   Todo se guarda en el navegador (localStorage). Sin servidor. */
(() => {
  'use strict';

  // ── Datos base ────────────────────────────────────────────────
  const EX = window.EJERCICIOS || [];
  const BY_ID = Object.fromEntries(EX.map(e => [e.id, e]));
  const MUSC = window.MUSCULOS || {};
  const BASE = window.MEDIA_BASE || '';
  const img = id => `${BASE}${id}.jpg`;
  const vid = id => `${BASE}${id}.mp4`;
  const MUSC_ORDER = ['chest', 'upper-back', 'deltoids', 'biceps', 'triceps', 'forearm', 'trapezius', 'quadriceps',
    'hamstring', 'gluteal', 'calves', 'adductors', 'abs', 'obliques', 'lower-back', 'neck'];
  const EQUIPOS = [...new Set(EX.map(e => e.equipo))].sort((a, b) => a.localeCompare(b, 'es'));
  const NIVELES = ['Básico', 'Intermedio', 'Avanzado'];

  const PLANTILLAS = [
    { nombre: 'Full body en máquinas', desc: 'Ideal para empezar: todo el cuerpo, guiado y seguro.', items: [
      ['prensa-de-piernas', 3, 12, 90], ['press-de-pecho-en-maquina', 3, 12, 90], ['jalon-al-pecho-en-polea', 3, 12, 90],
      ['press-militar-en-maquina', 3, 12, 75], ['curl-femoral-tumbado-maquina', 3, 12, 75], ['remo-sentado-en-maquina', 3, 12, 75],
      ['plancha-abdominal', 3, 30, 45]] },
    { nombre: 'Empuje (pecho, hombro, tríceps)', desc: 'Día A de una rutina Empuje / Tirón / Pierna.', items: [
      ['press-de-banca-con-barra', 4, 8, 120], ['press-inclinado-con-mancuernas', 3, 10, 90], ['press-militar-con-mancuernas', 3, 10, 90],
      ['elevaciones-laterales', 3, 15, 60], ['cruce-de-poleas', 3, 12, 60], ['jalon-de-triceps-en-polea', 3, 12, 60],
      ['extension-de-triceps-sobre-la-cabeza', 3, 12, 60]] },
    { nombre: 'Tirón (espalda, bíceps)', desc: 'Día B de una rutina Empuje / Tirón / Pierna.', items: [
      ['jalon-al-pecho-en-polea', 4, 10, 90], ['remo-con-barra', 4, 8, 120], ['remo-sentado-en-polea', 3, 12, 90],
      ['remo-con-mancuerna-a-una-mano', 3, 10, 75], ['face-pull-en-polea', 3, 15, 60], ['curl-de-biceps-con-barra-z', 3, 10, 60],
      ['curl-martillo-con-mancuerna', 3, 12, 60]] },
    { nombre: 'Pierna completa', desc: 'Día C: cuádriceps, isquios, glúteos y gemelos.', items: [
      ['sentadilla-con-barra-en-smith', 4, 8, 120], ['prensa-de-piernas', 3, 12, 90], ['peso-muerto-rumano-con-mancuernas', 3, 10, 90],
      ['extension-de-cuadriceps', 3, 12, 60], ['curl-femoral-tumbado-maquina', 3, 12, 60], ['hip-thrust-con-barra', 3, 10, 90],
      ['elevacion-de-talones-en-prensa', 4, 15, 45]] },
    { nombre: 'Glúteo y pierna', desc: 'Énfasis en glúteos con máquinas y poleas.', items: [
      ['hip-thrust-en-maquina', 4, 10, 90], ['sentadilla-bulgara-con-mancuernas', 3, 10, 90], ['peso-muerto-rumano-con-mancuernas', 3, 10, 90],
      ['patada-de-gluteo-en-polea', 3, 12, 60], ['abductores-en-maquina', 3, 15, 60], ['puente-de-gluteo', 3, 15, 45]] },
    { nombre: 'Core', desc: 'Abdomen y zona media en 20 minutos.', items: [
      ['plancha-abdominal', 3, 40, 45], ['crunch-abdominal-en-polea', 3, 15, 45], ['elevacion-de-rodillas-colgado', 3, 12, 60],
      ['press-pallof', 3, 12, 45], ['giro-ruso', 3, 20, 45], ['superman', 3, 15, 45]] },
  ].map((p, i) => ({ id: 'tpl' + i, nombre: p.nombre, desc: p.desc,
    items: p.items.filter(([id]) => BY_ID[id]).map(([exId, series, reps, descanso]) => ({ exId, series, reps, descanso })) }));

  // ── Estado persistente ────────────────────────────────────────
  const KEY = 'mp_gym_v1';
  const blank = () => ({ rutinas: [], sesiones: [], activa: null, favs: [], rest: null, ajustes: { descanso: 90, sonido: true } });
  let S;
  try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = blank(); }
  S.ajustes = Object.assign(blank().ajustes, S.ajustes);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('No se pudo guardar'); } };

  // ── Estado de interfaz ────────────────────────────────────────
  const ui = {
    tab: 'biblioteca',
    lib: { q: '', musc: '', equipo: '', nivel: '', favs: false },
    pick: null,          // { target: 'rutina'|'sesion', id, nombre }
    editing: null,       // id de rutina en edición
    openEx: 0,           // índice del ejercicio abierto en la sesión
    progEx: '',          // ejercicio elegido en Progreso
  };
  try { Object.assign(ui.lib, JSON.parse(localStorage.getItem(KEY + '_lib') || '{}')); } catch (e) {}

  // ── Utilidades ────────────────────────────────────────────────
  const $ = s => document.querySelector(s);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const mName = m => MUSC[m] || m;
  const fmtClock = sec => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
  const fmtKg = n => Math.round(n).toLocaleString('es-CL') + ' kg';
  const fmtDate = t => new Date(t).toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' });
  const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
  const e1rm = (kg, reps) => kg > 0 && reps > 0 ? kg * (1 + Math.min(reps, 15) / 30) : 0;
  const isTimed = id => /plancha/.test(id); // en planchas las "reps" son segundos
  const repsLbl = id => isTimed(id) ? 'seg' : 'reps';
  const searchIndex = new Map(EX.map(e => [e.id, norm([e.nombre, e.equipo, e.nivel, mName(e.musculo), ...(e.secundarios || []).map(mName)].join(' '))]));

  let toastT;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 2200);
  }

  const ICON = {
    heart: '<svg viewBox="0 0 24 24"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="m18 15-6-6-6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>',
  };

  // ── Historial por ejercicio ──────────────────────────────────
  function lastSetsFor(exId) {
    for (let i = S.sesiones.length - 1; i >= 0; i--) {
      const e = S.sesiones[i].ejercicios.find(x => x.exId === exId && x.sets.some(s => s.done));
      if (e) return e.sets.filter(s => s.done);
    }
    return null;
  }
  function bestFor(exId, sesiones = S.sesiones) {
    let best = { e1rm: 0, kg: 0, reps: 0 };
    sesiones.forEach(s => s.ejercicios.forEach(e => { if (e.exId !== exId) return;
      e.sets.forEach(st => { if (!st.done) return; const kg = num(st.kg), r = num(st.reps), v = e1rm(kg, r);
        if (v > best.e1rm || (!best.e1rm && !v && r > best.reps)) best = { e1rm: v, kg, reps: r }; }); }));
    return best;
  }

  // ── Render principal ─────────────────────────────────────────
  function render() {
    document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === ui.tab));
    $('#liveDot').classList.toggle('hidden', !S.activa);
    const views = { biblioteca: viewBiblioteca, rutinas: viewRutinas, entrenar: viewEntrenar, progreso: viewProgreso };
    const { title, actions = '', html } = views[ui.tab]();
    $('#title').textContent = title;
    $('#topActions').innerHTML = actions;
    $('#view').innerHTML = html;
    if (ui.tab === 'progreso') drawCharts();
  }

  // ── Biblioteca ───────────────────────────────────────────────
  function filtered() {
    const { q, musc, equipo, nivel, favs } = ui.lib;
    const terms = norm(q).split(/\s+/).filter(Boolean);
    return EX.filter(e =>
      (!musc || e.musculo === musc || (musc === 'upper-back' && e.musculo === 'lower-back')) &&
      (!equipo || e.equipo === equipo) && (!nivel || e.nivel === nivel) &&
      (!favs || S.favs.includes(e.id)) &&
      terms.every(t => searchIndex.get(e.id).includes(t)));
  }

  function viewBiblioteca() {
    const list = filtered();
    const { q, musc, equipo, nivel, favs } = ui.lib;
    const present = MUSC_ORDER.filter(m => EX.some(e => e.musculo === m) && m !== 'lower-back');
    let banner = '';
    let added = {};
    if (ui.pick) {
      const target = ui.pick.target === 'rutina' ? S.rutinas.find(r => r.id === ui.pick.id) : S.activa;
      (target ? (target.items || target.ejercicios) : []).forEach(it => { added[it.exId] = (added[it.exId] || 0) + 1; });
      banner = `<div class="panel row" style="margin-bottom:12px;border-color:var(--accent)">
        <div class="grow" style="flex:1"><b>Toca para añadir</b><div class="small-txt muted">a «${esc(ui.pick.nombre)}» · ${Object.values(added).reduce((a, b) => a + b, 0)} ejercicios</div></div>
        <button class="btn small" data-act="pick-done">Listo</button></div>`;
    }
    const html = `${banner}
      <input class="search" type="search" placeholder="Buscar ejercicio, máquina o músculo…" value="${esc(q)}" data-lib="q" autocomplete="off" />
      <div class="chips">
        <button class="chip ${!musc ? 'active' : ''}" data-act="musc" data-v="">Todos</button>
        ${present.map(m => `<button class="chip ${musc === m ? 'active' : ''}" data-act="musc" data-v="${m}">${esc(mName(m))}</button>`).join('')}
      </div>
      <div class="filters">
        <select class="sel" data-lib="equipo"><option value="">Todo el equipo</option>${EQUIPOS.map(x => `<option ${equipo === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
        <select class="sel" data-lib="nivel"><option value="">Todos los niveles</option>${NIVELES.map(x => `<option ${nivel === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
        <button class="icon-btn ${favs ? 'on' : ''}" data-act="lib-favs" aria-label="Solo favoritos" title="Solo favoritos">${ICON.heart}</button>
      </div>
      <div class="count">${list.length} ejercicio${list.length === 1 ? '' : 's'}</div>
      ${list.length ? `<div class="grid">${list.map(e => cardHTML(e, added[e.id])).join('')}</div>`
        : `<div class="empty"><h3>Sin resultados</h3>Prueba con otro filtro o búsqueda.</div>`}
      <p class="credit">Videos y técnica: <a href="https://musclepro.cl/biblioteca/" target="_blank" rel="noopener">Biblioteca MUSCLEPRO</a></p>`;
    return { title: ui.pick ? 'Añadir ejercicios' : 'Biblioteca', html };
  }

  function cardHTML(e, addedCount) {
    const fav = S.favs.includes(e.id);
    return `<button class="card" data-act="${ui.pick ? 'pick' : 'detail'}" data-id="${e.id}">
      <div class="thumb"><img loading="lazy" src="${img(e.id)}" alt="" />
        <span class="badge lv-${esc(e.nivel)}">${esc(e.nivel)}</span>
        ${addedCount ? `<span class="badge" style="left:auto;right:8px;top:8px;position:absolute;background:var(--ok);color:#05210f">✓ ${addedCount}</span>` : fav ? '<span class="fav">♥</span>' : ''}
        ${ui.pick ? '' : '<span class="play"></span>'}
      </div>
      <div class="card-body"><p class="card-title">${esc(e.nombre)}</p><div class="card-meta">${esc(mName(e.musculo))} · ${esc(e.equipo)}</div></div>
    </button>`;
  }

  function exerciseInfoHTML(e, autoplay = true) {
    return `<div class="video-wrap"><video src="${vid(e.id)}" poster="${img(e.id)}" ${autoplay ? 'autoplay' : ''} muted loop playsinline controls preload="metadata"></video></div>
      <div><span class="tag main">${esc(mName(e.musculo))}</span>${(e.secundarios || []).map(m => `<span class="tag">${esc(mName(m))}</span>`).join('')}</div>
      ${e.tecnica?.length ? `<div class="section-title" style="margin-top:10px">Técnica</div><ul class="tips">${e.tecnica.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      ${e.error ? `<div class="warn-box"><b>Error común:</b> ${esc(e.error)}</div>` : ''}`;
  }

  function openDetail(id) {
    const e = BY_ID[id]; if (!e) return;
    const fav = S.favs.includes(id);
    const best = bestFor(id);
    openSheet(`
      <div class="row" style="align-items:flex-start"><div style="flex:1"><h2>${esc(e.nombre)}</h2>
        <div class="muted small-txt">${esc(e.equipo)} · <span class="badge lv-${esc(e.nivel)}" style="background:var(--surface-2)">${esc(e.nivel)}</span></div></div>
        <button class="icon-btn ${fav ? 'on' : ''}" data-act="fav" data-id="${id}" aria-label="Favorito">${ICON.heart}</button></div>
      <div style="height:12px"></div>
      ${exerciseInfoHTML(e)}
      ${best.e1rm || best.reps ? `<div class="panel small-txt" style="margin-bottom:10px">Tu mejor serie: <b>${best.kg ? best.kg + ' kg × ' : ''}${best.reps} ${repsLbl(id)}</b>${best.e1rm ? ` · 1RM estimado <b>${Math.round(best.e1rm)} kg</b>` : ''}</div>` : ''}
      <div class="stack">
        ${S.activa ? `<button class="btn block" data-act="add-to-session" data-id="${id}">${ICON.plus.replace('<svg', '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5"')} Añadir al entrenamiento</button>` : ''}
        <button class="btn block ${S.activa ? 'ghost' : ''}" data-act="add-to-routine-menu" data-id="${id}">Añadir a una rutina</button>
        ${!S.activa ? `<button class="btn block ghost" data-act="quick-start" data-id="${id}">Entrenar solo este ejercicio</button>` : ''}
      </div>`);
  }

  // ── Rutinas ──────────────────────────────────────────────────
  function routineSummary(r) {
    const sets = r.items.reduce((a, it) => a + num(it.series), 0);
    const mins = Math.round(r.items.reduce((a, it) => a + num(it.series) * (45 + num(it.descanso)), 0) / 60);
    const muscles = [...new Set(r.items.map(it => BY_ID[it.exId]?.musculo).filter(Boolean))].map(mName).slice(0, 4).join(', ');
    return `${r.items.length} ejercicios · ${sets} series · ~${mins} min${muscles ? ' · ' + muscles : ''}`;
  }
  function routineCard(r, tpl) {
    return `<div class="routine">
      <h3>${esc(r.nombre)}</h3>
      <div class="small-txt muted">${tpl ? esc(r.desc) + '<br>' : ''}${routineSummary(r)}</div>
      <div class="thumbs">${r.items.slice(0, 8).map(it => `<img loading="lazy" src="${img(it.exId)}" alt="" />`).join('')}</div>
      <div class="row">
        <button class="btn small" data-act="start" data-id="${r.id}" ${r.items.length ? '' : 'disabled'}>▶ Entrenar</button>
        ${tpl ? `<button class="btn small ghost" data-act="copy-tpl" data-id="${r.id}">Copiar y editar</button>`
              : `<button class="btn small ghost" data-act="edit" data-id="${r.id}">Editar</button>`}
      </div></div>`;
  }

  function viewRutinas() {
    if (ui.editing) return viewEditor();
    const mine = S.rutinas;
    const html = `
      <button class="btn block" data-act="new-routine">${ICON.plus.replace('<svg', '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5"')} Crear rutina</button>
      <div class="section-title">Mis rutinas</div>
      ${mine.length ? `<div class="list">${mine.map(r => routineCard(r)).join('')}</div>`
        : `<div class="empty" style="padding:20px"><h3>Aún no tienes rutinas</h3>Crea una con las máquinas de la biblioteca o copia una plantilla.</div>`}
      <div class="section-title">Plantillas</div>
      <div class="list">${PLANTILLAS.map(r => routineCard(r, true)).join('')}</div>`;
    return { title: 'Rutinas', html };
  }

  function viewEditor() {
    const r = S.rutinas.find(x => x.id === ui.editing);
    if (!r) { ui.editing = null; return viewRutinas(); }
    const html = `
      <input class="text-in" value="${esc(r.nombre)}" data-rfield="nombre" placeholder="Nombre de la rutina" />
      <div class="small-txt muted" style="margin:8px 2px 4px">${routineSummary(r)}</div>
      <div class="list" style="margin-top:12px">
        ${r.items.map((it, i) => { const e = BY_ID[it.exId]; if (!e) return ''; return `
          <div class="edit-item">
            <div class="top"><img src="${img(e.id)}" alt="" loading="lazy" />
              <div style="flex:1;min-width:0"><div style="font-weight:700">${esc(e.nombre)}</div><div class="small-txt muted">${esc(mName(e.musculo))} · ${esc(e.equipo)}</div></div>
              <button class="icon-btn" data-act="mv" data-i="${i}" data-d="-1" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>${ICON.up}</button>
              <button class="icon-btn" data-act="mv" data-i="${i}" data-d="1" aria-label="Bajar" ${i === r.items.length - 1 ? 'disabled' : ''}>${ICON.down}</button>
              <button class="icon-btn" data-act="rm-item" data-i="${i}" aria-label="Quitar">${ICON.x}</button>
            </div>
            <div class="params">
              <div><label>Series</label><input class="num" type="number" inputmode="numeric" min="1" value="${esc(it.series)}" data-ifield="series" data-i="${i}" /></div>
              <div><label>${isTimed(e.id) ? 'Segundos' : 'Reps'}</label><input class="num" type="number" inputmode="numeric" min="1" value="${esc(it.reps)}" data-ifield="reps" data-i="${i}" /></div>
              <div><label>Descanso (s)</label><input class="num" type="number" inputmode="numeric" min="0" step="15" value="${esc(it.descanso)}" data-ifield="descanso" data-i="${i}" /></div>
            </div>
          </div>`; }).join('')}
      </div>
      <div class="stack" style="margin-top:14px">
        <button class="btn block ghost" data-act="pick-for-routine">${ICON.plus.replace('<svg', '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5"')} Añadir ejercicios</button>
        <button class="btn block" data-act="start" data-id="${r.id}" ${r.items.length ? '' : 'disabled'}>▶ Entrenar esta rutina</button>
        <button class="btn block danger" data-act="del-routine">Eliminar rutina</button>
      </div>`;
    return { title: 'Editar rutina', actions: `<button class="btn small ghost" data-act="close-editor">Listo</button>`, html };
  }

  // ── Sesión de entrenamiento ──────────────────────────────────
  function makeSession(nombre, items, rutinaId = null) {
    return { id: uid(), rutinaId, nombre, inicio: Date.now(), fin: null,
      ejercicios: items.map(it => exEntry(it.exId, it.series, it.reps, it.descanso)) };
  }
  function exEntry(exId, series = 3, reps = 10, descanso = S.ajustes.descanso) {
    const prev = lastSetsFor(exId) || [];
    const n = Math.max(1, num(series) || 3);
    return { exId, descanso: num(descanso) || S.ajustes.descanso, objetivo: num(reps) || 10,
      sets: Array.from({ length: n }, (_, i) => ({ kg: '', reps: '', done: false,
        pkg: prev[i]?.kg ?? prev[prev.length - 1]?.kg ?? '', preps: prev[i]?.reps ?? '' })) };
  }
  function startSession(sess) {
    if (S.activa && !confirm('Ya tienes un entrenamiento en curso. ¿Descartarlo y empezar otro?')) return;
    S.activa = sess; S.rest = null; ui.openEx = 0; ui.tab = 'entrenar'; ui.editing = null; ui.pick = null;
    save(); closeSheet(); render(); keepAwake(true); window.scrollTo(0, 0);
  }
  function sessionStats(s) {
    let sets = 0, vol = 0, total = 0;
    s.ejercicios.forEach(e => e.sets.forEach(st => { total++; if (st.done) { sets++; vol += num(st.kg) * num(st.reps); } }));
    return { sets, vol, total };
  }

  function viewEntrenar() {
    const s = S.activa;
    if (!s) {
      const all = [...S.rutinas, ...PLANTILLAS];
      const html = `
        <div class="empty" style="padding:18px 8px 8px"><h3>¿Qué entrenamos hoy?</h3>Elige una rutina o empieza libre y ve añadiendo máquinas.</div>
        <button class="btn block" data-act="free-start">${ICON.plus.replace('<svg', '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5"')} Entrenamiento libre</button>
        <div class="section-title">Empezar desde una rutina</div>
        <div class="list">${all.map(r => `<button class="item" data-act="start" data-id="${r.id}">
          <img src="${img(r.items[0]?.exId)}" alt="" loading="lazy" />
          <div class="grow"><div class="t">${esc(r.nombre)}</div><div class="s">${routineSummary(r)}</div></div><span class="muted">▶</span></button>`).join('')}</div>`;
      return { title: 'Entrenar', html };
    }
    const st = sessionStats(s);
    const html = `
      <div class="wo-head"><div style="flex:1;min-width:0"><div class="small-txt muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.nombre)}</div>
        <div class="clock" id="clock">${fmtClock((Date.now() - s.inicio) / 1000)}</div></div>
        <button class="btn" data-act="finish">Terminar</button></div>
      <div class="stats3">
        <div class="stat"><b>${st.sets}/${st.total}</b><span>Series</span></div>
        <div class="stat"><b>${Math.round(st.vol).toLocaleString('es-CL')}</b><span>kg volumen</span></div>
        <div class="stat"><b>${s.ejercicios.filter(e => e.sets.length && e.sets.every(x => x.done)).length}/${s.ejercicios.length}</b><span>Ejercicios</span></div>
      </div>
      ${s.ejercicios.map((e, i) => woExHTML(e, i)).join('')}
      <div class="stack" style="margin-top:14px">
        <button class="btn block ghost" data-act="pick-for-session">${ICON.plus.replace('<svg', '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5"')} Añadir ejercicio</button>
        <button class="btn block danger" data-act="discard">Descartar entrenamiento</button>
      </div>`;
    return { title: 'Entrenando', html };
  }

  function woExHTML(we, i) {
    const e = BY_ID[we.exId]; if (!e) return '';
    const done = we.sets.filter(x => x.done).length;
    const open = ui.openEx === i;
    const allDone = we.sets.length && done === we.sets.length;
    const unit = repsLbl(e.id);
    return `<div class="wo-ex ${allDone ? 'done' : ''}" id="wo-${i}">
      <button class="wo-ex-head" data-act="toggle-ex" data-i="${i}">
        <img src="${img(e.id)}" alt="" loading="lazy" />
        <div class="grow"><div style="font-weight:700">${esc(e.nombre)}</div>
          <div class="small-txt muted">${esc(e.equipo)} · ${we.objetivo} ${unit} · ${we.descanso}s descanso</div></div>
        <span class="prog-pill">${done}/${we.sets.length}</span>
      </button>
      ${open ? `<div class="wo-ex-body">
        ${exerciseInfoHTML(e)}
        <table class="sets-table">
          <thead><tr><th>#</th><th>Anterior</th><th>kg</th><th>${unit}</th><th></th><th></th></tr></thead>
          <tbody>${we.sets.map((st, j) => `<tr class="${st.done ? 'ok' : ''}">
            <td class="n">${j + 1}</td>
            <td class="prev">${st.pkg !== '' || st.preps !== '' ? `${esc(st.pkg || 0)}×${esc(st.preps || '–')}` : '—'}</td>
            <td><input class="num" type="number" inputmode="decimal" step="0.5" min="0" placeholder="${esc(st.pkg || '0')}" value="${esc(st.kg)}" data-sfield="kg" data-i="${i}" data-j="${j}" /></td>
            <td><input class="num" type="number" inputmode="numeric" min="0" placeholder="${esc(st.preps || we.objetivo)}" value="${esc(st.reps)}" data-sfield="reps" data-i="${i}" data-j="${j}" /></td>
            <td><button class="check ${st.done ? 'on' : ''}" data-act="check" data-i="${i}" data-j="${j}" aria-label="Serie hecha">✓</button></td>
            <td><button class="del-set" data-act="del-set" data-i="${i}" data-j="${j}" aria-label="Borrar serie">×</button></td>
          </tr>`).join('')}</tbody>
        </table>
        <div class="row wrap" style="margin-top:8px">
          <button class="btn small ghost" data-act="add-set" data-i="${i}">+ Serie</button>
          <button class="btn small ghost" data-act="rest-cfg" data-i="${i}">Descanso: ${we.descanso}s</button>
          <span class="spacer"></span>
          <button class="btn small ghost" data-act="mv-ex" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button class="btn small ghost" data-act="mv-ex" data-i="${i}" data-d="1" ${i === S.activa.ejercicios.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="btn small danger" data-act="rm-ex" data-i="${i}">Quitar</button>
        </div>
      </div>` : ''}
    </div>`;
  }

  function finishSession() {
    const s = S.activa; if (!s) return;
    const st = sessionStats(s);
    if (!st.sets) { if (confirm('No marcaste ninguna serie. ¿Descartar el entrenamiento?')) discardSession(); return; }
    s.fin = Date.now();
    // limpia series no realizadas y datos auxiliares
    const prevSessions = S.sesiones.slice();
    s.ejercicios = s.ejercicios.map(e => ({ exId: e.exId, objetivo: e.objetivo, descanso: e.descanso,
      sets: e.sets.filter(x => x.done).map(x => ({ kg: num(x.kg), reps: num(x.reps), done: true })) })).filter(e => e.sets.length);
    const prs = s.ejercicios.map(e => { const nb = bestFor(e.exId, [s]), ob = bestFor(e.exId, prevSessions);
      return nb.e1rm > ob.e1rm && ob.e1rm > 0 ? { exId: e.exId, nb } : null; }).filter(Boolean);
    S.sesiones.push(s); S.activa = null; S.rest = null; save(); keepAwake(false); stopRest();
    ui.tab = 'progreso'; render();
    openSheet(`<div style="text-align:center"><div style="font-size:44px">🏆</div><h2>¡Entrenamiento completado!</h2>
      <div class="muted">${esc(s.nombre)}</div></div>
      <div class="stats3" style="margin:16px 0">
        <div class="stat"><b>${fmtClock((s.fin - s.inicio) / 1000)}</b><span>Duración</span></div>
        <div class="stat"><b>${st.sets}</b><span>Series</span></div>
        <div class="stat"><b>${Math.round(st.vol).toLocaleString('es-CL')}</b><span>kg volumen</span></div></div>
      ${prs.length ? `<div class="section-title">Nuevos récords</div><div class="list">${prs.map(p => `<div class="item"><img src="${img(p.exId)}" alt="" />
        <div class="grow"><div class="t">${esc(BY_ID[p.exId]?.nombre)}</div><div class="s">${p.nb.kg} kg × ${p.nb.reps} · 1RM est. ${Math.round(p.nb.e1rm)} kg</div></div></div>`).join('')}</div>` : ''}
      <button class="btn block" style="margin-top:16px" data-act="close-sheet">Genial</button>`);
  }
  function discardSession() { S.activa = null; S.rest = null; save(); stopRest(); keepAwake(false); render(); }

  // ── Descanso ─────────────────────────────────────────────────
  let restTimer = null, audioCtx = null;
  function startRest(sec) {
    if (!sec) return;
    S.rest = { end: Date.now() + sec * 1000, total: sec }; save(); tickRest();
    clearInterval(restTimer); restTimer = setInterval(tickRest, 250);
  }
  function stopRest() { clearInterval(restTimer); restTimer = null; $('#restBar').classList.add('hidden'); }
  function tickRest() {
    if (!S.rest) return stopRest();
    const left = (S.rest.end - Date.now()) / 1000;
    if (left <= 0) {
      S.rest = null; save(); stopRest();
      try { navigator.vibrate && navigator.vibrate([250, 120, 250]); } catch (e) {}
      beep(); toast('¡Descanso terminado! A la siguiente serie 💪');
      return;
    }
    $('#restBar').classList.remove('hidden');
    $('#restTime').textContent = fmtClock(Math.ceil(left));
    $('#restFill').style.width = (left / S.rest.total * 100) + '%';
  }
  function beep() {
    if (!S.ajustes.sonido) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      [0, .25, .5].forEach((t, k) => { const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.frequency.value = k === 2 ? 1320 : 880; o.connect(g); g.connect(audioCtx.destination);
        const t0 = audioCtx.currentTime + t; g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.3, t0 + .02);
        g.gain.exponentialRampToValueAtTime(.0001, t0 + .18); o.start(t0); o.stop(t0 + .2); });
    } catch (e) {}
  }
  function unlockAudio() { // iOS necesita un gesto del usuario para habilitar audio
    try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {}
  }

  // Pantalla siempre encendida durante el entrenamiento
  let wakeLock = null;
  async function keepAwake(on) {
    try {
      if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
      if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.activa) keepAwake(true); });

  // ── Progreso ─────────────────────────────────────────────────
  function weekStreak() {
    const wk = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
    const weeks = new Set(S.sesiones.map(s => wk(s.inicio)));
    let n = 0, cur = wk(Date.now());
    if (!weeks.has(cur)) cur -= 7 * 864e5;
    while (weeks.has(cur)) { n++; cur = wk(cur - 3 * 864e5); }
    return n;
  }
  function viewProgreso() {
    const ses = S.sesiones;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const days = Array.from({ length: 7 }, (_, k) => { const d = new Date(today); d.setDate(d.getDate() - 6 + k); return d; });
    const trained = new Set(ses.map(s => new Date(s.inicio).toDateString()));
    const last30 = ses.filter(s => s.inicio > Date.now() - 30 * 864e5);
    const exUsed = [...new Set(ses.flatMap(s => s.ejercicios.map(e => e.exId)))].filter(id => BY_ID[id]);
    if (!exUsed.includes(ui.progEx)) ui.progEx = exUsed[0] || '';
    const records = exUsed.map(id => ({ id, b: bestFor(id) })).filter(r => r.b.e1rm).sort((a, b) => b.b.e1rm - a.b.e1rm).slice(0, 8);
    const html = `
      <div class="stats3" style="margin-top:0">
        <div class="stat"><b>${ses.length}</b><span>Entrenos</span></div>
        <div class="stat"><b>${last30.length}</b><span>Últimos 30 días</span></div>
        <div class="stat"><b>${weekStreak()}</b><span>Semanas seguidas</span></div>
      </div>
      <div class="panel" style="margin-top:10px"><div class="small-txt muted">Últimos 7 días</div>
        <div class="week">${days.map(d => `<div><i class="${trained.has(d.toDateString()) ? 'on' : ''}"></i>${d.toLocaleDateString('es-CL', { weekday: 'narrow' })}</div>`).join('')}</div></div>
      ${ses.length ? `
      <div class="section-title">Volumen por entrenamiento</div>
      <div class="panel"><svg class="chart" id="volChart"></svg></div>
      <div class="section-title">Progreso por ejercicio</div>
      <div class="panel">
        <select class="sel" data-act-change="prog-ex">${exUsed.map(id => `<option value="${id}" ${id === ui.progEx ? 'selected' : ''}>${esc(BY_ID[id].nombre)}</option>`).join('')}</select>
        <svg class="chart" id="exChart" style="margin-top:10px"></svg>
        <div class="small-txt muted" id="exChartNote"></div>
      </div>
      ${records.length ? `<div class="section-title">Récords (1RM estimado)</div><div class="panel"><table class="rec-table">${records.map(r => `<tr><td>${esc(BY_ID[r.id].nombre)}<div class="small-txt muted">${r.b.kg} kg × ${r.b.reps}</div></td><td>${Math.round(r.b.e1rm)} kg</td></tr>`).join('')}</table></div>` : ''}
      <div class="section-title">Historial</div>
      <div class="list">${ses.slice().reverse().slice(0, 50).map(s => { const st = sessionStats(s); return `<button class="item" data-act="show-session" data-id="${s.id}">
        <img src="${img(s.ejercicios[0]?.exId)}" alt="" loading="lazy" />
        <div class="grow"><div class="t">${esc(s.nombre)}</div><div class="s">${fmtDate(s.inicio)} · ${fmtClock(((s.fin || s.inicio) - s.inicio) / 1000)} · ${st.sets} series · ${fmtKg(st.vol)}</div></div></button>`; }).join('')}</div>`
      : `<div class="empty"><h3>Sin entrenamientos todavía</h3>Cuando termines tu primer entrenamiento verás aquí tu progreso.</div>`}
      <div class="section-title">Ajustes</div>
      <div class="panel stack">
        <div class="row"><span style="flex:1">Descanso por defecto (s)</span><input class="num" style="width:90px" type="number" min="0" step="15" value="${S.ajustes.descanso}" data-setting="descanso" /></div>
        <div class="row"><span style="flex:1">Sonido al terminar descanso</span><input type="checkbox" ${S.ajustes.sonido ? 'checked' : ''} data-setting="sonido" style="width:22px;height:22px;accent-color:var(--accent)" /></div>
        <div class="row wrap"><button class="btn small ghost" data-act="export">Exportar datos</button>
          <button class="btn small ghost" data-act="import">Importar datos</button>
          <button class="btn small danger" data-act="wipe">Borrar todo</button></div>
        <div class="small-txt muted">Tus datos se guardan solo en este dispositivo. Exporta un respaldo de vez en cuando.</div>
      </div>
      <p class="credit">Ejercicios, videos y técnica: <a href="https://musclepro.cl/biblioteca/" target="_blank" rel="noopener">Biblioteca MUSCLEPRO</a></p>`;
    return { title: 'Progreso', html };
  }

  function svgChart(el, points, { type = 'line', unit = '' } = {}) {
    if (!el) return;
    const W = el.clientWidth || 320, H = 180, P = { l: 36, r: 10, t: 12, b: 22 };
    el.setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (!points.length) { el.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle">Sin datos</text>`; return; }
    const max = Math.max(...points.map(p => p.v)) * 1.1 || 1, min = type === 'bar' ? 0 : Math.max(0, Math.min(...points.map(p => p.v)) * .9);
    const x = i => P.l + (points.length === 1 ? (W - P.l - P.r) / 2 : i * (W - P.l - P.r) / (points.length - 1));
    const y = v => P.t + (H - P.t - P.b) * (1 - (v - min) / (max - min || 1));
    let g = '';
    for (let k = 0; k <= 3; k++) { const v = min + (max - min) * k / 3, yy = y(v);
      g += `<line x1="${P.l}" x2="${W - P.r}" y1="${yy}" y2="${yy}" stroke="#2A323C" stroke-width="1"/><text x="${P.l - 6}" y="${yy + 3}" text-anchor="end">${Math.round(v)}</text>`; }
    const lblEvery = Math.ceil(points.length / 6);
    points.forEach((p, i) => { if (i % lblEvery === 0 || i === points.length - 1) g += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(p.l)}</text>`; });
    if (type === 'bar') {
      const bw = Math.max(4, Math.min(28, (W - P.l - P.r) / points.length * .6));
      points.forEach((p, i) => { const cx = points.length === 1 ? x(i) : P.l + (i + .5) * (W - P.l - P.r) / points.length;
        g += `<rect x="${cx - bw / 2}" y="${y(p.v)}" width="${bw}" height="${y(0) - y(p.v)}" rx="3" fill="#FF5A1F"><title>${esc(p.l)}: ${Math.round(p.v)}${unit}</title></rect>`; });
    } else {
      g += `<polyline fill="none" stroke="#FF5A1F" stroke-width="2.5" stroke-linejoin="round" points="${points.map((p, i) => `${x(i)},${y(p.v)}`).join(' ')}"/>`;
      points.forEach((p, i) => { g += `<circle cx="${x(i)}" cy="${y(p.v)}" r="4" fill="#0B0E11" stroke="#FF5A1F" stroke-width="2"><title>${esc(p.l)}: ${Math.round(p.v)}${unit}</title></circle>`; });
    }
    el.innerHTML = g;
  }
  function drawCharts() {
    const short = t => new Date(t).toLocaleDateString('es-CL', { day: 'numeric', month: 'numeric' });
    svgChart($('#volChart'), S.sesiones.slice(-14).map(s => ({ l: short(s.inicio), v: sessionStats(s).vol })), { type: 'bar', unit: ' kg' });
    if (!ui.progEx) return;
    const pts = [];
    let weighted = S.sesiones.some(s => s.ejercicios.some(e => e.exId === ui.progEx && e.sets.some(x => num(x.kg) > 0)));
    S.sesiones.forEach(s => { const b = bestFor(ui.progEx, [s]); const v = weighted ? b.e1rm : b.reps;
      if (s.ejercicios.some(e => e.exId === ui.progEx)) pts.push({ l: short(s.inicio), v }); });
    svgChart($('#exChart'), pts.slice(-20), { unit: weighted ? ' kg' : ' ' + repsLbl(ui.progEx) });
    $('#exChartNote').textContent = weighted ? '1RM estimado (fórmula de Epley) por sesión.' : `Máximo de ${repsLbl(ui.progEx)} por sesión.`;
  }

  function showSession(id) {
    const s = S.sesiones.find(x => x.id === id); if (!s) return;
    const st = sessionStats(s);
    openSheet(`<h2>${esc(s.nombre)}</h2><div class="muted small-txt">${new Date(s.inicio).toLocaleString('es-CL', { dateStyle: 'full', timeStyle: 'short' })}</div>
      <div class="stats3" style="margin:14px 0"><div class="stat"><b>${fmtClock(((s.fin || s.inicio) - s.inicio) / 1000)}</b><span>Duración</span></div>
        <div class="stat"><b>${st.sets}</b><span>Series</span></div><div class="stat"><b>${Math.round(st.vol).toLocaleString('es-CL')}</b><span>kg volumen</span></div></div>
      <div class="list">${s.ejercicios.map(e => `<div class="item" style="align-items:flex-start"><img src="${img(e.exId)}" alt="" />
        <div class="grow"><div class="t">${esc(BY_ID[e.exId]?.nombre || e.exId)}</div>
        <div class="small-txt muted">${e.sets.map(x => `${x.kg ? x.kg + ' kg × ' : ''}${x.reps}`).join(' · ')}</div></div></div>`).join('')}</div>
      <div class="stack" style="margin-top:16px">
        <button class="btn block" data-act="repeat-session" data-id="${s.id}">Repetir este entrenamiento</button>
        <button class="btn block danger" data-act="del-session" data-id="${s.id}">Eliminar del historial</button></div>`);
  }

  // ── Hoja inferior ────────────────────────────────────────────
  function openSheet(html) { $('#sheetBody').innerHTML = html; $('#sheet').classList.remove('hidden'); document.body.style.overflow = 'hidden'; $('.sheet-panel').scrollTop = 0; }
  function closeSheet() { $('#sheet').classList.add('hidden'); $('#sheetBody').innerHTML = ''; document.body.style.overflow = ''; }

  // ── Acciones ─────────────────────────────────────────────────
  const findRoutine = id => S.rutinas.find(r => r.id === id) || PLANTILLAS.find(r => r.id === id);
  function addExToSession(id) {
    S.activa.ejercicios.push(exEntry(id, 3, 10, S.ajustes.descanso));
    ui.openEx = S.activa.ejercicios.length - 1; save();
  }
  function addExToRoutine(r, id) { r.items.push({ exId: id, series: 3, reps: isTimed(id) ? 30 : 10, descanso: S.ajustes.descanso }); save(); }

  const actions = {
    'musc': el => { ui.lib.musc = el.dataset.v; persistLib(); render(); },
    'lib-favs': () => { ui.lib.favs = !ui.lib.favs; persistLib(); render(); },
    'detail': el => openDetail(el.dataset.id),
    'fav': el => { const id = el.dataset.id; S.favs = S.favs.includes(id) ? S.favs.filter(x => x !== id) : [...S.favs, id]; save(); el.classList.toggle('on'); render(); },
    'close-sheet': closeSheet,
    'add-to-session': el => { addExToSession(el.dataset.id); closeSheet(); ui.tab = 'entrenar'; render(); toast('Añadido al entrenamiento'); scrollToEx(ui.openEx); },
    'add-to-routine-menu': el => {
      const id = el.dataset.id;
      openSheet(`<h2>Añadir a rutina</h2><div class="muted small-txt" style="margin-bottom:12px">${esc(BY_ID[id].nombre)}</div>
        <div class="list">${S.rutinas.map(r => `<button class="item" data-act="add-to-routine" data-rid="${r.id}" data-id="${id}"><div class="grow"><div class="t">${esc(r.nombre)}</div><div class="s">${r.items.length} ejercicios</div></div><span class="muted">＋</span></button>`).join('')}
        <button class="btn block ghost" data-act="add-to-new-routine" data-id="${id}">＋ Nueva rutina con este ejercicio</button></div>`);
    },
    'add-to-routine': el => { const r = S.rutinas.find(x => x.id === el.dataset.rid); if (r) { addExToRoutine(r, el.dataset.id); toast(`Añadido a «${r.nombre}»`); } closeSheet(); },
    'add-to-new-routine': el => { const r = { id: uid(), nombre: 'Nueva rutina', items: [] }; S.rutinas.push(r); addExToRoutine(r, el.dataset.id);
      closeSheet(); ui.tab = 'rutinas'; ui.editing = r.id; render(); window.scrollTo(0, 0); },
    'quick-start': el => startSession(makeSession(BY_ID[el.dataset.id].nombre, [{ exId: el.dataset.id, series: 3, reps: 10, descanso: S.ajustes.descanso }])),
    'pick': el => {
      const id = el.dataset.id;
      if (ui.pick.target === 'rutina') { const r = S.rutinas.find(x => x.id === ui.pick.id); if (r) addExToRoutine(r, id); }
      else if (S.activa) addExToSession(id);
      toast(`＋ ${BY_ID[id].nombre}`); render();
    },
    'pick-done': () => { const p = ui.pick; ui.pick = null; ui.tab = p.target === 'rutina' ? 'rutinas' : 'entrenar'; render();
      if (p.target === 'sesion') scrollToEx(ui.openEx); else window.scrollTo(0, document.body.scrollHeight); },
    // rutinas
    'new-routine': () => { const r = { id: uid(), nombre: 'Rutina ' + (S.rutinas.length + 1), items: [] }; S.rutinas.push(r); save(); ui.editing = r.id; render(); },
    'edit': el => { ui.editing = el.dataset.id; render(); window.scrollTo(0, 0); },
    'copy-tpl': el => { const t = PLANTILLAS.find(x => x.id === el.dataset.id); const r = { id: uid(), nombre: t.nombre, items: t.items.map(x => ({ ...x })) };
      S.rutinas.push(r); save(); ui.editing = r.id; render(); window.scrollTo(0, 0); toast('Plantilla copiada a tus rutinas'); },
    'close-editor': () => { ui.editing = null; render(); },
    'mv': el => { const r = S.rutinas.find(x => x.id === ui.editing), i = +el.dataset.i, j = i + +el.dataset.d; [r.items[i], r.items[j]] = [r.items[j], r.items[i]]; save(); render(); },
    'rm-item': el => { const r = S.rutinas.find(x => x.id === ui.editing); r.items.splice(+el.dataset.i, 1); save(); render(); },
    'del-routine': () => { if (!confirm('¿Eliminar esta rutina?')) return; S.rutinas = S.rutinas.filter(x => x.id !== ui.editing); ui.editing = null; save(); render(); },
    'pick-for-routine': () => { const r = S.rutinas.find(x => x.id === ui.editing); ui.pick = { target: 'rutina', id: r.id, nombre: r.nombre }; ui.tab = 'biblioteca'; render(); window.scrollTo(0, 0); },
    'start': el => { const r = findRoutine(el.dataset.id); if (r && r.items.length) startSession(makeSession(r.nombre, r.items, r.id)); },
    // sesión
    'free-start': () => startSession(makeSession('Entrenamiento libre', [])),
    'pick-for-session': () => { ui.pick = { target: 'sesion', nombre: S.activa.nombre }; ui.tab = 'biblioteca'; render(); window.scrollTo(0, 0); },
    'toggle-ex': el => { const i = +el.dataset.i; ui.openEx = ui.openEx === i ? -1 : i; render(); if (ui.openEx === i) scrollToEx(i); },
    'check': el => {
      unlockAudio();
      const we = S.activa.ejercicios[+el.dataset.i], st = we.sets[+el.dataset.j];
      st.done = !st.done;
      if (st.done) {
        if (st.kg === '' && st.pkg !== '') st.kg = st.pkg;
        if (st.reps === '') st.reps = st.preps !== '' ? st.preps : we.objetivo;
        const isLast = we.sets.every(x => x.done);
        startRest(we.descanso);
        if (isLast) { const nxt = S.activa.ejercicios.findIndex((e, k) => k > +el.dataset.i && !e.sets.every(x => x.done));
          if (nxt >= 0) { ui.openEx = nxt; save(); render(); scrollToEx(nxt); toast('¡Ejercicio completado! Siguiente →'); return; } }
      }
      save(); render();
    },
    'add-set': el => { const we = S.activa.ejercicios[+el.dataset.i], last = we.sets[we.sets.length - 1] || {};
      we.sets.push({ kg: last.kg ?? '', reps: '', done: false, pkg: last.kg || last.pkg || '', preps: last.reps || last.preps || '' }); save(); render(); },
    'del-set': el => { const we = S.activa.ejercicios[+el.dataset.i]; we.sets.splice(+el.dataset.j, 1); save(); render(); },
    'rm-ex': el => { if (!confirm('¿Quitar este ejercicio del entrenamiento?')) return; S.activa.ejercicios.splice(+el.dataset.i, 1); ui.openEx = -1; save(); render(); },
    'mv-ex': el => { const a = S.activa.ejercicios, i = +el.dataset.i, j = i + +el.dataset.d; [a[i], a[j]] = [a[j], a[i]]; ui.openEx = j; save(); render(); scrollToEx(j); },
    'rest-cfg': el => { const we = S.activa.ejercicios[+el.dataset.i]; const v = prompt('Segundos de descanso entre series:', we.descanso);
      if (v !== null && isFinite(+v)) { we.descanso = Math.max(0, Math.round(+v)); save(); render(); } },
    'rest-add': () => { if (S.rest) { S.rest.end += 15000; S.rest.total += 15; save(); tickRest(); } },
    'rest-skip': () => { S.rest = null; save(); stopRest(); },
    'finish': () => { if (confirm('¿Terminar y guardar el entrenamiento?')) finishSession(); },
    'discard': () => { if (confirm('¿Descartar este entrenamiento? No se guardará.')) discardSession(); },
    // progreso
    'show-session': el => showSession(el.dataset.id),
    'del-session': el => { if (!confirm('¿Eliminar este entrenamiento del historial?')) return; S.sesiones = S.sesiones.filter(x => x.id !== el.dataset.id); save(); closeSheet(); render(); },
    'repeat-session': el => { const s = S.sesiones.find(x => x.id === el.dataset.id);
      startSession(makeSession(s.nombre, s.ejercicios.map(e => ({ exId: e.exId, series: e.sets.length, reps: e.objetivo || e.sets[0]?.reps, descanso: e.descanso })), s.rutinaId)); },
    'export': () => { const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `gym-respaldo-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); },
    'import': () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
      inp.onchange = () => { const f = inp.files[0]; if (!f) return; f.text().then(t => { try { const d = JSON.parse(t);
        if (!Array.isArray(d.sesiones) || !Array.isArray(d.rutinas)) throw 0;
        if (!confirm('Esto reemplazará tus datos actuales. ¿Continuar?')) return;
        S = Object.assign(blank(), d); S.ajustes = Object.assign(blank().ajustes, d.ajustes); save(); render(); toast('Datos importados'); } catch (e) { toast('Archivo no válido'); } }); };
      inp.click(); },
    'wipe': () => { if (confirm('¿Borrar TODAS tus rutinas e historial? No se puede deshacer.')) { S = blank(); save(); stopRest(); render(); toast('Datos borrados'); } },
  };

  function scrollToEx(i) { requestAnimationFrame(() => { const el = document.getElementById('wo-' + i); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 70, behavior: 'smooth' }); }); }
  function persistLib() { try { localStorage.setItem(KEY + '_lib', JSON.stringify(ui.lib)); } catch (e) {} }

  // ── Eventos ──────────────────────────────────────────────────
  document.addEventListener('click', ev => {
    const tab = ev.target.closest('[data-tab]');
    if (tab) { ui.tab = tab.dataset.tab; if (ui.tab !== 'biblioteca') ui.pick = null; if (ui.tab !== 'rutinas') ui.editing = null; render(); window.scrollTo(0, 0); return; }
    const el = ev.target.closest('[data-act]');
    if (el && actions[el.dataset.act] && !el.disabled) actions[el.dataset.act](el);
  });

  let searchT;
  document.addEventListener('input', ev => {
    const t = ev.target;
    if (t.dataset.lib === 'q') {
      ui.lib.q = t.value; persistLib(); clearTimeout(searchT);
      searchT = setTimeout(() => { const pos = t.selectionStart; render(); const s = $('.search'); s.focus(); try { s.setSelectionRange(pos, pos); } catch (e) {} }, 180);
    } else if (t.dataset.sfield) {
      const st = S.activa.ejercicios[+t.dataset.i].sets[+t.dataset.j]; st[t.dataset.sfield] = t.value; save();
    } else if (t.dataset.ifield) {
      const r = S.rutinas.find(x => x.id === ui.editing); r.items[+t.dataset.i][t.dataset.ifield] = Math.max(0, num(t.value)); save();
    } else if (t.dataset.rfield) {
      const r = S.rutinas.find(x => x.id === ui.editing); r.nombre = t.value; save();
    }
  });
  document.addEventListener('change', ev => {
    const t = ev.target;
    if (t.dataset.lib && t.dataset.lib !== 'q') { ui.lib[t.dataset.lib] = t.value; persistLib(); render(); }
    else if (t.dataset.actChange === 'prog-ex') { ui.progEx = t.value; drawCharts(); }
    else if (t.dataset.setting === 'descanso') { S.ajustes.descanso = Math.max(0, Math.round(num(t.value))); save(); }
    else if (t.dataset.setting === 'sonido') { S.ajustes.sonido = t.checked; save(); }
    else if (t.dataset.ifield) { render(); }
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeSheet(); });
  window.addEventListener('resize', () => { if (ui.tab === 'progreso') drawCharts(); });

  // Reloj de la sesión
  setInterval(() => { if (S.activa) { const c = $('#clock'); if (c) c.textContent = fmtClock((Date.now() - S.activa.inicio) / 1000); } }, 1000);

  // Arranque
  if (S.activa) { ui.tab = 'entrenar'; ui.openEx = Math.max(0, S.activa.ejercicios.findIndex(e => !e.sets.every(x => x.done))); keepAwake(true); }
  if (S.rest) { tickRest(); if (S.rest) restTimer = setInterval(tickRest, 250); }
  render();
})();
