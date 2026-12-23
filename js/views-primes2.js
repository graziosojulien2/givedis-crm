/* =====================================================================
   GIVEDIS CRM — PRIMES (règles GIVEDIS OS)
   Clients actifs (+ prime mensuelle et prime fidélité) · Prime marge ·
   Simulateur · Clôture des primes et état à verser · Feuille d'objectifs
   à signer · Objectifs au % · Rentabilité sur 3 ans
   ===================================================================== */
(function(){
'use strict';
const e = U.esc;
const V = window.VIEWS, ACT = window.ACT;
const moisClos = () => { const m = C.dernierMois(); return m < U.curMk() ? m : U.addM(U.curMk(), -1); };
const comsPrime = () => (M.terrain().length ? M.terrain() : M.coms());
const imprimer = () => `<button class="btn" onclick="window.print()">${U.icon('print')} Imprimer / PDF</button>`;
const entete = (titre, sous) => `<div class="card" style="border-top:5px solid var(--blue)"><div class="row between"><div><div class="eyebrow">${e(sous || '')}</div><h2>${e(titre)}</h2></div><img src="assets/logo-givedis.png" alt="GIVEDIS" style="height:30px"></div>
  <div class="hint" style="margin-top:4px">Édité le ${U.fdateL(U.todayIso())} par ${e(A.current.nom)}</div></div>`;

/* =================== CLIENTS ACTIFS =================== */
V.actifs = {eyebrow:'Performance', title:'Clients actifs', render(){
  const y = UI.get('ac_year', U.curYear()), coms = M.coms(), s = M.seuil(), lim = y === U.curYear() ? moisClos() : y + '-12';
  const months = U.monthsOfYear(y), PA = S.d.primeActifs || {}, PF = M.confFidelite();
  const com = coms.some(c => c.code === UI.get('ac_com')) ? UI.get('ac_com') : (coms[0] || {}).code;
  const ligne = c => months.map(m => {
    if(m > lim) return null;
    const cl = M.clientsDe(c.code, m), act = cl.filter(x => M.caMois(x.code, m) >= s).length;
    const actP = cl.filter(x => M.caMois(x.code, U.addM(m, -12)) >= s).length;
    return {m, act, actP, ach:cl.filter(x => M.caMois(x.code, m) > 0).length};
  });
  const T = coms.map(c => ({c, l:ligne(c), fid:M.clientsDe(c.code, lim).filter(x => M.fidelise(x, y, PF.minMois)).length}));
  const det = M.clientsDe(com, lim).map(c => ({c, ms:months.map(m => m > lim ? null : M.caMois(c.code, m))})).filter(x => x.ms.some(v => v > 0)).sort((a, b) => U.sum(b.ms.filter(Boolean)) - U.sum(a.ms.filter(Boolean)));
  const ed = A.canEdit('regles');
  return `<div class="filters">${UI.selYear('ac_year')}<span class="spacer"></span><span class="hint">Client actif = au moins ${U.eur(s)} de commandes dans le mois, dans le portefeuille du mois · comparaison N-1 à périmètre constant</span></div>
  <div class="card flush"><div class="card-h"><div><div class="eyebrow">Exercice ${y}</div><h3>Clients actifs par mois</h3></div></div>
    <div class="tbl-wrap"><table class="t"><thead><tr><th>Portefeuille</th>${months.map(m => `<th class="num">${U.MOISC[+m.slice(5) - 1]}</th>`).join('')}<th class="num">Moyenne</th><th class="num">Fidélisés</th></tr></thead><tbody>
    ${T.map(x => { const ok = x.l.filter(Boolean); return `<tr><td><b>${e(x.c.nom)}</b>${x.c.comptoir ? ' <span class="tag">sans prime</span>' : ''}</td>${x.l.map(v => v ? `<td class="num"><b>${v.act}</b><div class="hint">${v.actP} en N-1</div></td>` : '<td class="num mute">—</td>').join('')}
      <td class="num"><b>${ok.length ? U.num1(U.sum(ok, v => v.act) / ok.length) : '—'}</b><div class="hint">${ok.length ? U.num1(U.sum(ok, v => v.actP) / ok.length) + ' en N-1' : ''}</div></td><td class="num"><b>${x.fid}</b></td></tr>`; }).join('')}
    </tbody></table></div></div>
  <div class="grid g2">
    <div class="card"><h3 style="margin-bottom:10px">Évolution</h3>${U.chart(months.map(m => U.MOISC[+m.slice(5) - 1]), T.map((x, i) => ({name:x.c.nom, values:x.l.map(v => v ? v.act : null), color:[U.COL.blue, U.COL.orange, U.COL.green, U.COL.steel][i % 4]})), {h:230})}</div>
    <div class="card"><h3 style="margin-bottom:10px">Pour fixer l'objectif ${+y + 1}</h3>
      <table class="t"><thead><tr><th>Portefeuille</th><th class="num">Moyenne ${y}</th><th class="num">Meilleur mois</th><th class="num">Plus faible</th></tr></thead><tbody>
      ${T.map(x => { const v = x.l.filter(Boolean).map(z => z.act); return `<tr><td>${e(x.c.nom)}</td><td class="num"><b>${v.length ? U.num1(U.sum(v) / v.length) : '—'}</b></td><td class="num">${v.length ? Math.max(...v) : '—'}</td><td class="num">${v.length ? Math.min(...v) : '—'}</td></tr>`; }).join('')}</tbody></table>
      <p class="hint">Mois en cours jugé une fois clos. Le magasin est suivi sans prime.</p></div>
  </div>
  <div class="card"><div class="card-h"><div><div class="eyebrow">Réglages ${ed ? '' : '· consultation'}</div><h3>Primes clients actifs et fidélité</h3></div></div>
    <div class="grid g2">
      <div><label class="row" style="gap:8px;margin-bottom:8px"><input type="checkbox" ${PA.actif ? 'checked' : ''} ${ed ? '' : 'disabled'} onchange="ACT.setPA('actif',this.checked)"> <b>Prime mensuelle « clients actifs »</b> (tout ou rien, soumise à l'objectif CA du mois)</label>
        <table class="t"><thead><tr><th>Portefeuille</th><th class="num">Cible (clients actifs)</th><th class="num">Montant €</th></tr></thead><tbody>
        ${comsPrime().map(c => { const r = (PA.coms || {})[c.code] || {}; return `<tr><td>${e(c.nom)}</td><td class="num"><input type="number" class="num" style="width:90px" value="${r.cible ?? ''}" ${ed ? '' : 'disabled'} onchange="ACT.setPA('cible',this.value,'${c.code}')"></td><td class="num"><input type="number" class="num" style="width:90px" value="${r.montant ?? ''}" ${ed ? '' : 'disabled'} onchange="ACT.setPA('montant',this.value,'${c.code}')"></td></tr>`; }).join('')}</tbody></table></div>
      <div><label class="row" style="gap:8px;margin-bottom:8px"><input type="checkbox" ${PF.actif ? 'checked' : ''} ${ed ? '' : 'disabled'} onchange="ACT.setPF('actif',this.checked)"> <b>Prime annuelle « clients fidélisés »</b> (soumise à l'objectif CA annuel)</label>
        <label class="f"><span>Nombre de mois minimum (facultatif)</span><input type="number" style="width:120px" value="${PF.minMois || ''}" ${ed ? '' : 'disabled'} onchange="ACT.setPF('minMois',this.value)"></label>
        <table class="t"><thead><tr><th>Portefeuille</th><th class="num">Clients fidélisés visés</th><th class="num">Montant €</th></tr></thead><tbody>
        ${comsPrime().map(c => { const r = (PF.coms || {})[c.code] || {}; return `<tr><td>${e(c.nom)}</td><td class="num"><input type="number" class="num" style="width:90px" value="${r.cible ?? ''}" ${ed ? '' : 'disabled'} onchange="ACT.setPF('cible',this.value,'${c.code}')"></td><td class="num"><input type="number" class="num" style="width:90px" value="${r.montant ?? ''}" ${ed ? '' : 'disabled'} onchange="ACT.setPF('montant',this.value,'${c.code}')"></td></tr>`; }).join('')}</tbody></table></div>
    </div>
    <label class="f" style="margin-top:12px"><span>Seuil d'un client actif (et d'un nouveau client)</span><input type="number" style="width:140px" value="${s}" ${ed ? '' : 'disabled'} onchange="ACT.setSeuil(this.value)"></label></div>
  <div class="card flush"><div class="card-h"><div><div class="eyebrow">Détail · ✓ = au moins ${U.eur(s)}</div><h3>Clients de ${e(C.nomCom(com))} mois par mois</h3></div>
    <select class="inline" onchange="UI.set('ac_com',this.value)">${coms.map(c => `<option value="${c.code}" ${c.code === com ? 'selected' : ''}>${e(c.nom)}</option>`).join('')}</select></div>
    <div class="tbl-wrap"><table class="heat"><thead><tr><th class="cl">Client</th>${months.map(m => `<th>${U.MOISC[+m.slice(5) - 1]}</th>`).join('')}<th>Fidélisé</th></tr></thead><tbody>
    ${det.slice(0, 150).map(x => `<tr><td class="cl"><a href="#/client/${x.c.code}">${e(x.c.nom)}</a></td>${x.ms.map(v => v == null ? '<td style="background:none"></td>' : v >= s ? `<td style="background:rgba(30,148,85,.75);color:#fff" title="${U.eur(v)}">✓</td>` : v > 0 ? `<td style="background:rgba(224,138,30,.25)" title="${U.eur(v)}">${U.num(v)}</td>` : '<td></td>').join('')}<td>${M.fidelise(x.c, y, PF.minMois) ? '<span class="tag green">oui</span>' : ''}</td></tr>`).join('')}
    </tbody></table></div>${det.length > 150 ? '<p class="hint" style="padding:0 18px 12px">Les 150 premiers clients sont affichés.</p>' : ''}</div>`;
}};
ACT.setPA = async (k, v, com) => { const P = S.d.primeActifs = S.d.primeActifs || {actif:false, coms:{}}; if(com){ P.coms[com] = P.coms[com] || {}; P.coms[com][k] = v === '' ? null : +v; } else P[k] = v; await S.save('primeActifs'); App.render(); };
ACT.setPF = async (k, v, com) => { const P = M.confFidelite(); P.coms = P.coms || {}; if(com){ P.coms[com] = P.coms[com] || {}; P.coms[com][k] = v === '' ? null : +v; } else P[k] = k === 'actif' ? v : (+v || 0); await S.save('primeFidelite'); App.render(); };
ACT.setSeuil = async v => { S.d.settings.seuilActif = +v || 250; await S.save('settings'); App.render(); };

/* =================== PRIME MARGE =================== */
V.primemarge = {eyebrow:'Performance', title:'Prime marge', render(){
  const y = UI.get('pm_year', U.curYear()), c = M.confPrimeMarge(y), ed = A.canEdit('regles'), dis = ed ? '' : 'disabled';
  const coms = comsPrime(), res = coms.map(x => ({c:x, r:M.primeMarge(x.code, y)}));
  const clo = (S.d.clotures || {})[y];
  const regleForm = (rg, pre) => `<div class="grid g4">
    <label class="f"><span>Calcul</span><select ${dis} onchange="ACT.setPM('${pre}type',this.value)"><option value="paliers" ${rg.type !== 'grille' ? 'selected' : ''}>Par paliers</option><option value="grille" ${rg.type === 'grille' ? 'selected' : ''}>Grille libre</option></select></label>
    ${rg.type === 'grille' ? `<div style="grid-column:span 2"><span class="hint">Grille : points gagnés → montant</span>${(rg.grille || []).map((g, i) => `<div class="row" style="flex-wrap:nowrap;margin-top:4px"><input type="number" step="0.1" class="num" style="width:90px" value="${g.pts}" ${dis} onchange="ACT.setPMG('${pre}',${i},'pts',this.value)"> pt → <input type="number" class="num" style="width:110px" value="${g.montant}" ${dis} onchange="ACT.setPMG('${pre}',${i},'montant',this.value)"> €</div>`).join('')}${ed ? `<button class="lnk small" onclick="ACT.setPMG('${pre}',-1)">+ ajouter une ligne</button>` : ''}</div>`
      : `<label class="f"><span>Tous les … points</span><input type="number" step="0.1" value="${rg.pas ?? 1}" ${dis} onchange="ACT.setPM('${pre}pas',this.value)"></label><label class="f"><span>… gagnés : montant (€)</span><input type="number" value="${rg.montant ?? ''}" placeholder="à définir" ${dis} onchange="ACT.setPM('${pre}montant',this.value)"></label>`}
    <label class="f"><span>Plafond (€, facultatif)</span><input type="number" value="${rg.plafond ?? ''}" ${dis} onchange="ACT.setPM('${pre}plafond',this.value)"></label></div>`;
  return `<div class="filters">${UI.selYear('pm_year')}<span class="spacer"></span>${clo && clo.primeMarge ? UI.tag('Exercice clôturé : primes figées', 'green') : ''}<span class="hint">Taux = marge totale ÷ CA total de l'exercice, comparé au taux de l'année précédente</span></div>
  <div class="grid g${Math.min(3, res.length)}" style="margin-bottom:16px">${res.map(({c:x, r}) => { const fig = clo && clo.primeMarge && clo.primeMarge[x.code]; const v = fig || r; return `<div class="kpi ${v.ecart == null ? '' : v.ecart >= 0 ? 'green' : 'red'}">
    <div class="lab">${e(x.nom)} · taux ${y}</div><div class="val">${v.taux == null ? '—' : U.pct(v.taux)}</div>
    <div class="sub">référence ${+y - 1} : ${v.ref == null ? '—' : U.pct(v.ref)} · <b class="${v.ecart >= 0 ? 'ok-t' : 'bad-t'}">${v.ecart == null ? '' : (v.ecart > 0 ? '+' : '') + U.num1(v.ecart) + ' pt'}</b></div>
    <div style="position:relative;height:8px;border-radius:4px;margin:8px 0 4px;background:linear-gradient(90deg,var(--red),#e9ecf2 50%,var(--green))"><span style="position:absolute;left:${U.clamp(50 + (v.ecart || 0) / 3 * 50, 0, 100)}%;top:-3px;width:3px;height:14px;background:var(--ink);border-radius:2px"></span></div>
    <div class="sub">Prime : <b>${U.eur(v.brut)}</b> ${!c.actif ? '(prime désactivée)' : v.porte && !v.porte.ok ? `<span class="bad-t">— objectif CA annuel ${U.pct(v.porte.val)} / ${v.porte.seuil} %</span>` : `→ due <b>${U.eur(v.du)}</b>`}</div></div>`; }).join('')}</div>
  <div class="card"><div class="card-h"><div><div class="eyebrow">Réglages ${y} ${ed ? '' : '· consultation'}</div><h3>Règle de la prime marge</h3></div></div>
    <label class="row" style="gap:8px;margin-bottom:10px"><input type="checkbox" ${c.actif ? 'checked' : ''} ${dis} onchange="ACT.setPM('actif',this.checked)"> Activer la prime marge ${y} (versée en fin d'année, si l'objectif CA annuel est atteint)</label>
    <label class="row" style="gap:8px;margin-bottom:10px"><input type="checkbox" ${c.memePourTous !== false ? 'checked' : ''} ${dis} onchange="ACT.setPM('memePourTous',this.checked)"> Même règle pour tous les commerciaux</label>
    ${c.memePourTous !== false ? regleForm(c.regle || {}, 'regle.') : ''}
    <table class="t" style="margin-top:8px"><thead><tr><th>Commercial</th><th class="num">Référence ${+y - 1} (auto)</th><th class="num">Référence retenue</th>${c.memePourTous === false ? '<th>Règle propre</th>' : ''}</tr></thead><tbody>
    ${coms.map(x => { const k = (c.coms || {})[x.code] || {}, r = C.caCom(x.code, U.monthsOfYear(String(+y - 1))); return `<tr><td><b>${e(x.nom)}</b></td><td class="num">${r.ca ? U.pct(r.marge / r.ca * 100) : '—'}</td>
      <td class="num"><input type="number" step="0.01" class="num" style="width:100px" value="${k.ref ?? ''}" placeholder="auto" ${dis} onchange="ACT.setPM('coms.${x.code}.ref',this.value)"> %</td>
      ${c.memePourTous === false ? `<td>${regleForm(k.regle || {}, 'coms.' + x.code + '.regle.')}</td>` : ''}</tr>`; }).join('')}</tbody></table>
    <p class="hint">Exemple : « tous les 1 point gagné : 500 € » → +1 pt = 500 €, +2 pts = 1 000 €, +3 pts = 1 500 €.</p></div>`;
}};
const setPath = (o, path, v) => { const k = path.split('.'); let x = o; k.slice(0, -1).forEach(p => x = x[p] = x[p] || {}); x[k[k.length - 1]] = v; };
ACT.setPM = async (path, v) => {
  const c = M.confPrimeMarge(UI.get('pm_year', U.curYear()));
  const num = /pas|montant|plafond|ref/.test(path.split('.').pop());
  setPath(c, path, typeof v === 'boolean' ? v : num ? (v === '' ? null : +v) : v);
  await S.save('primeMarge'); App.render();
};
ACT.setPMG = async (pre, i, k, v) => {
  const c = M.confPrimeMarge(UI.get('pm_year', U.curYear()));
  let rg = c; pre.split('.').filter(Boolean).forEach(p => rg = rg[p] = rg[p] || {});
  rg.grille = rg.grille || [];
  if(i < 0) rg.grille.push({pts:(rg.grille.length + 1), montant:0}); else rg.grille[i][k] = +v || 0;
  await S.save('primeMarge'); App.render();
};

/* =================== CLÔTURE + ÉTAT À VERSER =================== */
ACT.cloturer = mk => U.confirm(`Clôturer les primes de ${U.monthLabel(mk)} ? Elles seront figées, même si une règle ou un chiffre change ensuite.`, async () => {
  const primes = {}; comsPrime().forEach(c => { const p = M.calcPrime(c.code, mk, {live:true}); primes[c.code] = JSON.parse(JSON.stringify({total:p.total, potentiel:p.potentiel, gateOk:p.gateOk, gateVal:p.gateVal, gateSeuil:p.gateSeuil, gateActif:p.gateActif, obj:p.obj, st:{ca:p.st.ca, marge:p.st.marge, txmarge:p.st.txmarge, visites:p.st.visites, nouveaux:p.st.nouveaux, actifs:p.st.actifs},
    lignes:p.lignes.map(l => ({label:l.label, type:l.type, mode:l.mode, valeur:l.valeur, cible:l.cible, taux:l.taux, montant:l.montant, montant_du:l.montant_du, sansObjectif:l.sansObjectif}))})); });
  S.d.clotures[mk] = {le:new Date().toISOString(), par:A.current.nom, primes};
  await S.save('clotures'); U.toast('Primes de ' + U.monthLabel(mk) + ' clôturées.', 'ok'); App.render();
}, 'Clôturer');
ACT.rouvrir = k => U.confirm('Rouvrir ? Les primes seront recalculées avec les règles et chiffres actuels.', async () => { delete S.d.clotures[k]; await S.save('clotures'); App.render(); }, 'Rouvrir');
ACT.cloturerAn = y => U.confirm(`Clôturer l'exercice ${y} ? La prime marge et la prime fidélité seront figées.`, async () => {
  const pm = {}, fi = {}; comsPrime().forEach(c => { const a = M.primeMarge(c.code, String(y)), b = M.primeFidelite(c.code, String(y)); pm[c.code] = {taux:a.taux, ref:a.ref, ecart:a.ecart, brut:a.brut, du:a.du, porte:a.porte}; fi[c.code] = {nb:b.nb, cible:b.cible, montant:b.montant, brut:b.brut, du:b.du, porte:b.porte}; });
  S.d.clotures[y] = {le:new Date().toISOString(), par:A.current.nom, primeMarge:pm, fidelite:fi};
  await S.save('clotures'); U.toast('Exercice ' + y + ' clôturé.', 'ok'); App.render();
}, 'Clôturer');
const barreCloture = mk => {
  const clo = (S.d.clotures || {})[mk], y = mk.slice(0, 4), cloY = (S.d.clotures || {})[y], ed = A.canEdit('cloture');
  return `<div class="card no-print" style="border-top-color:${clo ? 'var(--green)' : 'var(--orange)'};padding:12px 18px"><div class="row">
    ${clo ? `${UI.tag('Mois clôturé', 'green')} <span class="small">le ${U.fdate(clo.le.slice(0, 10))} par ${e(clo.par || '')} — primes figées</span>` : `${UI.tag('Mois ouvert', 'orange')} <span class="small">calcul en direct${mk >= U.curMk() ? ' (mois en cours, provisoire)' : ''}</span>`}
    <span class="spacer"></span>
    ${ed ? (clo ? `<button class="btn ghost sm" onclick="ACT.rouvrir('${mk}')">Rouvrir</button>` : mk < U.curMk() ? `<button class="btn sm" onclick="ACT.cloturer('${mk}')">${U.icon('lock')} Clôturer ${U.monthLabel(mk).toLowerCase()}</button>` : '') : ''}
    ${clo ? `<a class="btn ghost sm" href="#/primes/etat/${mk}">${U.icon('print')} État des primes à verser</a>` : ''}
    ${ed ? (cloY && cloY.primeMarge ? `<a class="btn ghost sm" href="#/primes/etat/${y}">${U.icon('print')} État annuel ${y}</a> <button class="btn ghost sm" onclick="ACT.rouvrir('${y}')">Rouvrir ${y}</button>` : (y < U.curYear() || mk.endsWith('-12')) ? `<button class="btn ghost sm" onclick="ACT.cloturerAn('${y}')">Clôturer l'exercice ${y}</button>` : '') : ''}
  </div></div>`;
};
function etat(k){
  const clo = (S.d.clotures || {})[k];
  if(!clo) return `<div class="card">${U.empty('Période non clôturée : l\'état ne peut être édité que pour un mois ou un exercice clôturé.', 'lock')}</div>`;
  const annuel = k.length === 4, coms = comsPrime();
  const pages = coms.map(c => {
    if(annuel){ const a = (clo.primeMarge || {})[c.code] || {}, b = (clo.fidelite || {})[c.code] || {};
      return `<section class="pf-sec"><div class="card"><h3>${e(c.nom)} — primes annuelles ${k}</h3>
        <table class="t"><thead><tr><th>Prime</th><th>Détail</th><th class="num">Brut</th><th class="num">À verser</th></tr></thead><tbody>
        <tr><td>Prime marge</td><td class="small">taux ${a.taux == null ? '—' : U.pct(a.taux)} / réf. ${a.ref == null ? '—' : U.pct(a.ref)} (${a.ecart == null ? '—' : (a.ecart > 0 ? '+' : '') + U.num1(a.ecart) + ' pt'})${a.porte && !a.porte.ok ? ' · objectif annuel non atteint' : ''}</td><td class="num">${U.eur(a.brut || 0)}</td><td class="num"><b>${U.eur(a.du || 0)}</b></td></tr>
        <tr><td>Prime fidélité</td><td class="small">${b.nb ?? 0} clients fidélisés / ${b.cible || '—'} visés${b.porte && !b.porte.ok ? ' · objectif annuel non atteint' : ''}</td><td class="num">${U.eur(b.brut || 0)}</td><td class="num"><b>${U.eur(b.du || 0)}</b></td></tr></tbody>
        <tfoot><tr><td colspan="3">Total à verser</td><td class="num">${U.eur((a.du || 0) + (b.du || 0))}</td></tr></tfoot></table>${visas(c)}</div></section>`; }
    const p = (clo.primes || {})[c.code]; if(!p) return '';
    return `<section class="pf-sec"><div class="card"><h3>${e(c.nom)} — ${U.monthLabel(k)}</h3>
      <p class="small">CA ${U.eur(p.st.ca)} · objectif ${U.eur(p.obj.ca)} (${p.obj.ca ? U.pct(p.st.ca / p.obj.ca * 100) : '—'})${p.gateActif ? ` · porte ${p.gateOk ? 'atteinte' : '<b class="bad-t">non atteinte</b>'} (${U.pct(p.gateVal)} / ${p.gateSeuil} %)` : ''}</p>
      <table class="t"><thead><tr><th>Critère</th><th class="num">Réalisé</th><th class="num">Cible</th><th class="num">Barème</th><th class="num">À verser</th></tr></thead><tbody>
      ${p.lignes.map(l => `<tr><td>${e(l.label)}</td><td class="num">${M.fmtCrit(l, l.valeur)}</td><td class="num">${l.sansObjectif ? '—' : M.fmtCrit(l, l.cible)}</td><td class="num">${U.eur(l.montant)}</td><td class="num"><b>${U.eur(l.montant_du)}</b></td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="4">Total brut à verser</td><td class="num">${U.eur(p.total)}</td></tr></tfoot></table>${visas(c)}</div></section>`;
  }).join('');
  const tot = annuel ? U.sum(coms, c => (((clo.primeMarge || {})[c.code] || {}).du || 0) + (((clo.fidelite || {})[c.code] || {}).du || 0)) : U.sum(coms, c => ((clo.primes || {})[c.code] || {}).total || 0);
  return `<div class="row no-print" style="margin-bottom:12px"><a class="btn ghost" href="#/primes">${U.icon('arrowL')} Retour aux primes</a>${imprimer()}</div>
    <div class="pf-print">${entete('État des primes à verser — ' + (annuel ? 'exercice ' + k : U.monthLabel(k)), 'Pour la comptabilité · période clôturée le ' + U.fdate(clo.le.slice(0, 10)))}
    <div class="card"><b>Total général à verser : ${U.eur(tot)}</b> <span class="hint">(${coms.length} commerciaux)</span></div>${pages}</div>`;
}
const visas = c => `<div class="grid g3" style="margin-top:18px">${['Le commercial · ' + c.nom, 'La direction', 'La comptabilité'].map(x => `<div style="border:1px dashed var(--line2);border-radius:8px;padding:10px;min-height:80px"><div class="hint">Visa — ${e(x)}</div></div>`).join('')}</div>`;
/* Branche l'onglet Primes : barre de clôture + route de l'état */
const primesOrig = V.primes.render;
V.primes.render = p => {
  if(p && p[0] === 'etat') return etat(p[1]);
  const def = C.dernierMois() < U.curMk() ? C.dernierMois() : U.addM(U.curMk(), U.today().getDate() < 8 ? -1 : 0);
  return barreCloture(UI.get('pr_mois', def)) + primesOrig(p) + annuelles();
};
function annuelles(){
  const y = U.curYear(), coms = comsPrime(), PM = M.confPrimeMarge(y), PF = M.confFidelite();
  if(!PM.actif && !PF.actif && !(S.d.primeActifs || {}).actif) return '';
  return `<div class="card flush"><div class="card-h"><div><div class="eyebrow">Primes de fin d'année ${y}</div><h3>Prime marge et prime fidélité</h3></div></div>
    <div class="tbl-wrap"><table class="t"><thead><tr><th>Commercial</th><th class="num">Prime marge</th><th class="num">Prime fidélité</th><th>Porte annuelle (objectif CA)</th></tr></thead><tbody>
    ${coms.map(c => { const a = M.primeMarge(c.code, y), b = M.primeFidelite(c.code, y); return `<tr><td><b>${e(c.nom)}</b></td><td class="num">${PM.actif ? U.eur(a.du) + ` <span class="hint">brut ${U.eur(a.brut)}</span>` : '<span class="mute">désactivée</span>'}</td>
      <td class="num">${PF.actif ? U.eur(b.du) + ` <span class="hint">${b.nb} / ${b.cible || '—'}</span>` : '<span class="mute">désactivée</span>'}</td><td>${a.porte.objCA ? U.progress(a.porte.val, a.porte.ok ? 'ok' : 'warn') + `<span class="hint">${U.pct(a.porte.val)} de ${U.eur(a.porte.objCA)}</span>` : '<span class="mute">objectif non saisi</span>'}</td></tr>`; }).join('')}</tbody></table></div></div>`;
}

/* =================== SIMULATEUR =================== */
const SIMK = 'gcrm_simulateur';
const simCharger = () => { try { const x = JSON.parse(localStorage.getItem(SIMK) || 'null'); if(x) return x; } catch(err){} return {primes:JSON.parse(JSON.stringify(S.d.primes)), actifs:JSON.parse(JSON.stringify(S.d.primeActifs || {actif:false, coms:{}})), marge:JSON.parse(JSON.stringify(M.confPrimeMarge(U.curYear()))), fidelite:JSON.parse(JSON.stringify(M.confFidelite()))}; };
const simSave = x => { try { localStorage.setItem(SIMK, JSON.stringify(x)); } catch(err){} };
V.simulateur = {eyebrow:'Performance', title:'Simulateur de primes', render(){
  const sim = simCharger(), y = UI.get('si_year', U.curYear()), lim = y === U.curYear() ? moisClos() : y + '-12';
  const months = U.monthsOfYear(y).filter(m => m <= lim), coms = comsPrime();
  const calc = (regles, actifs) => coms.map(c => ({c, m:months.map(m => M.calcPrime(c.code, m, {live:true, regles, actifs}).total)}));
  const act = calc(S.d.primes, S.d.primeActifs), sc = calc(sim.primes, sim.actifs);
  const an = (conf, fid) => coms.map(c => ({m:M.primeMarge(c.code, y, conf).du, f:M.primeFidelite(c.code, y, fid).du}));
  const anA = an(M.confPrimeMarge(y), M.confFidelite()), anS = an(Object.assign({}, sim.marge, {actif:true}), Object.assign({}, sim.fidelite, {actif:true}));
  const tot = (rows, a) => U.sum(rows, r => U.sum(r.m)) + U.sum(a, x => x.m + x.f);
  const P = sim.primes;
  return `<div class="filters no-print">${UI.selYear('si_year')}<span class="spacer"></span><button class="btn ghost" onclick="ACT.simReset()">Repartir des règles actuelles</button>${imprimer()}</div>
  <div class="note blue no-print" style="margin-bottom:16px">Teste un jeu de règles sur les <b>vrais chiffres</b> de ${y} (mois clos jusqu'à ${U.monthLabel(lim).toLowerCase()}), sans rien activer ni modifier. Le brouillon est gardé sur ce poste.</div>
  <div class="grid g3" style="margin-bottom:16px">${UI.kpi('Coût avec les règles actuelles', U.eur(tot(act, anA)), 'primes mensuelles + annuelles')}${UI.kpi('Coût du scénario', U.eur(tot(sc, anS)), '', 'orange')}${UI.kpi('Écart', (tot(sc, anS) - tot(act, anA) >= 0 ? '+' : '') + U.eur(tot(sc, anS) - tot(act, anA)), '', tot(sc, anS) > tot(act, anA) ? 'red' : 'green')}</div>
  <div class="card no-print"><h3 style="margin-bottom:10px">Scénario</h3>
    <div class="grid g3"><label class="row" style="gap:8px"><input type="checkbox" ${P.gate && P.gate.actif ? 'checked' : ''} onchange="ACT.sim('primes.gate.actif',this.checked)"> Porte de l'objectif CA</label>
      <label class="f"><span>Porte : % de l'objectif du mois</span><input type="number" value="${(P.gate || {}).seuil ?? 100}" onchange="ACT.sim('primes.gate.seuil',+this.value)"></label>
      <label class="f"><span>Calcul</span><select onchange="ACT.sim('primes.proratisation',this.value==='1')"><option value="1" ${P.proratisation ? 'selected' : ''}>Proratisé</option><option value="0" ${!P.proratisation ? 'selected' : ''}>Tout ou rien</option></select></label></div>
    <table class="t"><thead><tr><th>Critère</th><th class="num">Cible</th><th class="num">Montant</th><th>Actif</th></tr></thead><tbody>${P.criteres.map((c, i) => `<tr><td>${e(c.label)}</td><td class="num">${c.cibleSource && c.cibleSource !== 'fixe' ? '<span class="hint">objectif du mois</span>' : `<input type="number" class="num" style="width:100px" value="${c.cible}" onchange="ACT.sim('primes.criteres.${i}.cible',+this.value)">`}</td><td class="num"><input type="number" class="num" style="width:100px" value="${c.montant}" onchange="ACT.sim('primes.criteres.${i}.montant',+this.value)"></td><td><input type="checkbox" ${c.actif !== false ? 'checked' : ''} onchange="ACT.sim('primes.criteres.${i}.actif',this.checked)"></td></tr>`).join('')}</tbody></table>
    <div class="grid g3" style="margin-top:12px">
      <div><label class="row" style="gap:8px"><input type="checkbox" ${sim.actifs.actif ? 'checked' : ''} onchange="ACT.sim('actifs.actif',this.checked)"> <b>Prime clients actifs</b></label>${coms.map(c => `<div class="row small" style="flex-wrap:nowrap;margin-top:4px">${e(c.nom)} : cible <input type="number" style="width:70px" value="${((sim.actifs.coms || {})[c.code] || {}).cible ?? ''}" onchange="ACT.sim('actifs.coms.${c.code}.cible',+this.value)"> → <input type="number" style="width:80px" value="${((sim.actifs.coms || {})[c.code] || {}).montant ?? ''}" onchange="ACT.sim('actifs.coms.${c.code}.montant',+this.value)"> €</div>`).join('')}</div>
      <div><b>Prime marge</b><div class="row small" style="flex-wrap:nowrap;margin-top:4px">tous les <input type="number" step="0.1" style="width:60px" value="${(sim.marge.regle || {}).pas ?? 1}" onchange="ACT.sim('marge.regle.pas',+this.value)"> pt : <input type="number" style="width:80px" value="${(sim.marge.regle || {}).montant ?? ''}" onchange="ACT.sim('marge.regle.montant',+this.value)"> €</div></div>
      <div><b>Prime fidélité</b>${coms.map(c => `<div class="row small" style="flex-wrap:nowrap;margin-top:4px">${e(c.nom)} : <input type="number" style="width:60px" value="${((sim.fidelite.coms || {})[c.code] || {}).cible ?? ''}" onchange="ACT.sim('fidelite.coms.${c.code}.cible',+this.value)"> clients → <input type="number" style="width:80px" value="${((sim.fidelite.coms || {})[c.code] || {}).montant ?? ''}" onchange="ACT.sim('fidelite.coms.${c.code}.montant',+this.value)"> €</div>`).join('')}</div></div></div>
  <div class="pf-print">${entete('Simulation des primes ' + y, 'Pour la direction')}
  <div class="card flush"><div class="tbl-wrap"><table class="t"><thead><tr><th>Commercial</th>${months.map(m => `<th class="num">${U.MOISC[+m.slice(5) - 1]}</th>`).join('')}<th class="num">Fin d'année</th><th class="num">Total</th></tr></thead><tbody>
    ${coms.map((c, i) => `<tr><td><b>${e(c.nom)}</b><div class="hint">actuel</div></td>${act[i].m.map(v => `<td class="num mute">${U.num(v)}</td>`).join('')}<td class="num mute">${U.num(anA[i].m + anA[i].f)}</td><td class="num">${U.eur(U.sum(act[i].m) + anA[i].m + anA[i].f)}</td></tr>
      <tr><td><div class="hint" style="color:var(--orange-d)">scénario</div></td>${sc[i].m.map((v, j) => `<td class="num"><b class="${v > act[i].m[j] ? 'bad-t' : v < act[i].m[j] ? 'ok-t' : ''}">${U.num(v)}</b></td>`).join('')}<td class="num"><b>${U.num(anS[i].m + anS[i].f)}</b></td><td class="num"><b>${U.eur(U.sum(sc[i].m) + anS[i].m + anS[i].f)}</b></td></tr>`).join('')}
  </tbody></table></div></div></div>`;
}};
ACT.sim = (path, v) => { const s = simCharger(); setPath(s, path, v); simSave(s); App.render(); };
ACT.simReset = () => { try { localStorage.removeItem(SIMK); } catch(err){} App.render(); };

/* =================== OBJECTIFS : % de progression, objectif global, feuille à signer =================== */
const objOrig = V.objectifs.render;
V.objectifs.render = p => {
  if(p && p[0] === 'feuille') return feuille(p[1], p[2] || U.curYear());
  const y = UI.get('ob_year', U.curYear()), ed = A.canEdit('objectifs'), dis = ed ? '' : 'disabled', yp = String(+y - 1);
  const coms = M.coms(), g = (S.d.objectifs.global || {})[y] || {};
  const reg = (S.d.objectifs.reglage || {})[y] || {};
  const base = com => { const ref = (S.d.portefeuilles[y] && S.d.portefeuilles[y].statut === 'valide') ? y + '-01' : U.curMk(); const cl = M.clientsDe(com, ref);
    return U.monthsOfYear(yp).map(m => U.sum(cl, c => M.caMois(c.code, m))); };
  const lignes = coms.map(c => { const b = base(c.code), tb = U.sum(b), pct = (reg[c.code] || {}).pctCa; return {c, b, tb, pct, obj:pct != null && pct !== '' ? tb * (1 + pct / 100) : null}; });
  const sumCom = U.sum(lignes.filter(l => !l.c.comptoir), l => +M.objAn(l.c.code, y).ca || 0);
  const top = `<div class="card"><div class="card-h"><div><div class="eyebrow">Exercice ${y} · à portefeuille égal</div><h3>Objectifs au % de progression</h3></div>
      <div class="row">${UI.selYear('ob_year')}<a class="btn ghost sm" href="#/objectifs/feuille/tous/${y}">${U.icon('print')} Feuilles d'objectifs à signer</a></div></div>
    <p class="small" style="margin-top:0">Base = CA ${yp} des clients du portefeuille ${y}${S.d.portefeuilles[y] && S.d.portefeuilles[y].statut === 'valide' ? ' (portefeuille validé)' : ' (portefeuille actuel)'}. Saisissez un % par commercial : l'objectif annuel et sa répartition mensuelle (saisonnalité ${yp}) sont calculés, puis appliqués d'un clic.</p>
    <div class="tbl-wrap"><table class="t"><thead><tr><th>Portefeuille</th><th class="num">Base CA ${yp}</th><th class="num">% de progression</th><th class="num">Objectif calculé</th><th class="num">Objectif actuel</th><th></th></tr></thead><tbody>
    ${lignes.map(l => `<tr><td><b>${e(l.c.nom)}</b></td><td class="num">${U.eur(l.tb)}</td><td class="num"><input type="number" step="0.1" class="num" style="width:90px" value="${l.pct ?? ''}" ${dis} onchange="ACT.setPct('${l.c.code}','${y}',this.value)"> %</td>
      <td class="num"><b>${l.obj != null ? U.eur(l.obj) : '—'}</b></td><td class="num">${U.eur(M.objAn(l.c.code, y).ca)}</td><td class="num">${ed && l.obj != null ? `<button class="btn sm" onclick="ACT.appliquerPct('${l.c.code}','${y}')">Appliquer</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div>
    <div class="grid g3" style="margin-top:14px;align-items:end">
      <label class="f"><span>Objectif global GIVEDIS ${y} (CA)</span><input type="number" value="${g.ca || ''}" ${dis} onchange="ACT.setGlobal('${y}',this.value)"></label>
      <div class="small">Commerciaux : <b>${U.eur(sumCom)}</b><br>Reste pour le magasin : <b>${g.ca ? U.eur(g.ca - sumCom) : '—'}</b></div>
      <div>${ed && g.ca ? `<button class="btn ghost" onclick="ACT.remplirMagasin('${y}')">Remplir l'objectif du magasin (global − commerciaux)</button>` : ''}</div></div></div>`;
  return top + objOrig(p);
};
ACT.setPct = async (com, y, v) => { const r = S.d.objectifs.reglage; r[y] = r[y] || {}; r[y][com] = Object.assign(r[y][com] || {}, {pctCa:v === '' ? null : +v, repartition:'saison'}); await S.save('objectifs'); App.render(); };
ACT.appliquerPct = (com, y) => {
  const yp = String(+y - 1), pct = +((S.d.objectifs.reglage[y] || {})[com] || {}).pctCa;
  const ref = (S.d.portefeuilles[y] && S.d.portefeuilles[y].statut === 'valide') ? y + '-01' : U.curMk(), cl = M.clientsDe(com, ref);
  const b = U.monthsOfYear(yp).map(m => U.sum(cl, c => M.caMois(c.code, m))), tb = U.sum(b), obj = Math.round(tb * (1 + pct / 100) / 100) * 100;
  U.confirm(`Appliquer un objectif annuel de ${U.eur(obj)} à ${e(C.nomCom(com))} (${pct >= 0 ? '+' : ''}${pct} % sur ${U.eur(tb)}) et le répartir par mois selon la saisonnalité ${yp} ?`, async () => {
    const o = S.d.objectifs; o.annuel[com] = o.annuel[com] || {}; o.annuel[com][y] = Object.assign(o.annuel[com][y] || {}, {ca:obj});
    o.mensuel[com] = o.mensuel[com] || {};
    U.monthsOfYear(y).forEach((m, i) => { o.mensuel[com][m] = Object.assign(o.mensuel[com][m] || {}, {ca: tb ? Math.round(obj * b[i] / tb) : Math.round(obj / 12)}); });
    await S.save('objectifs'); U.toast('Objectifs appliqués.', 'ok'); App.render();
  }, 'Appliquer');
};
ACT.setGlobal = async (y, v) => { S.d.objectifs.global[y] = Object.assign(S.d.objectifs.global[y] || {}, {ca:+v || 0}); await S.save('objectifs'); App.render(); };
ACT.remplirMagasin = async y => {
  const mag = M.coms().find(c => c.comptoir); if(!mag) return;
  const sumCom = U.sum(M.coms().filter(c => !c.comptoir), c => +M.objAn(c.code, y).ca || 0), v = (S.d.objectifs.global[y] || {}).ca - sumCom;
  const o = S.d.objectifs.annuel; o[mag.code] = o[mag.code] || {}; o[mag.code][y] = Object.assign(o[mag.code][y] || {}, {ca:Math.max(0, v)});
  await S.save('objectifs'); U.toast('Objectif du magasin : ' + U.eur(v), 'ok'); App.render();
};
function feuille(com, y){
  const coms = com === 'tous' ? comsPrime() : comsPrime().filter(c => c.code === com), P = S.d.primes, PA = S.d.primeActifs || {}, PM = M.confPrimeMarge(y), PF = M.confFidelite();
  const notice = c => `<h4 style="margin:14px 0 6px">Fonctionnement des primes</h4>
    <ol class="small" style="margin:0;padding-left:18px;line-height:1.6">
      <li><b>Porte d'entrée.</b> ${P.gate && P.gate.actif ? `Aucune prime mensuelle n'est versée si le CA du mois n'atteint pas <b>${P.gate.seuil} %</b> de l'objectif du mois. Les primes de fin d'année demandent ${P.gate.seuil} % de l'objectif CA annuel.` : 'Pas de porte : chaque critère est calculé seul.'}</li>
      <li><b>Prime principale, chaque mois.</b> Une fois la porte franchie, chaque critère atteint rapporte son montant${P.proratisation ? ' (au prorata de l\'atteinte, sauf critères « tout ou rien »)' : ' (tout ou rien)'} :
        <table class="t" style="margin:6px 0"><thead><tr><th>Critère</th><th class="num">Cible</th><th class="num">Montant</th><th>Calcul</th></tr></thead><tbody>${P.criteres.filter(x => x.actif !== false).map(x => `<tr><td>${e(x.label)}</td><td class="num">${x.cibleSource === 'objectifCA' ? 'objectif CA du mois' : x.cibleSource === 'objectifMarge' ? 'objectif marge du mois' : M.fmtCrit(x, x.cible)}</td><td class="num">${U.eur(x.montant)}</td><td>${(x.mode && x.mode !== 'auto' ? x.mode : P.proratisation ? 'prorata' : 'seuil') === 'seuil' ? 'tout ou rien' : 'au prorata'}</td></tr>`).join('')}</tbody></table></li>
      ${PA.actif && ((PA.coms || {})[c.code] || {}).montant ? `<li><b>Prime clients actifs (mensuelle).</b> ${U.eur(PA.coms[c.code].montant)} si au moins <b>${PA.coms[c.code].cible}</b> clients font ${U.eur(M.seuil())} ou plus dans le mois.</li>` : ''}
      ${PM.actif ? `<li><b>Prime marge (fin d'année).</b> Selon la progression du taux de marge de votre portefeuille face à ${+y - 1}${(PM.regle || {}).montant ? ` : ${U.eur(PM.regle.montant)} tous les ${PM.regle.pas || 1} point(s) gagné(s)` : ''}${(PM.regle || {}).plafond ? `, plafonnée à ${U.eur(PM.regle.plafond)}` : ''}.</li>` : ''}
      ${PF.actif && ((PF.coms || {})[c.code] || {}).montant ? `<li><b>Prime fidélité (fin d'année).</b> ${U.eur(PF.coms[c.code].montant)} si au moins <b>${PF.coms[c.code].cible}</b> clients ont commandé ${U.eur(M.seuil())} ou plus chaque mois depuis leur première commande de l'année.</li>` : ''}
    </ol>`;
  return `<div class="row no-print" style="margin-bottom:12px"><a class="btn ghost" href="#/objectifs">${U.icon('arrowL')} Retour aux objectifs</a>
    <select class="inline" onchange="App.go('#/objectifs/feuille/'+this.value+'/${y}')"><option value="tous">Toute l'équipe</option>${comsPrime().map(c => `<option value="${c.code}" ${c.code === com ? 'selected' : ''}>${e(c.nom)}</option>`).join('')}</select>${imprimer()}</div>
  <div class="pf-print">${coms.map(c => { const o = M.objAn(c.code, y); return `<section class="pf-sec">${entete('Feuille d\'objectifs ' + y + ' — ' + c.nom, 'À signer en début d\'exercice')}
    <div class="card"><div class="grid g2"><div><div class="hint">Objectif CA annuel</div><b style="font-size:26px">${U.eur(o.ca)}</b></div>${o.marge ? `<div><div class="hint">Objectif marge annuel</div><b style="font-size:26px">${U.eur(o.marge)}</b></div>` : ''}</div>
      <table class="t" style="margin-top:12px"><thead><tr>${U.monthsOfYear(y).map(m => `<th class="num">${U.MOISC[+m.slice(5) - 1]}</th>`).join('')}</tr></thead><tbody><tr>${U.monthsOfYear(y).map(m => `<td class="num">${U.num(M.objMois(c.code, m).ca)}</td>`).join('')}</tr></tbody></table>
      ${notice(c)}
      <div class="grid g2" style="margin-top:22px">${['Le commercial · ' + c.nom, 'La direction'].map(x => `<div style="border:1px dashed var(--line2);border-radius:8px;padding:10px;min-height:90px"><div class="hint">Lu et approuvé, date et signature — ${e(x)}</div></div>`).join('')}</div></div></section>`; }).join('')}</div>`;
}

/* =================== RENTABILITÉ SUR 3 ANS =================== */
const rentaOrig = V.rentabilite.render;
V.rentabilite.render = p => renta3() + rentaOrig(p);
function renta3(){
  const R = S.d.renta3 || {debut:'2025-10', pcts:[33, 66, 100]}, ed = A.canEdit('rentabilite'), lim = moisClos();
  const d0 = R.debut, y0 = +d0.slice(0, 4);
  const periodes = [{l:'Année 1', from:d0, to:(y0 + 1) + '-12', pct:R.pcts[0]}, {l:'Année 2', from:(y0 + 2) + '-01', to:(y0 + 2) + '-12', pct:R.pcts[1]}, {l:'Année 3', from:(y0 + 3) + '-01', to:(y0 + 3) + '-12', pct:R.pcts[2]}];
  const coms = comsPrime();
  const data = coms.map(c => {
    /* nouveaux clients (règle des 12 mois) depuis le départ, ouverts par ce commercial, hors exclusions manuelles */
    const conf = M.rentaConf(c.code);
    const cls = C.D.clients.filter(cl => { if(cl.rentaExclu && !conf.inclus.includes(cl.code)) return false; if(conf.exclus.includes(cl.code)) return false;
      for(let y = y0; y <= +U.curYear(); y++){ const m = M.moisNouveau(cl, String(y)); if(m && m >= d0 && M.proprietaireMois(cl, m) === c.code) return true; } return conf.inclus.includes(cl.code); });
    const per = periodes.map(pe => { const ms = U.rangeM(pe.from, pe.to).filter(m => m <= lim); const mg = U.sum(ms, m => U.sum(cls, cl => ((C.D.agg.cli[cl.code] || {})[m] || {}).marge || 0)), cout = U.sum(ms, m => M.coutMois(c.code, m));
      return Object.assign({}, pe, {mois:ms.length, marge:mg, cout, couv:cout ? mg / cout * 100 : null}); });
    const cum = {marge:U.sum(per, x => x.marge), cout:U.sum(per, x => x.cout)};
    return {c, cls, per, cum};
  });
  return `<div class="card"><div class="card-h"><div><div class="eyebrow">Objectif sur 3 ans · nouveaux clients depuis ${U.monthLabel(d0).toLowerCase()}</div><h3>Rentabilité des nouveaux clients</h3></div>
    ${ed ? `<div class="row small">Départ <input type="month" class="inline" value="${d0}" onchange="ACT.setR3('debut',this.value)"> paliers ${R.pcts.map((p, i) => `<input type="number" class="inline num" style="width:64px" value="${p}" onchange="ACT.setR3(${i},this.value)"> %`).join(' ')}</div>` : ''}</div>
    <p class="small" style="margin-top:0">Chaque commercial doit couvrir son coût mensuel avec la marge de ses <b>nouveaux clients</b> (règle des 12 mois) : ${periodes.map(x => `${x.l.toLowerCase()} (${U.monthShort(x.from)} → ${U.monthShort(x.to)}) ${x.pct} %`).join(', ')}. Mois clos uniquement.</p>
    <div class="tbl-wrap"><table class="t"><thead><tr><th>Commercial</th><th class="num">Nouveaux clients</th>${periodes.map(x => `<th class="num">${x.l}<div class="hint" style="text-transform:none;letter-spacing:0">cible ${x.pct} %</div></th>`).join('')}<th class="num">Cumul depuis le départ</th></tr></thead><tbody>
    ${data.map(x => `<tr><td><b>${e(x.c.nom)}</b></td><td class="num">${x.cls.length}</td>${x.per.map(pe => pe.mois ? `<td class="num"><b class="${pe.couv >= pe.pct ? 'ok-t' : 'bad-t'}">${U.pct(pe.couv)}</b><div class="hint">${U.eur(pe.marge)} / ${U.eur(pe.cout)} · ${pe.mois} mois</div>${U.progress(pe.pct ? pe.couv / pe.pct * 100 : 0, pe.couv >= pe.pct ? 'ok' : 'warn')}</td>` : '<td class="num mute">à venir</td>').join('')}
      <td class="num"><b>${x.cum.cout ? U.pct(x.cum.marge / x.cum.cout * 100) : '—'}</b><div class="hint">${U.eur(x.cum.marge)} de marge / ${U.eur(x.cum.cout)} de coût</div></td></tr>`).join('')}
    </tbody></table></div></div>`;
}
ACT.setR3 = async (k, v) => { const R = S.d.renta3 = S.d.renta3 || {debut:'2025-10', pcts:[33, 66, 100]}; if(k === 'debut') R.debut = v; else R.pcts[k] = +v || 0; await S.save('renta3'); App.render(); };
})();
