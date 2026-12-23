/* =====================================================================
   GIVEDIS CRM — PERFORMANCE
   Primes · Nouveaux clients · Rentabilité · Chiffres officiels · Règles de prime
   ===================================================================== */
(function(){
'use strict';
const e = U.esc;
const V = window.VIEWS, ACT = window.ACT;

/* =================== PRIMES =================== */
V.primes = {eyebrow:'Performance', title:'Primes', render(){
  const def = C.dernierMois() < U.curMk() ? C.dernierMois() : U.addM(U.curMk(), U.today().getDate() < 8 ? -1 : 0), mk = UI.get('pr_mois', def), y = mk.slice(0, 4), cur = U.curMk();
  const coms = M.terrain().length ? M.terrain() : M.coms();
  const P = S.d.primes;
  const res = coms.map(c => ({c, p:M.calcPrime(c.code, mk)}));
  const yearRows = coms.map(c => ({c, m:U.monthsOfYear(y).map(m => m <= cur ? M.calcPrime(c.code, m).total : null)}));
  return `<div class="filters">${UI.selMonth('pr_mois', def)}${mk === cur ? `<span class="tag orange">mois en cours : calcul provisoire</span>` : ''}<span class="spacer"></span><span class="hint">Calcul ${P.proratisation ? 'proratisé' : 'tout ou rien'}${P.gate && P.gate.actif ? ` · palier d'ouverture : ${P.gate.seuil} % de l'objectif CA` : ''}</span>${A.can('regles') ? `<a href="#/regles" class="btn ghost sm">${U.icon('sliders')} Règles</a>` : ''}</div>
  <div class="grid ${res.length > 1 ? 'g2' : ''}">${res.map(({c, p}) => `
    <div class="card" style="border-top:5px solid ${p.total ? 'var(--green)' : 'var(--steel-300)'}">
      <div class="card-h"><div><div class="eyebrow">${U.monthLabel(mk)}</div><h3>${e(c.nom)}</h3></div>
        <div class="num"><div style="font-family:var(--f-title);font-size:32px;font-weight:700;line-height:1">${U.eur(p.total)}</div><div class="hint">sur ${U.eur(p.potentiel)} possibles</div></div></div>
      ${p.gateActif ? `<div class="note ${p.gateOk ? 'blue' : 'orange'}" style="margin-bottom:12px">${p.gateOk ? U.icon('check') : U.icon('lock')} Palier d'ouverture : <b>${U.pct(p.gateVal)}</b> de l'objectif CA (${U.eur(p.st.ca)} / ${U.eur(p.obj.ca)}) — seuil ${p.gateSeuil} % ${p.gateOk ? '<b>atteint</b>' : '<b>non atteint</b> : aucune prime versée ce mois'}</div>` : ''}
      <table class="t"><thead><tr><th>Critère</th><th class="num">Réalisé</th><th class="num">Cible</th><th style="width:110px">Atteinte</th><th class="num">Prime</th></tr></thead><tbody>
      ${p.lignes.map(l => `<tr><td>${e(l.label)}${l.mode === 'seuil' ? ' ' + UI.tag('tout ou rien') : ''}${l.accorde ? ' ' + UI.tag('accordé à la main', 'green') : ''}${A.canEdit('regles') && !p.fige && l.id && l.id !== 'actifs' ? ` <button class="lnk small no-print" onclick="ACT.accorder('${mk}','${c.code}','${l.id}')">${l.accorde ? 'retirer' : 'accorder'}</button>` : ''}</td><td class="num"><b>${M.fmtCrit(l, l.valeur)}</b></td>
        <td class="num">${l.sansObjectif ? '<span class="warn-t">objectif à saisir</span>' : M.fmtCrit(l, l.cible)}</td>
        <td>${U.progress(l.taux, l.taux >= 100 ? 'ok' : l.taux >= 70 ? 'warn' : 'bad')}<div class="hint">${U.pct(Math.min(l.taux, 999))}</div></td>
        <td class="num"><b class="${l.montant_du ? 'ok-t' : 'mute'}">${U.eur(l.montant_du)}</b><div class="hint">/ ${U.eur(l.montant)}</div></td></tr>${nomsNouveaux(l, c.code, mk)}`).join('')}
      </tbody></table></div>`).join('')}</div>
  ${tableNouveaux(coms, y, cur)}
  <div class="card flush"><div class="card-h"><div><div class="eyebrow">Exercice ${y}</div><h3>Primes mois par mois</h3></div></div>
    <div class="tbl-wrap"><table class="t"><thead><tr><th>Commercial</th>${U.monthsOfYear(y).map(m => `<th class="num">${U.MOISC[+m.slice(5) - 1]}</th>`).join('')}<th class="num">Total</th></tr></thead><tbody>
    ${yearRows.map(r => `<tr><td><b>${e(r.c.nom)}</b></td>${r.m.map(v => `<td class="num">${v == null ? '<span class="mute">—</span>' : v ? U.eur(v) : '<span class="mute">0</span>'}</td>`).join('')}<td class="num"><b>${U.eur(U.sum(r.m.filter(v => v != null)))}</b></td></tr>`).join('')}
    </tbody></table></div></div>`;
}};

/* Noms des nouveaux clients sous les critères « nouveaux clients » */
const nomsNouveaux = (l, com, mk) => {
  if(!['nouveaux', 'nvxseuil'].includes(l.type)) return '';
  const liste = l.type === 'nvxseuil' ? M.nvxPrimes(com, mk, l.param) : M.nouveauxDuMois(com, mk);
  if(!liste.length) return '';
  return `<tr><td colspan="5" style="padding-top:0;border-top:0"><div class="small" style="display:flex;flex-wrap:wrap;gap:4px 12px;padding-left:10px;border-left:3px solid var(--line2)">${liste.map(x => `<span>${C.D.cli[x.client.code] ? `<a href="#/client/${x.client.code}">${e(x.client.nom)}</a>` : e(x.client.nom)} <span class="hint">${U.fdate(x.fa.date)} · ${U.eur(x.fa.ht)}</span></span>`).join('')}</div></td></tr>`;
};
/* Tableau de l'année : nouveaux clients de chaque mois, par commercial */
const tableNouveaux = (coms, y, cur) => {
  const ms = U.monthsOfYear(y).filter(m => m <= cur);
  return `<div class="card flush"><div class="card-h"><div><div class="eyebrow">Exercice ${y} · règle des 12 mois, au moins ${U.eur(M.seuil())} de 1re commande</div><h3>Nouveaux clients mois par mois</h3></div></div>
    <div class="tbl-wrap"><table class="t"><thead><tr><th>Mois</th>${coms.map(c => `<th>${e(c.nom)}</th>`).join('')}</tr></thead><tbody>
    ${ms.slice().reverse().map(m => `<tr><td><b>${U.monthLabel(m)}</b></td>${coms.map(c => { const l = M.nouveauxDuMois(c.code, m); return `<td class="small">${l.length ? `<b>${l.length}</b> · ` + l.map(x => C.D.cli[x.client.code] ? `<a href="#/client/${x.client.code}">${e(x.client.nom)}</a>` : e(x.client.nom)).join(', ') : '<span class="mute">—</span>'}</td>`; }).join('')}</tr>`).join('')}
    </tbody></table></div></div>`;
};
ACT.accorder = async (mk, com, id) => {
  const P = S.d.primes, a = (P.accordes = P.accordes || {}), m = (a[mk] = a[mk] || {}), l = (m[com] = m[com] || []);
  const i = l.indexOf(id); if(i >= 0) l.splice(i, 1); else l.push(id);
  if(!l.length) delete m[com]; if(!Object.keys(m).length) delete a[mk];
  await S.save('primes'); App.render();
};
/* =================== RÈGLES DE PRIME =================== */
V.regles = {eyebrow:'Performance · saisie', title:'Règles de prime', render(){
  const P = S.d.primes, ed = A.canEdit('regles');
  const dis = ed ? '' : 'disabled';
  return `<div class="note blue" style="margin-bottom:16px">Chaque critère rapporte un montant quand sa cible est atteinte. En mode <b>proratisé</b>, une cible atteinte à 80 % verse 80 % du montant ; en <b>tout ou rien</b>, seule la cible complète compte. Le <b>palier d'ouverture</b> bloque toutes les primes du mois si le CA n'atteint pas le pourcentage d'objectif indiqué.${ed ? '' : '<br>' + UI.lock() + ' Consultation seule.'}</div>
  <div class="grid g2">
    <div class="card"><h3 style="margin-bottom:12px">Réglages généraux</h3>
      <label class="f"><span>Mode de calcul</span><select id="gProrata" ${dis}><option value="1" ${P.proratisation ? 'selected' : ''}>Proratisé (part atteinte)</option><option value="0" ${!P.proratisation ? 'selected' : ''}>Tout ou rien (100 % ou 0)</option></select></label>
      <label class="row" style="gap:8px;margin-bottom:10px"><input type="checkbox" id="gActif" ${P.gate && P.gate.actif ? 'checked' : ''} ${dis}> Activer le palier d'ouverture</label>
      <label class="f"><span>Palier : % de l'objectif CA du mois à atteindre</span><input type="number" id="gSeuil" value="${P.gate ? P.gate.seuil : 80}" min="0" max="200" ${dis}></label></div>
    <div class="card"><h3 style="margin-bottom:12px">RDV qualifiés</h3><p class="hint" style="margin-top:0">Une visite compte comme « RDV qualifié » si son résultat ou son type est coché.</p>
      <div class="chk-g">Résultats</div><div class="perm-grid">${S.RESULTATS.map(r => `<label><input type="checkbox" class="rqR" value="${r.v}" ${(S.d.settings.rdvQualifie.resultats || []).includes(r.v) ? 'checked' : ''} ${dis}> ${r.v}</label>`).join('')}</div>
      <div class="chk-g">Types de visite</div><div class="perm-grid">${S.TYPES_VISITE.map(t => `<label><input type="checkbox" class="rqT" value="${t}" ${(S.d.settings.rdvQualifie.types || []).includes(t) ? 'checked' : ''} ${dis}> ${t}</label>`).join('')}</div></div>
  </div>
  <div class="card flush"><div class="card-h"><h3>Critères</h3>${ed ? `<button class="btn ghost sm" onclick="ACT.addCrit()">${U.icon('plus')} Ajouter un critère</button>` : ''}</div>
    <div class="tbl-wrap"><table class="t"><thead><tr><th>Actif</th><th>Libellé</th><th>Mesure</th><th>Cible</th><th class="num">Montant</th><th>Calcul</th><th>Paramètre</th><th></th></tr></thead><tbody>
    ${P.criteres.map((c, i) => `<tr data-i="${i}">
      <td><input type="checkbox" class="cA" ${c.actif !== false ? 'checked' : ''} ${dis}></td>
      <td><input class="cL" value="${e(c.label)}" ${dis} style="min-width:220px"></td>
      <td><select class="cT" ${dis}>${M.CRIT_TYPES.map(t => `<option value="${t.v}" ${t.v === c.type ? 'selected' : ''}>${t.l}</option>`).join('')}</select></td>
      <td><div class="row" style="flex-wrap:nowrap;gap:6px"><select class="cS inline" ${dis}><option value="fixe" ${c.cibleSource === 'fixe' || !c.cibleSource ? 'selected' : ''}>Fixe</option><option value="objectifCA" ${c.cibleSource === 'objectifCA' ? 'selected' : ''}>Objectif CA du mois</option><option value="objectifMarge" ${c.cibleSource === 'objectifMarge' ? 'selected' : ''}>Objectif marge du mois</option></select>
        <input type="number" class="cC num" value="${c.cible}" style="width:100px" ${dis}></div></td>
      <td><input type="number" class="cM num" value="${c.montant}" style="width:90px" ${dis}></td>
      <td><select class="cMo" ${dis}><option value="auto" ${c.mode === 'auto' || !c.mode ? 'selected' : ''}>Réglage général</option><option value="prorata" ${c.mode === 'prorata' ? 'selected' : ''}>Proratisé</option><option value="seuil" ${c.mode === 'seuil' ? 'selected' : ''}>Tout ou rien</option></select></td>
      <td><input type="number" class="cP num" value="${c.param || 0}" style="width:90px" title="Montant minimum de 1re facture (critère « nouveaux clients au-dessus d'un montant »)" ${dis}></td>
      <td>${ed ? `<button class="btn ghost icon sm" onclick="ACT.delCrit(${i})">${U.icon('trash')}</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div>
    ${ed ? `<div class="tbl-foot"><span>Potentiel mensuel : <b>${U.eur(U.sum(P.criteres.filter(c => c.actif !== false), c => c.montant))}</b> par commercial</span><span class="row"><button class="btn ghost sm" onclick="ACT.resetCrit()">Revenir aux règles par défaut</button><button class="btn" onclick="ACT.saveRegles()">${U.icon('save')} Enregistrer les règles</button></span></div>` : ''}</div>`;
}};
const readCrit = () => [...document.querySelectorAll('tr[data-i]')].map(tr => {
  const i = +tr.dataset.i, c = S.d.primes.criteres[i], q = s => tr.querySelector(s);
  return Object.assign({}, c, {actif:q('.cA').checked, label:q('.cL').value, type:q('.cT').value, cibleSource:q('.cS').value, cible:+q('.cC').value || 0, montant:+q('.cM').value || 0, mode:q('.cMo').value, param:+q('.cP').value || 0});
});
ACT.saveRegles = async () => {
  const P = S.d.primes;
  P.criteres = readCrit();
  P.proratisation = document.getElementById('gProrata').value === '1';
  P.gate = Object.assign(P.gate || {}, {actif:document.getElementById('gActif').checked, seuil:+document.getElementById('gSeuil').value || 0, type:'ca'});
  S.d.settings.rdvQualifie = {resultats:[...document.querySelectorAll('.rqR:checked')].map(x => x.value), types:[...document.querySelectorAll('.rqT:checked')].map(x => x.value)};
  await S.save('primes'); await S.save('settings'); U.toast('Règles enregistrées.', 'ok'); App.render();
};
ACT.addCrit = () => { S.d.primes.criteres = readCrit(); S.d.primes.criteres.push({id:'c_' + U.uid(), label:'Nouveau critère', type:'ca', cible:0, montant:100, actif:true, mode:'auto', param:0, cibleSource:'fixe'}); App.render(); };
ACT.delCrit = i => { S.d.primes.criteres = readCrit(); S.d.primes.criteres.splice(i, 1); App.render(); };
ACT.resetCrit = () => U.confirm('Remplacer tous les critères par les règles par défaut ?', () => { S.d.primes.criteres = JSON.parse(JSON.stringify(S.DEFAULT_CRITERES)); App.render(); });

/* =================== NOUVEAUX CLIENTS =================== */
V.nouveaux = {eyebrow:'Performance', title:'Nouveaux clients', render(){
  const k = 'nv_per', per = UI.periode(k), coms = UI.comFilter('nv_com');
  const list = M.nouveauxPeriode(coms, per.from, per.to).map(x => {
    const since = (C.D.byClient[x.client.code] || []).filter(d => (d.type === 'FA' || d.type === 'AV'));
    return Object.assign(x, {ca:U.sum(since, d => d.ht), marge:U.sum(since, d => d.marge), nb:since.filter(d => d.type === 'FA').length, last:C.D.derniereFacture[x.client.code]});
  });
  const seuil = (S.d.primes.criteres.find(c => c.type === 'nvxseuil') || {}).param || 800;
  const months = U.rangeM(U.mk(per.from), U.mk(per.to));
  const parCom = coms.map(c => ({c, n:list.filter(x => x.fa.commercial === c).length}));
  return `<div class="filters">${UI.selCom('nv_com')}${UI.selPeriode(k)}<span class="spacer"></span><span class="hint">Nouveau client = 1re commande de l'année de plus de ${U.eur(M.seuil())}, sans aucune commande dans les 12 mois d'avant · jamais un client du magasin</span></div>
  <div class="grid g4" style="margin-bottom:16px">
    ${UI.kpi('Nouveaux clients', U.num(list.length), 'sur la période')}
    ${UI.kpi('Au-dessus de ' + U.eur(seuil), U.num(list.filter(x => x.fa.ht >= seuil).length), 'de 1re facture', 'orange')}
    ${UI.kpi('CA généré', U.eur(U.sum(list, x => x.ca)), 'depuis leur ouverture', 'green')}
    ${UI.kpi('Fidélisés', U.num(list.filter(x => x.nb >= 3).length), '3 factures ou plus', 'kraft')}
  </div>
  <div class="grid g21">
    <div class="card flush">${UI.table('nouveaux', list, [
      {key:'nom', label:'Client', w:'220px', fmt:x => UI.cli(x.client.code) + `<div class="hint">${e(x.client.categorie)} · ${e(x.client.ville)}</div>`, get:x => x.client.nom},
      {key:'com', label:'Commercial', get:x => C.nomCom(x.fa.commercial), show:M.coms().length > 1},
      {key:'d', label:'1re facture', fmt:x => `${U.fdate(x.fa.date)}<div class="hint">${UI.docLink(x.fa.num)}</div>`, get:x => x.fa.date},
      {key:'m1', label:'Montant 1re facture', num:true, fmt:x => `<b>${U.eur(x.fa.ht)}</b>${x.fa.ht >= seuil ? ' ' + UI.tag('≥ ' + U.eur(seuil), 'orange') : ''}`, get:x => x.fa.ht},
      {key:'nb', label:'Factures', num:true, get:x => x.nb},
      {key:'ca', label:'CA depuis', num:true, fmt:x => U.eur(x.ca), get:x => x.ca},
      {key:'tx', label:'Marge', num:true, marge:true, fmt:x => U.pct(x.ca ? x.marge / x.ca * 100 : 0), get:x => x.ca ? x.marge / x.ca : 0}
    ], {sort:'d', onclick:x => `App.go('#/client/${x.client.code}')`, csv:'Nouveaux_clients', empty:'Aucun nouveau client sur cette période.'})}</div>
    <div class="stack"><div class="card"><h3 style="margin-bottom:10px">Par commercial</h3>${U.hbars(parCom.map(x => ({label:C.nomCom(x.c), value:x.n, color:U.COL.orange})))}</div>
      <div class="card"><h3 style="margin-bottom:10px">Par mois</h3>${U.chart(months.map(U.monthShort), [{name:'Nouveaux clients', values:months.map(m => list.filter(x => x.fa.date.slice(0, 7) === m).length), color:U.COL.orange, type:'bar'}], {h:200, legend:false, w:420})}</div></div>
  </div>`;
}};

/* =================== RENTABILITÉ =================== */
V.rentabilite = {eyebrow:'Performance', title:'Rentabilité par commercial', render(){
  const y = UI.get('re_year', U.curYear()), coms = M.terrain().length ? M.terrain() : M.coms(), ed = A.canEdit('rentabilite');
  const com = coms.some(c => c.code === UI.get('rt_com')) ? UI.get('rt_com') : (coms[0] || {}).code;
  if(!com) return U.empty('Aucun commercial.');
  const res = coms.map(c => ({c, r:M.renta(c.code, y)})), moi = res.find(x => x.c.code === com).r, conf = M.rentaConf(com);
  const q = U.norm(UI.get('rt_q', ''));
  let cls = C.D.clients.filter(c => c.commercial === com).map(c => ({c, sel:M.rentaClient(com, c), mg:C.caCli(c.code, U.monthsOfYear(y)).marge, ca:C.caCli(c.code, U.monthsOfYear(y)).ca}));
  if(q) cls = cls.filter(x => U.norm(x.c.nom).includes(q));
  cls.sort((a, b) => (b.sel - a.sel) || (b.ca - a.ca));
  return `<h2 style="margin:6px 0 12px">Lecture mensuelle</h2><div class="filters">${UI.selYear('re_year')}<span class="spacer"></span><span class="hint">La marge des clients retenus est comparée au coût mensuel du commercial.</span></div>
  <div class="grid g${Math.min(3, res.length)}" style="margin-bottom:16px">${res.map(({c, r}) => `
    <div class="kpi ${r.resultat >= 0 ? 'green' : 'red'} click" onclick="UI.set('rt_com','${c.code}')" style="${c.code === com ? 'outline:2px solid var(--blue);outline-offset:-1px' : ''}">
      <div class="lab">${e(c.nom)}${c.code === com ? ' · affiché' : ''}</div><div class="val">${U.eur(r.resultat)}</div>
      <div class="sub">${r.nbClients} clients · marge ${U.eur(r.marge)} · coût ${U.eur(r.coutTotal)}</div>
      <div style="margin-top:7px">${U.progress(r.ratio, r.ratio >= 100 ? 'ok' : 'bad')}</div><div class="sub">${U.pct(r.ratio)} du coût couvert${r.moisEquilibre ? ' · équilibre atteint en ' + U.monthLabel(r.moisEquilibre).toLowerCase() : ''}</div></div>`).join('')}</div>
  <div class="grid g21">
    <div class="card flush"><div class="card-h"><div><div class="eyebrow">${e(C.nomCom(com))} · ${y}</div><h3>Détail mensuel</h3></div></div>
      <div class="tbl-wrap"><table class="t"><thead><tr><th>Mois</th><th class="num">CA</th><th class="num">Marge</th><th class="num">Coût</th><th class="num">Résultat</th><th class="num">Cumul</th></tr></thead><tbody>
      ${moi.lignes.map(l => `<tr class="${l.actif ? '' : 'mute'}"><td><b>${U.monthLabel(l.mk)}</b></td><td class="num">${l.actif ? U.eur(l.ca) : '—'}</td><td class="num">${l.actif ? U.eur(l.marge) : '—'}</td>
        <td class="num">${ed && l.actif ? `<input type="number" class="num" style="width:100px" value="${(S.d.rentabilite.couts[com] || {})[l.mk] ?? ''}" placeholder="${U.num(S.d.rentabilite.coutDefaut)}" onchange="ACT.setCout('${com}','${l.mk}',this.value)">` : l.actif ? U.eur(l.cout) : '—'}</td>
        <td class="num ${l.resultat >= 0 ? 'ok-t' : 'bad-t'}">${l.actif ? U.eur(l.resultat) : '—'}</td><td class="num"><b class="${l.cumul >= 0 ? 'ok-t' : 'bad-t'}">${l.actif ? U.eur(l.cumul) : '—'}</b></td></tr>`).join('')}
      </tbody><tfoot><tr><td>Total</td><td class="num">${U.eur(moi.ca)}</td><td class="num">${U.eur(moi.marge)}</td><td class="num">${U.eur(moi.coutTotal)}</td><td class="num">${U.eur(moi.resultat)}</td><td></td></tr></tfoot></table></div></div>
    <div class="stack">
      <div class="card"><h3 style="margin-bottom:12px">Réglages</h3>
        <label class="f"><span>Coût mensuel par défaut (salaire chargé, véhicule, frais)</span><input type="number" value="${S.d.rentabilite.coutDefaut}" ${ed ? '' : 'disabled'} onchange="ACT.setCoutDefaut(this.value)"></label>
        <label class="f"><span>Clients retenus pour ${e(C.nomCom(com))}</span><select ${ed ? '' : 'disabled'} onchange="ACT.setRentaMode('${com}',this.value)"><option value="nouveaux" ${conf.mode === 'nouveaux' ? 'selected' : ''}>Clients ouverts depuis une date</option><option value="portefeuille" ${conf.mode === 'portefeuille' ? 'selected' : ''}>Tout son portefeuille</option></select></label>
        ${conf.mode === 'nouveaux' ? `<label class="f"><span>Ouverts depuis le</span><input type="date" value="${conf.depuis}" ${ed ? '' : 'disabled'} onchange="ACT.setRentaDepuis('${com}',this.value)"></label>` : ''}
        <p class="hint" style="margin:0">Vous pouvez ensuite cocher ou décocher des clients un par un ci-dessous.</p></div>
      <div class="card"><h3 style="margin-bottom:10px">Résultat cumulé</h3>${U.chart(moi.lignes.map(l => U.MOISC[+l.mk.slice(5) - 1]), [{name:'Cumul', values:moi.lignes.map(l => l.actif ? l.cumul : null), color:U.COL.blue}, {name:'Marge', values:moi.lignes.map(l => l.actif ? l.marge : null), color:U.COL.green, type:'bar'}, {name:'Coût', values:moi.lignes.map(l => l.actif ? l.cout : null), color:U.COL.red, type:'dash'}], {fmt:U.eur, h:220, w:460})}</div>
    </div>
  </div>
  <div class="card flush"><div class="card-h"><div><div class="eyebrow">${cls.filter(x => x.sel).length} clients retenus</div><h3>Clients de ${e(C.nomCom(com))}</h3></div>${UI.search('rt_q', 'Filtrer…')}</div>
    ${UI.table('rt_cli' + com, cls, [
      {key:'sel', label:'Retenu', fmt:x => `<input type="checkbox" ${x.sel ? 'checked' : ''} ${ed ? '' : 'disabled'} onclick="event.stopPropagation()" onchange="ACT.toggleRenta('${com}','${x.c.code}',this.checked)">`, get:x => x.sel ? 1 : 0},
      {key:'nom', label:'Client', fmt:x => UI.cli(x.c.code), get:x => x.c.nom},
      {key:'dc', label:'Ouvert le', fmt:x => U.fdate(x.c.dateCreation), get:x => x.c.dateCreation},
      {key:'ca', label:'CA ' + y, num:true, fmt:x => U.eur(x.ca), get:x => x.ca},
      {key:'mg', label:'Marge ' + y, num:true, fmt:x => U.eur(x.mg), get:x => x.mg}
    ], {per:25})}</div>`;
}};
ACT.setCout = async (com, mk, v) => { const c = S.d.rentabilite.couts; c[com] = c[com] || {}; if(v === '') delete c[com][mk]; else c[com][mk] = +v; await S.save('rentabilite'); App.render(); };
ACT.setCoutDefaut = async v => { S.d.rentabilite.coutDefaut = +v || 0; await S.save('rentabilite'); App.render(); };
ACT.setRentaMode = async (com, v) => { M.rentaConf(com).mode = v; await S.save('rentabilite'); App.render(); };
ACT.setRentaDepuis = async (com, v) => { M.rentaConf(com).depuis = v; await S.save('rentabilite'); App.render(); };
ACT.toggleRenta = async (com, code, on) => {
  const s = M.rentaConf(com), c = C.D.cli[code];
  s.inclus = s.inclus.filter(x => x !== code); s.exclus = s.exclus.filter(x => x !== code);
  const parDefaut = s.mode === 'portefeuille' || c.dateCreation >= s.depuis;
  if(on && !parDefaut) s.inclus.push(code); if(!on && parDefaut) s.exclus.push(code);
  await S.save('rentabilite'); App.render();
};

/* =================== CHIFFRES OFFICIELS =================== */
V.officiels = {eyebrow:'Performance · saisie', title:'Chiffres officiels', render(){
  const y = UI.get('of_year', U.curYear()), coms = M.coms(), ed = A.canEdit('officiels'), cur = U.curMk();
  return `<div class="filters">${UI.selYear('of_year')}<span class="spacer"></span>${ed ? '' : UI.lock()}</div>
  <div class="note blue" style="margin-bottom:16px">Par défaut, le CA et la marge viennent des factures CODIAL. Si la comptabilité valide un autre montant pour un mois (refacturation, ajustement de fin de mois, rétrocession…), saisissez-le ici : il remplace le chiffre CODIAL dans le tableau de bord, les objectifs et les primes. Laissez vide pour revenir au chiffre CODIAL.</div>
  ${coms.map(c => { const off = S.d.officiels[c.code] || {}; return `<div class="card flush"><div class="card-h"><h3>${e(c.nom)}</h3></div>
    <div class="tbl-wrap"><table class="t"><thead><tr><th>Mois</th><th class="num">CA CODIAL</th><th class="num">CA officiel</th>${A.marges() ? '<th class="num">Marge CODIAL</th><th class="num">Marge officielle</th>' : ''}<th>Commentaire</th></tr></thead><tbody>
    ${U.monthsOfYear(y).filter(m => m <= cur).map(m => { const s = C.caCom(c.code, [m]), o = off[m] || {};
      const inp = (k, ph) => ed ? `<input type="number" class="num" style="width:120px" value="${o[k] ?? ''}" placeholder="${U.num(ph)}" onchange="ACT.setOff('${c.code}','${m}','${k}',this.value)">` : (o[k] != null ? `<b>${U.eur(o[k])}</b>` : '<span class="mute">—</span>');
      return `<tr><td><b>${U.monthLabel(m)}</b>${o.ca != null || o.marge != null ? ' ' + UI.tag('corrigé', 'yellow') : ''}</td><td class="num">${U.eur(s.ca)}</td><td class="num">${inp('ca', s.ca)}</td>
      ${A.marges() ? `<td class="num">${U.eur(s.marge)}</td><td class="num">${inp('marge', s.marge)}</td>` : ''}
      <td>${ed ? `<input value="${e(o.note || '')}" placeholder="Motif de la correction" onchange="ACT.setOff('${c.code}','${m}','note',this.value)">` : e(o.note || '')}</td></tr>`; }).join('')}
    </tbody></table></div></div>`; }).join('')}`;
}};
ACT.setOff = async (com, mk, k, v) => {
  const o = S.d.officiels; o[com] = o[com] || {}; o[com][mk] = o[com][mk] || {};
  if(k === 'note') o[com][mk].note = v; else o[com][mk][k] = v === '' ? null : +v;
  const x = o[com][mk]; if(x.ca == null && x.marge == null && !x.note) delete o[com][mk];
  await S.save('officiels'); U.toast('Chiffre officiel enregistré.', 'ok'); App.render();
};
})();
