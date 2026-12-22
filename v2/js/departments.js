// Department grants belong to accounts. Muting a granted department is a personal preference.
const JOURNAL_DEPARTMENTS = ['ptaszarnia', 'cites'];
const departmentName = d => d === 'test' ? L('Testowy', 'Тестовый', 'Test') : d === 'cites' ? 'CITES' : L('Ptaszarnia', 'Птичник', 'Bird House');
const departmentLabel = () => L('Dział', 'Отдел', 'Department');
// in the test mode the account works only with the department 'test' (the database enforces it: app.active_departments)
const ownDepartments = () => inTest() ? ['test'] : myProfile?.departments || [];
let mutedDepartments = [], changingDepartments = false;
// Hiding every granted department would empty the journal, so that state shows all of them.
const visibleDepartments = () => { const own = ownDepartments(), shown = own.filter(d => !mutedDepartments.includes(d)); return own.length === 1 || !shown.length ? own : shown; };
// The badge only matters while more than one department is on screen.
function deptBadge(d) {
  return d && visibleDepartments().length > 1 ? `<span class="department-badge">${esc(departmentName(d))}</span>` : '';
}
const departmentButtons = (attr, options, selected, disabled = false) => options.map(d =>
  `<button type="button" class="bl-chip phrase" data-${attr}="${d}" aria-pressed="${selected.includes(d)}" ${disabled ? 'disabled' : ''}>${esc(departmentName(d))}</button>`).join('');
function treatmentDepartments() {
  const animals = st.add ? tgt() : [];
  return new Set(animals.map(a => a.department).filter(Boolean));
}
function departmentPicker(form) {
  const options = visibleDepartments();
  if (!form || options.length < 2) return '';
  return fld(departmentLabel(), '<div class="bl-chips">' + departmentButtons('form-department', options, [form.department], form.busy) + '</div>');
}
function writeDepartment(inherited, form) {
  const options = visibleDepartments(), d = inherited || form?.department || (options.length === 1 ? options[0] : '');
  if (!options.includes(d)) throw {code: 'department_required'};
  return d;
}
async function readDepartmentAccess() {
  const [profile, prefs] = await Promise.all([
    sb.from('profiles').select('*').eq('id', me).maybeSingle(),
    sb.from('department_preferences').select('muted').eq('user_id', me).maybeSingle()
  ]);
  const p = must(profile), muted = must(prefs)?.muted || [];
  if (!p || !p.active) return {departments: [], muted: [], active: false, role: null, test: false};
  return {departments: p.departments || [], muted, active: p.active, role: p.role, test: !!p.test_mode};
}
let departmentSignature = '';
async function checkDepartmentAccess() {
  const access = await readDepartmentAccess(), stamp = JSON.stringify(access);
  if (departmentSignature && departmentSignature !== stamp) {
    // Drop rendered cards, drafts, signed URLs and in-flight loads together.
    st.gate = 'loading'; render(); location.reload(); throw new Error('Department access changed');
  }
  departmentSignature = stamp; mutedDepartments = access.muted;
  if (myProfile) { myProfile.departments = access.departments; myProfile.test_mode = access.test; }
}
async function changeDepartmentFilter(d) {
  if (changingDepartments || ownDepartments().length < 2 || !ownDepartments().includes(d)) return;
  changingDepartments = true;
  try {
    const muted = mutedDepartments.includes(d) ? mutedDepartments.filter(x => x !== d) : [...mutedDepartments, d];
    if (!ownDepartments().some(x => !muted.includes(x))) { changingDepartments = false; toast(L('Musi zostać widoczny co najmniej jeden dział', 'Хотя бы один отдел должен остаться видимым', 'At least one department must stay visible')); return; }
    must(await sb.from('department_preferences').upsert({user_id: me, muted}, {onConflict: 'user_id'}));
    sessionStorage.setItem('departments-return', me);
    st.gate = 'loading'; render(); location.reload();
  } catch (e) { changingDepartments = false; toast(errText(e)); render(); }
}
document.addEventListener('click', event => {
  const button = event.target.closest('[data-department-filter],[data-user-department],[data-form-department]');
  if (!button) return;
  const values = button.dataset;
  if (values.departmentFilter) return changeDepartmentFilter(values.departmentFilter);
  if (values.userDepartment && isAdmin() && st.uform && !st.uform.busy) {
    st.uform.departments = togg(st.uform.departments || [], values.userDepartment);
  }
  if (values.formDepartment && visibleDepartments().includes(values.formDepartment)) {
    const form = st.dform || st.ed || st.add;
    if (form && !form.busy) form.department = values.formDepartment;
  }
  render();
});
function departmentSettings() {
  if (ownDepartments().length < 2) return '';
  return `<div class="mline"><span>${L('Widoczne działy', 'Показывать отделы', 'Visible departments')}</span><div class="bl-chips">${departmentButtons('department-filter', ownDepartments(), visibleDepartments(), changingDepartments)}</div></div>`;
}
function labelDepartmentRows() {
  if (st.gate !== 'app' || visibleDepartments().length < 2) return;
  const records = new Map(D.rec.map(r => [r.id,r.department]));
  for (const el of app().querySelectorAll('.bl-who,.bl-rec[data-rec],.bl-task[data-trec]')) {
    const d = el.dataset, obj = d.ani ? anById(d.ani) : d.plc || d.pickplc ? plById(d.plc || d.pickplc) : d.drug ? drBy(d.drug) : null;
    const badge = deptBadge(obj?.department || records.get(d.rec || d.trec));
    const label = el.querySelector('b,.who');
    // A place named like its department («Ptaszarnia») needs no badge repeating the name.
    if (badge && label && d.plc && [obj?.department, departmentName(obj?.department), obj?.department === 'ptaszarnia' ? 'ptaszarnia' : ''].some(n => n && n.toLowerCase() === label.textContent.trim().toLowerCase())) continue;
    if (badge && label && !label.querySelector('.department-badge')) label.insertAdjacentHTML('beforeend', badge);
  }
}
addEventListener('DOMContentLoaded', () => {
  const draw = render;
  render = function () { draw(); labelDepartmentRows(); };
  render();
});
