// In-memory stand-in for supabase-js, used only by the browser tests.
// Mirrors the database rules of the real project closely enough to test the interface.
(function () {
  const DOMAIN = 'zoo-log.invalid';
  const now = () => new Date().toISOString();
  const id = () => crypto.randomUUID();
  const db = {card_tags: [], feedback_watches: [], notify_pause: [], feedback_tasks: [], feedback_comments: [], profiles: [], species: [], collection: [], records: [], photos: [], enclosures: [], change_log: [], comments: [], drugs: [], account_passwords: [], app_settings: [], department_preferences: [], notify_subs: [], push_devices: [], report_subs: [], my_notes: [], studies: [], study_foods: [], study_animals: [], study_entries: [], study_plans: []};
  const REC_TYPES = ['expo', 'obs', 'tstart', 'tdose', 'tend', 'lay', 'incub', 'hatch', 'fledge', 'birth'];
  const files = new Map();
  const users = [{id: id(), email: 'tester@example.com', password: 'secret123', confirmed: true, banned: false}];
  window.__mock = {db, users, files, calls: []};
  const STUDY = ['studies', 'study_foods', 'study_animals', 'study_entries', 'study_plans']; // migration 20261225
  let session = null;
  const listeners = [];
  const emit = ev => listeners.forEach(cb => cb(ev, session));
  const uidNow = () => session && session.user.id;
  const roleOf = u => { const p = db.profiles.find(p => p.id === u && p.active); return p ? p.role : null; };
  const canRead = () => !!roleOf(uidNow());
  const canWrite = () => ['admin', 'staff'].includes(roleOf(uidNow()));
  const isAdmin = () => roleOf(uidNow()) === 'admin';
  const err = (code, message) => ({code, message});
  const clone = o => JSON.parse(JSON.stringify(o));
  // the test department (migration 20261222): profiles.test_mode
  const inTest = () => !!db.profiles.find(p => p.id === uidNow())?.test_mode;
  const depOf = (t, r) => t === 'photos' ? (r.owner_type === 'species' ? null : ({bird: db.collection, encl: db.enclosures, record: db.records, drug: db.drugs, study_food: db.study_foods, study_entry: db.study_entries}[r.owner_type].find(x => x.id === r.owner_id) || {}).department || 'ptaszarnia') : r.department || 'ptaszarnia';
  const testAllows = (t, r, write) => {
    if (['my_notes', 'notify_subs'].includes(t)) return !!r.test === inTest();
    if (['collection', 'enclosures', 'records', 'drugs', 'card_tags', 'change_log', ...STUDY].includes(t)) return (depOf(t, r) === 'test') === inTest();
    if (t === 'photos') return write && inTest() ? depOf(t, r) === 'test' : depOf(t, r) === null || (depOf(t, r) === 'test') === inTest();
    if (!inTest()) return true;
    if (t === 'profiles') return !write && (r.id === uidNow() || !!r.test_mode);
    if (['account_passwords', 'report_subs', 'feedback_tasks', 'feedback_comments', 'feedback_watches'].includes(t)) return false;
    return !(write && ['species', 'app_settings', 'notify_pause', 'department_preferences'].includes(t));
  };

  function visible(table, row) { return testAllows(table, row, false) && visibleRow(table, row); }
  function visibleRow(table, row) {
    if (table==='feedback_watches') return row.user_id===uidNow();
    if (!uidNow()) return false;
    if (table === 'notify_subs') return (row.user_id === uidNow() || row.created_by === uidNow()) && !!roleOf(uidNow());
    if (table === 'notify_pause') return row.user_id === uidNow() && !!roleOf(uidNow());
    if (table === 'department_preferences' || table === 'push_devices') return row.user_id === uidNow() && !!roleOf(uidNow());
    const user = db.profiles.find(p => p.id === uidNow()), grants = inTest() ? ['test'] : user?.departments ?? ['ptaszarnia'];
    const muted = db.department_preferences.find(p => p.user_id === uidNow())?.muted || [];
    if (['collection','enclosures','records','drugs','change_log','card_tags',...STUDY].includes(table)) {
      const scope = row.department || 'ptaszarnia';
      return canRead() && grants.includes(scope) && (grants.length === 1 || !muted.includes(scope));
    }
    if (table === 'my_notes') return canRead() && (row.created_by === uidNow() || (row.shared_with || []).includes(uidNow()));
    if (table === 'profiles') return canRead() || row.id === uidNow();
    if (table === 'report_subs') return isAdmin();
    return canRead();
  }
  function mayUpdate(table, row) { return testAllows(table, row, true) && mayUpdateRow(table, row); }
  function mayUpdateRow(table, row) {
    if (table === 'feedback_tasks') return isAdmin();
    if (table === 'feedback_comments') return canWrite() && row.created_by === uidNow();
    if (table === 'records' || table === 'study_entries') return isAdmin() || (canWrite() && row.created_by === uidNow());
    if (STUDY.includes(table)) return canWrite();
    if (table === 'my_notes') return row.created_by === uidNow();
    if (table === 'notify_subs') return row.user_id === uidNow() || (row.created_by === uidNow() && canWrite());
    if (table === 'notify_pause') return row.user_id === uidNow();
    if (table === 'push_devices') return row.user_id === uidNow();
    if (table === 'app_settings' || table === 'report_subs') return isAdmin();
    if (table === 'photos') return canWrite(); // only pos (column grant in the database)
    if (table === 'species' || table === 'collection' || table === 'enclosures' || table === 'drugs' || table === 'card_tags') return canWrite();
    return false;
  }
  function mayDelete(table, row) { return testAllows(table, row, true) && mayDeleteRow(table, row); }
  function mayDeleteRow(table, row) {
    if (table==='feedback_watches') return row.user_id===uidNow();
    if (table === 'card_tags' || table === 'study_foods' || table === 'study_animals' || table === 'study_plans') return canWrite();
    if (table === 'feedback_tasks') return isAdmin() || canWrite() && row.created_by === uidNow();
    if (table === 'feedback_comments') return (canWrite() && row.created_by === uidNow()) || isAdmin();
    if (table === 'notify_subs') return row.user_id === uidNow() || row.created_by === uidNow();
    if (table === 'notify_pause') return row.user_id === uidNow();
    if (table === 'push_devices') return row.user_id === uidNow();
    if (table === 'my_notes') return row.created_by === uidNow();
    if (table === 'studies' || table === 'study_entries' || table === 'records' || table === 'photos' || table === 'comments') return isAdmin() || (canWrite() && row.created_by === uidNow());
    if (table === 'species' || table === 'collection' || table === 'enclosures' || table === 'drugs' || table === 'change_log' || table === 'app_settings' || table === 'report_subs') return isAdmin();
    return false;
  }

  class Q {
    constructor(table) { this.t = table; this.op = 'select'; this.f = []; this.one = false; this.maybe = false; this.rng = null; this.ord = null; }
    select(c, o) { if (o && o.count) this.cnt = 1; if (this.op === 'delete') this.returnDeleted = true; return this; }
    upsert(o) { this.op = 'upsert'; this.p = o; return this; }
    insert(o) { this.op = 'insert'; this.p = o; return this; }
    update(o) { this.op = 'update'; this.p = o; return this; }
    delete() { this.op = 'delete'; return this; }
    eq(c, v) { this.f.push([c, v]); return this; }
    order(c, o) { this.ord = [c, !(o && o.ascending === false)]; return this; }
    range(a, b) { this.rng = [a, b]; return this; }
    limit(n) { this.rng = [0, n - 1]; return this; }
    single() { this.one = true; return this; }
    maybeSingle() { this.maybe = true; return this; }
    then(res, rej) { return new Promise(r => setTimeout(r, 5)).then(() => this.run()).then(res, rej); }
    match(row) { return this.f.every(([c, v]) => row[c] === v); }
    out(rows) {
      if (this.one) return rows.length === 1 ? {data: clone(rows[0]), error: null} : {data: null, error: err('PGRST116', 'JSON object requested, multiple (or no) rows returned')};
      if (this.maybe) return rows.length <= 1 ? {data: rows[0] ? clone(rows[0]) : null, error: null} : {data: null, error: err('PGRST116', 'multiple rows')};
      return {data: clone(rows), error: null};
    }
    run() {
      const T = db[this.t];
      window.__mock.calls.push(this.op + ':' + this.t);
      if (this.op === 'select') {
        let rows = T.filter(r => visible(this.t, r) && this.match(r));
        if (this.ord) { const [c, asc] = this.ord; rows.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1)); }
        const total = rows.length;
        if (this.rng) rows = rows.slice(this.rng[0], this.rng[1] + 1);
        if (['records','collection','enclosures','drugs','change_log'].includes(this.t)) rows = rows.map(r => ({department:'ptaszarnia', ...r}));
        const res = this.out(rows); if (this.cnt) res.count = total; return res;
      }
      if (this.op === 'upsert' && this.t === 'department_preferences' && this.p.user_id === uidNow()) {
        const row = T.find(x => x.user_id === uidNow());
        if (row) Object.assign(row,this.p); else T.push(clone(this.p));
        return this.out([this.p]);
      }
      if (this.op === 'insert' && Array.isArray(this.p)) {
        const made = []; for (const x of this.p) { this.p = x; const r = this.run(); if (r.error) return r; made.push(...(Array.isArray(r.data) ? r.data : [r.data])); } return this.out(made);
      }
      if (this.op === 'insert') {
        const row = Object.assign({id: id(), created_at: now(), updated_at: now()}, clone(this.p));
        if (['my_notes', 'notify_subs'].includes(this.t)) row.test = inTest();
        if (!testAllows(this.t, row, true)) return {data: null, error: err('42501', 'new row violates row-level security policy')};
        if (this.t === 'photos') row.department = depOf('photos', row);
        if (this.t === 'card_tags' && 'id' in this.p) return {data: null, error: err('42501', 'permission denied for table card_tags')};
        if (this.t==='feedback_watches') {
          if (!row.task_id && !isAdmin()) return {error:err('42501','admin')};
          row.user_id=uidNow(); T.push(row); return this.out([row]);
        }
        if (this.t === 'feedback_tasks' || this.t === 'feedback_comments') { row.created_by = uidNow(); row.picture_count=(row.pictures||[]).length; }
        if (this.t === 'feedback_tasks') row.status = 'new';
        if (this.t === 'notify_pause') { if (row.user_id == null) row.user_id = uidNow();
          if (row.user_id !== uidNow() || !roleOf(uidNow())) return {data: null, error: err('42501', 'new row violates row-level security policy')};
          if (T.some(x => x.user_id === row.user_id)) return {data: null, error: err('23505', 'duplicate key value')};
          T.push(row); return this.out([row]); }
        if (this.t === 'notify_subs') { // own rows (any active account), or for another active account (staff / admin), created_by = me
          if (row.created_by == null) row.created_by = uidNow();
          const okOwn = row.user_id === uidNow() && !!roleOf(uidNow()), okOther = row.created_by === uidNow() && canWrite() && db.profiles.some(p => p.id === row.user_id && p.active);
          if (row.created_by !== uidNow() || !(okOwn || okOther)) return {data: null, error: err('42501', 'new row violates row-level security policy')};
          if (row.kind !== 'once' && T.some(x => x.user_id === row.user_id && x.kind === row.kind && x.target === row.target)) return {data: null, error: err('23505', 'duplicate key value')};
          T.push(row); return this.out([row]); }
        if (this.t === 'push_devices') { if (!roleOf(uidNow()) || row.user_id !== uidNow()) return {data: null, error: err('42501', 'new row violates row-level security policy')}; T.push(row); return this.out([row]); }
        if (this.t === 'report_subs') { if (!isAdmin()) return {data: null, error: err('42501', 'new row violates row-level security policy')}; row.created_by = uidNow(); T.push(row); return this.out([row]); }
        if (this.t === 'app_settings') { if (!isAdmin()) return {data: null, error: err('42501', 'new row violates row-level security policy')}; if (T.some(r => r.key === row.key)) return {data: null, error: err('23505', 'duplicate key value')}; T.push(row); return this.out([row]); }
        if (this.t === 'profiles' || !canWrite() || row.created_by !== uidNow()) return {data: null, error: err('42501', 'new row violates row-level security policy')};
        if (this.t === 'card_tags' && T.some(r => (r.department || 'ptaszarnia') === (row.department || 'ptaszarnia') && r.name.trim().toLowerCase() === String(row.name || '').trim().toLowerCase())) return {data: null, error: err('23505', 'duplicate key value')};
        if ((this.t === 'collection' || this.t === 'enclosures') && T.some(r => (r.department === 'test') === (row.department === 'test') && r.name.trim().toLowerCase() === row.name.trim().toLowerCase())) return {data: null, error: err('23505', 'duplicate key value')};
        if (this.t === 'photos' && row.path.split('/')[0] !== uidNow()) return {data: null, error: err('42501', 'rls')};
        if (this.t === 'records' && (!REC_TYPES.includes(row.type) || !String(row.bird || '').trim())) return {data: null, error: err('23514', 'check constraint')};
        if (this.t === 'comments' && !db.records.some(r => r.id === row.record_id)) return {data: null, error: err('23503', 'foreign key')};
        T.push(row);
        return this.out([row]);
      }
      if (this.op === 'update') {
        const rows = T.filter(r => visible(this.t, r) && this.match(r) && mayUpdate(this.t, r));
        for (const r of rows) {
          const old = clone(r);
          Object.assign(r, clone(this.p), {created_by: old.created_by, created_at: old.created_at, updated_at: now()});
          if (this.t === 'feedback_comments') { r.task_id = old.task_id; r.pictures = old.pictures; r.edited_at = r.body !== old.body ? now() : old.edited_at; }
          const lk = v => String(v || '').trim().toLowerCase();
          if (this.t === 'enclosures' && r.name.trim() !== old.name.trim()) {
            db.collection.filter(x => lk(x.encl) === lk(old.name)).forEach(x => { x.encl = r.name.trim(); });
            db.records.filter(x => x.type === 'expo').forEach(x => { if (lk(x.f.to) === lk(old.name)) x.f.to = r.name.trim(); if (lk(x.f.from) === lk(old.name)) x.f.from = r.name.trim(); });
          }
          if (this.t === 'collection' && (r.name.trim().toLowerCase() !== old.name.trim().toLowerCase() || r.species_id !== old.species_id)) {
            db.records.filter(x => x.bird.trim().toLowerCase() === old.name.trim().toLowerCase()).forEach(x => { x.bird = r.name; x.species_id = r.species_id || x.species_id; });
          }
        }
        return this.out(rows);
      }
      if (this.op === 'delete') {
        const rows = T.filter(r => visible(this.t, r) && this.match(r) && mayDelete(this.t, r));
        if (['study_foods', 'study_animals'].includes(this.t) && rows.some(r => db.study_entries.some(e => e.food_id === r.id || e.participant_id === r.id))) return {data: null, error: err('23503', 'foreign key')};
        for (const r of rows) {
          T.splice(T.indexOf(r), 1);
          if (this.t === 'feedback_tasks') db.feedback_comments = db.feedback_comments.filter(c => c.task_id !== r.id);
          if (this.t === 'card_tags') db.collection.forEach(a => { if (Array.isArray(a.tags)) a.tags = a.tags.filter(x => x !== r.id); }); // trigger card_tag_gone
          if (this.t === 'studies') for (const k of STUDY.slice(1)) { if (k === 'study_foods' || k === 'study_entries') db.photos = db.photos.filter(p => !db[k].some(x => x.study_id === r.id && x.id === p.owner_id)); db[k] = db[k].filter(x => x.study_id !== r.id); }
          const ot = {study_foods: 'study_food', study_entries: 'study_entry', records: 'record', collection: 'bird', species: 'species', enclosures: 'encl', drugs: 'drug'}[this.t];
          if (ot) db.photos = db.photos.filter(p => !(p.owner_type === ot && p.owner_id === r.id));
        }
        if (this.t !== 'photos') window.__mock.db.photos = db.photos;
        return this.returnDeleted ? this.out(rows) : {data: null, error: null};
      }
    }
  }

  const client = {
    from: t => new Q(t),
    rpc: async (name, args) => {
      await new Promise(r => setTimeout(r, 5));
      if (name === 'my_note_remind') {
        const r = db.my_notes.find(x => x.id === args.p_id), u = uidNow();
        if (!r || !(r.created_by === u || (r.shared_with || []).includes(u))) return {data: null, error: err('P0002', 'not found')};
        const f = {...r.f};
        if (args.p_done) f.done = Date.now(); else { delete f.done; const d = new Date(Date.now() + 864e5); f.rem = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
        Object.assign(r, {f, updated_at: now()}); return {data: {...r}, error: null};
      }
      if (name === 'split_collection_group' || name === 'split_collection_group_v2') {
        __mock.calls.push({name, args});
        const denied = () => ({data: null, error: err('42501', 'no permission')});
        if (!canWrite()) return denied();
        const group = db.collection.find(a => a.id === args.p_id);
        if (group?.status !== 'active' || !group.grp || group.updated_at !== args.p_version) {
          return {data: null, error: err('40001', 'Group has changed')};
        }
        const grp = {...group.grp};
        const cards = [];
        const history = [...new Set([...(group.shared_history_ids || []), ...db.records.filter(r => (r.department || 'ptaszarnia') === (group.department || 'ptaszarnia') && r.bird === group.name && !r.f?.place).map(r => r.id)])];
        const move = db.records.filter(r => r.type === 'expo' && r.bird === group.name && r.f.to && r.event_at >= group.encl_at)
          .sort((a, b) => b.event_at.localeCompare(a.event_at))[0];
        for (const k of ['m', 'f', 'u', 'j']) {
          const count = args.p_counts[k] || 0;
          grp[k] = (grp[k] || 0) - count;
          for (let i = 0; i < count; i++) {
            const uid = id();
            cards.push({...group, department: group.department || 'ptaszarnia', shared_history_ids: history, id: uid, name: group.name + ' ' + uid, grp: null, locked: [], ring: '', chip: '',
              encl: move?.f.to || group.encl, sex: ['m', 'f'].includes(k) ? k : '', age_class: k === 'j' ? 'young' : null});
          }
        }
        const status = ['m', 'f', 'u', 'j'].some(k => grp[k] > 0) ? 'active' : 'out';
        if (!isAdmin() && (group.locked.some(k => k === 'grp' || k === '*') ||
            (status === 'out' && group.locked.includes('status')))) return denied();
        if (args.p_convert) {
          if (Object.values(grp).reduce((a, v) => a + v, 0) !== 1) return {data: null, error: err('22023', 'invalid remaining count')};
          group.sex = grp.m ? 'm' : grp.f ? 'f' : '';
          if (grp.j && !group.age_class) group.age_class = 'young';
        }
        Object.assign(group, {department: group.department || 'ptaszarnia', grp: args.p_convert ? null : grp, status, updated_at: now()});
        db.collection.push(...cards);
        return {data: clone({group, individuals: cards}), error: null};
      }
      if (name === 'journal_has_admin') return {data: db.profiles.some(p => p.role === 'admin'), error: null};
      if (name === 'claim_first_admin') {
        if (!uidNow() || db.profiles.some(p => p.role === 'admin')) return {data: false, error: null};
        const u = users.find(u => u.id === uidNow());
        db.profiles.push({id: u.id, login: u.email, display_name: (args && args.p_name) || u.email.split('@')[0], role: 'admin', departments: ['ptaszarnia'], test_mode: false, active: true, created_at: now()});
        return {data: true, error: null};
      }
      return {data: null, error: err('PGRST202', 'no function')};
    },
    auth: {
      getSession: async () => ({data: {session}, error: null}),
      signInWithPassword: async ({email, password}) => {
        await new Promise(r => setTimeout(r, 5));
        const u = users.find(u => u.email === email && u.password === password && !u.banned);
        if (!u) return {data: null, error: Object.assign(new Error('Invalid login credentials'), {status: 400, code: 'invalid_credentials'})};
        session = {user: {id: u.id, email: u.email, email_confirmed_at: u.confirmed ? now() : null}};
        emit('SIGNED_IN');
        return {data: {session}, error: null};
      },
      signOut: async () => { session = null; emit('SIGNED_OUT'); return {error: null}; },
      updateUser: async ({password}) => { const u = users.find(u => u.id === uidNow()); u.password = password; return {data: {}, error: null}; },
      onAuthStateChange: cb => { listeners.push(cb); return {data: {subscription: {unsubscribe() {}}}}; }
    },
    storage: {
      from: () => ({
        upload: async (path, blob) => {
          if (!canWrite() || path.split('/')[0] !== uidNow()) return {data: null, error: err('403', 'rls')};
          files.set(path, URL.createObjectURL(blob)); return {data: {path}, error: null};
        },
        remove: async paths => { paths.forEach(p => files.delete(p)); return {data: [], error: null}; },
        createSignedUrls: async paths => ({data: paths.map(p => ({path: p, signedUrl: files.get(p) || null, error: files.has(p) ? null : 'not found'})), error: null})
      })
    },
    functions: {
      invoke: async (name, {body}) => {
        const fail = (status, code) => ({data: null, error: Object.assign(new Error('Edge Function returned a non-2xx status code'), {context: {json: async () => ({error: code}), status}})});
        if (!isAdmin()) return fail(403, 'forbidden');
        if (name === 'report') { // e-mail reports: the test sends nothing here, it only answers like the Edge Function
          const r = db.report_subs.find(x => x.id === body.id); if (!r) return fail(404, 'not_found');
          __mock.calls.push({name, body}); return {data: {ok: true, sent: 1, count: db.records.length}, error: null};
        }
        if (inTest() && !(body.action === 'update' && body.id === uidNow() && Object.keys(body).every(k => ['action', 'id', 'test_mode'].includes(k)))) return fail(403, 'test_mode');
        if (body.action === 'create') {
          if (!/^[a-z0-9._-]{2,32}$/.test(body.login)) return fail(400, 'bad_login');
          if (String(body.password).length < 8) return fail(400, 'short_password');
          if (db.profiles.some(p => p.login === body.login)) return fail(409, 'login_taken');
          const u = {id: id(), email: body.login + '@' + DOMAIN, password: body.password, confirmed: true, banned: false};
          users.push(u);
          db.profiles.push({id: u.id, login: body.login, display_name: body.display_name || body.login, first_name: body.first_name || null, last_name: body.last_name || null, unit: body.unit || null, role: body.role, show_in_lists: body.show_in_lists ?? true, departments: body.departments || [], test_mode: !!body.test_mode, active: true, created_at: now()});
          db.account_passwords.push({user_id: u.id, password: body.password, updated_at: now()});
          return {data: {ok: true, id: u.id, password_saved: true}, error: null};
        }
        if (body.action === 'update') {
          const p = db.profiles.find(p => p.id === body.id);
          if (!p) return fail(404, 'not_found');
          if (body.id === uidNow() && ((body.role && body.role !== 'admin') || body.active === false)) return fail(400, 'self_lock');
          if (body.test_mode !== undefined) p.test_mode = body.test_mode;
          if (body.departments !== undefined) p.departments = clone(body.departments);
          for (const k of ['first_name', 'last_name', 'unit']) if (body[k] !== undefined) p[k] = String(body[k]).trim() || null; // migration 20261221_profile_names
          if (body.login !== undefined) {
            const login = String(body.login).trim().toLowerCase(), u = users.find(u => u.id === p.id);
            if (!/^[a-z0-9._-]{2,32}$/.test(login)) return fail(400, 'bad_login');
            if (!u.email.endsWith('@' + DOMAIN)) return fail(400, 'email_login');
            if (db.profiles.some(x => x.login === login && x.id !== p.id)) return fail(409, 'login_taken');
            u.email = login + '@' + DOMAIN; p.login = login;
          }
          if (body.password) { if (String(body.password).length < 8) return fail(400, 'short_password'); users.find(u => u.id === p.id).password = body.password;
            db.account_passwords = db.account_passwords.filter(x => x.user_id !== p.id).concat({user_id: p.id, password: body.password, updated_at: now()}); }
          if (body.display_name !== undefined) p.display_name = body.display_name;
          if (body.role) p.role = body.role;
          if (body.show_in_lists !== undefined) p.show_in_lists = body.show_in_lists;
          if (body.active !== undefined) { p.active = !!body.active; users.find(u => u.id === p.id).banned = !p.active; }
          return {data: {ok: true, password_changed: typeof body.password === 'string', password_saved: typeof body.password === 'string' || undefined}, error: null};
        }
        return fail(400, 'bad_action');
      }
    },
    channel: () => ({on() { return this; }, subscribe(cb) { setTimeout(() => cb && cb('SUBSCRIBED'), 5); return this; }}),
    removeChannel: () => {}
  };
  window.supabase = {createClient: () => client};
})();
