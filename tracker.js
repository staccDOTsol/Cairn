const PinkyTracker = (() => {
  const origins = new WeakMap();
  const valid = n => Number.isFinite(n) && n >= 0;
  function age(at, now) {
    if (typeof at !== 'string' || !/T.*(Z|[+-]\d\d:\d\d)$/.test(at)) return null;
    const seconds = (now - Date.parse(at)) / 1000;
    return valid(seconds) ? seconds : null;
  }
  function state(seconds, limit) {
    if (!valid(seconds) || !valid(limit) || !limit) return 'unknown';
    return seconds > limit ? 'stale' : 'sample';
  }

  // Keep the original source ages. A ping, a repeated snapshot and a browser clock
  // tick must never move a measurement's time forward.
  function clock(d, via, now = Date.now()) {
    if (!origins.has(d)) origins.set(d, d.freshness || {});
    const original = origins.get(d), reported = original.stale || {};
    const elapsed = via === 'static' ? null : age(d.served_at, now);
    const fr = {...original}, stale = {}, late = [], unknown = [];
    for (const k of ['data','prc','rates','estimates','peek']) {
      const name = k + '_age_s', a = original[name];
      const limit = (original.thresholds_s || {})[k === 'rates' ? 'prc' : k];
      const value = valid(a) && valid(elapsed) ? a + elapsed : null;
      const status = state(value,limit);
      fr[name] = status === 'unknown' ? null : value;
      stale[k] = reported[k] === true || status !== 'sample';
      if (reported[k] === true || status === 'stale') late.push(k);
      else if (status === 'unknown') unknown.push(k);
    }
    if (reported.any === true && !late.length) late.push('source');
    if (typeof reported.any !== 'boolean') unknown.push('source status');
    stale.any = Boolean(late.length || unknown.length);
    stale.unknownOnly = !late.length && !!unknown.length;
    stale.reasons = [];
    if (late.length) stale.reasons.push('Expired · ' + late.join(', '));
    if (unknown.length) stale.reasons.push('Unknown age · ' + unknown.join(', '));
    const before = d.freshness && d.freshness.stale;
    d.freshness = {...fr, stale};
    return JSON.stringify(before) !== JSON.stringify(stale);
  }

  const n = v => Number.isFinite(v) ? v.toLocaleString('en-US') : 'n/a';
  const usd = v => Number.isFinite(v) ? (v < 0 ? '−$' : '$') + Math.abs(v).toFixed(3) : 'n/a';
  function when(at, ttl, now) {
    const s = age(at,now), tag = state(s,ttl);
    if (tag === 'unknown') return 'AGE UNKNOWN';
    const interval = s < 60 ? Math.floor(s)+'s' : s < 3600 ? Math.floor(s/60)+'m' : Math.floor(s/3600)+'h';
    return tag.toUpperCase() + ' · ' + interval + ' ago';
  }
  function label(at) {
    return typeof at === 'string' && Number.isFinite(Date.parse(at)) ? at.replace('T',' ') : 'n/a';
  }
  function present(t, now) {
    const e = t.economics || {}, r = e.rescue || {}, sync = t.sync || {};
    const policy = e.growth === true ? 'growth allowed' : e.growth === false ? 'growth held' : 'growth unknown';
    const match = r.matches_pnl === true ? 'matched PnL' : r.matches_pnl === false ? 'PnL differs' : 'unverified';
    return {
      open:n(t.open), wait:n(t.waiting_30m), owners:n(t.live)+' / '+n(t.owners),
      age:when(t.as_of,t.ttl_s,now), at:'Mac1 · '+label(t.as_of),
      jobs:n(t.active)+' active projects · '+n(t.unclaimed)+' unclaimed · '+n(t.undated)+' undated · '+n(t.terminal)+' terminal open',
      proof:n(t.concluded)+' linked · '+n(t.incomplete)+' incomplete · '+n(t.redirected)+' redirects',
      hb:'At sample · '+n(t.lease_s)+'s lease · '+n(t.expired)+' expired · '+n(t.unknown)+' unknown · '+n(t.reasoning)+' reasoning separately',
      sync:'Mac2 · '+(sync.state || 'unknown')+' · '+when(sync.at,300,now),
      policy:'Policy · '+policy+' at sample · '+when(e.policy_at,e.policy_ttl_s,now),
      rates:'R '+usd(e.revenue_hr)+' − C '+usd(e.cost_hr)+' · P '+usd(e.profit_hr),
      cost:'Incl. RunPod '+usd(e.runpod_hr)+' · OpenCode '+usd(e.opencode_hr),
      marks:'PnL · '+label(e.pnl_at)+' · '+when(e.pnl_at,300,now),
      rescue:usd(r.usd_24h)+' / 24h · '+usd(r.usd)+' total · '+n(r.count)+' receipts',
      match:match+(e.receipt_marks === true ? ' · receipt marks' : '')+' · last '+label(r.latest),
      ledger:'PnL '+usd(e.pnl_net)+' · '+n(e.estimated_hours)+'h RunPod estimated · '+when(e.pnl_at,300,now)
    };
  }

  let accept = () => {};
  function mount(root, seed, poll) {
    let sample, warning = '', loading = false;
    function draw() {
      if (!sample) return;
      const fields = present(sample, Date.now());
      fields.age += warning;
      for (const [key,text] of Object.entries(fields)) {
        const el = root.querySelector('#pk-'+key);
        if (el.textContent !== text) el.textContent = text;
        el.classList.toggle('pk-warn', /STALE|UNKNOWN|blocked|differs|unverified|unavailable|older|mismatch/.test(text));
      }
    }
    accept = next => {
      if (!next || next.schema !== 'pinky-tracker/1' || next.source !== 'internal' || next.leader_read !== true) {
        warning = ' · unavailable';
      } else if (next.release !== root.dataset.release) {
        warning = ' · release mismatch';
      } else if (sample && (!valid(age(next.as_of,Date.now())) || Date.parse(next.as_of) < Date.parse(sample.as_of))) {
        warning = ' · older or invalid';
      } else {
        warning = '';
        sample = next;
      }
      draw();
    };
    async function refresh() {
      if (loading || document.hidden) return;
      loading = true;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch('/api/estimates',{cache:'no-store', signal:controller.signal});
        accept(res.ok ? (await res.json()).tracker : null);
      } catch (_) { accept(null); }
      finally { clearTimeout(timeout); loading = false; }
    }
    accept(seed);
    if (location.hash === '#pinky-tracker') root.open = true;
    setInterval(() => { if (!document.hidden) draw(); },1000);
    if (poll) {
      refresh();
      setInterval(refresh,60000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) { draw(); refresh(); } });
    }
  }
  return {clock, age, state, present, mount, accept:t=>accept(t)};
})();
