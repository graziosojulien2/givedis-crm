/* =====================================================================
   GIVEDIS CRM — DEMANDES DE CONGÉ
   Demande : commerciaux et magasin (le compte Magasin choisit la personne).
   Validation : la direction (droit « validerConges ») — et l'administrateur.
   Planning d'équipe mensuel. Pas de suivi des soldes, pas de motif médical.
   ===================================================================== */
(function(){
'use strict';
const e = U.esc, V = window.VIEWS, ACT = window.ACT;
const LS = 'gcrm_conges', VU = 'gcrm_conges_vu';
const TYPES = ['Congés payés', 'RTT', 'Sans solde', 'Récupération', 'Absence', 'Autre'];
const Conges = window.Conges = {liste:[]};
const fb = () => CONFIG.SOURCE === 'firebase';

/* ---------- Jours fériés français et jours ouvrés ---------- */
const paques = y => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), ee = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * ee + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return new Date(Date.UTC(y, mo - 1, da)); };
const FERIES = {};
Conges.feries = y => {
  if(FERIES[y]) return FERIES[y];
  const p = paques(y), plus = n => new Date(p.getTime() + n * 86400000).toISOString().slice(0, 10);
  const o = {[y + '-01-01']:'Jour de l\'an', [plus(1)]:'Lundi de Pâques', [y + '-05-01']:'Fête du travail', [y + '-05-08']:'Victoire 1945', [plus(39)]:'Ascension', [plus(50)]:'Lundi de Pentecôte',
    [y + '-07-14']:'Fête nationale', [y + '-08-15']:'Assomption', [y + '-11-01']:'Toussaint', [y + '-11-11']:'Armistice', [y + '-12-25']:'Noël'};
  return FERIES[y] = o;
};
const ouvre = iso => { const d = new Date(iso + 'T12:00:00').getDay(); return d !== 0 && d !== 6 && !Conges.feries(+iso.slice(0, 4))[iso]; };
Conges.jours = (deb, fin, demiDeb, demiFin) => {
  if(!deb || !fin || fin < deb) return 0;
  let n = 0; for(let d = deb; d <= fin; d = U.addD(d, 1)) if(ouvre(d)) n++;
  if(demiDeb === 'pm' && ouvre(deb)) n -= .5;
  if(demiFin === 'am' && ouvre(fin) && (fin !== deb || demiDeb !== 'pm')) n -= .5;
  return Math.max(0, n);
};

/* ---------- Personnes ---------- */
/* Commerciaux et équipe du magasin (par portefeuille), puis l'équipe de direction (CONFIG.CONGES_DIRECTION) */
Conges.personnes = () => {
  const A_ = CONFIG.AVATARS || {}, out = [], vus = new Set();
  (C.raw && C.raw.commerciaux || []).forEach(c => (A_[c.code] || []).forEach(([k, n]) => { if(!vus.has(k)){ vus.add(k); out.push({k, nom:n, com:c.code, equipe:c.comptoir ? 'Magasin' : 'Commercial'}); } }));
  (CONFIG.CONGES_DIRECTION || []).forEach(([k, n]) => { if(!vus.has(k)){ vus.add(k); out.push({k, nom:n, com:'DIR', equipe:'Direction'}); } });
  return out;
};
/* Pour qui ce compte peut-il demander ? Compte commercial / magasin : son portefeuille ; compte direction : l'équipe de direction */
const mesPersonnes = () => { const u = A.current; if(!u) return []; const P = Conges.personnes(); if(A.isAdmin()) return P; if(u.preset === 'direction') return P.filter(p => p.com === 'DIR'); return P.filter(p => p.com === u.commercial); };
const avatarDe = nom => { const p = Conges.personnes().find(x => x.nom === nom); return p ? `<img src="assets/avatars/${p.k}.jpg" alt="" style="width:26px;height:26px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:6px">` : ''; };

/* ---------- Données ---------- */
Conges.charger = async () => {
  try {
    if(fb()){ const s = await firebase.firestore().collection('conges').get(); Conges.liste = s.docs.map(d => Object.assign({id:d.id}, d.data())); }
    else Conges.liste = JSON.parse(localStorage.getItem(LS) || '[]');
  } catch(err){ console.warn('Congés :', err); Conges.liste = []; }
};
const ecrire = async c => {
  if(fb()) await firebase.firestore().doc('conges/' + c.id).set(JSON.parse(JSON.stringify(c)));
  else { const l = Conges.liste.filter(x => x.id !== c.id).concat([c]); localStorage.setItem(LS, JSON.stringify(l)); }
  Conges.liste = Conges.liste.filter(x => x.id !== c.id).concat([c]);
};
Conges.aTraiter = () => A.canEdit('validerConges') ? Conges.liste.filter(c => c.statut === 'attente').length : 0;
Conges.chevauche = (deb, fin, sauf) => Conges.liste.filter(c => ['attente', 'acceptee'].includes(c.statut) && c.id !== sauf && c.debut <= fin && c.fin >= deb);
Conges.absent = (com, deb, fin) => Conges.liste.some(c => c.statut === 'acceptee' && c.commercial === com && c.debut <= fin && c.fin >= deb);
/* Réponses récentes à afficher au demandeur */
Conges.nouvellesReponses = () => {
  const u = A.current; if(!u) return [];
  let vu = {}; try { vu = JSON.parse(localStorage.getItem(VU) || '{}'); } catch(err){}
  return Conges.liste.filter(c => c.compte === u.id && ['acceptee', 'refusee'].includes(c.statut) && c.traiteLe && !vu[c.id + c.statut]);
};
ACT.congesVu = () => { let vu = {}; try { vu = JSON.parse(localStorage.getItem(VU) || '{}'); } catch(err){} Conges.nouvellesReponses().forEach(c => vu[c.id + c.statut] = 1); try { localStorage.setItem(VU, JSON.stringify(vu)); } catch(err){} App.renderShell(); App.render(); };

const libPeriode = c => `${U.fdate(c.debut)}${c.demiDebut === 'pm' ? ' (après-midi)' : ''}${c.fin !== c.debut ? ' → ' + U.fdate(c.fin) + (c.demiFin === 'am' ? ' (matin)' : '') : (c.demiFin === 'am' ? ' (matin)' : '')}`;
const tagStatut = s => s === 'acceptee' ? UI.tag('Acceptée', 'green') : s === 'refusee' ? UI.tag('Refusée', 'red') : s === 'annulee' ? UI.tag('Annulée', '') : UI.tag('En attente', 'orange');

/* ---------- Écran ---------- */
V.conges = {eyebrow:'Équipe', title:'Demandes de congé', render(){
  const peutDemander = A.canEdit('conges') && mesPersonnes().length, valid = A.canEdit('validerConges');
  const u = A.current, mk = UI.get('cg_mois', U.curMk());
  const attente = Conges.liste.filter(c => c.statut === 'attente').sort((a, b) => a.debut.localeCompare(b.debut));
  const miennes = Conges.liste.filter(c => c.compte === u.id).sort((a, b) => b.debut.localeCompare(a.debut));
  const voirTout = valid || A.isAdmin();
  const histo = (voirTout ? Conges.liste : miennes).filter(c => c.statut !== 'attente' || !valid).sort((a, b) => b.debut.localeCompare(a.debut));
  const rep = Conges.nouvellesReponses();
  return `${rep.length ? `<div class="card" style="border-top-color:var(--green)"><b>Réponse à ta demande</b>${rep.map(c => `<div class="small" style="margin-top:6px">${tagStatut(c.statut)} ${e(c.type)} · ${libPeriode(c)}${c.motifRefus ? ` — <i>${e(c.motifRefus)}</i>` : ''}</div>`).join('')}<div class="row end"><button class="btn sm ghost" onclick="ACT.congesVu()">J'ai vu</button></div></div>` : ''}
  <div class="filters no-print">${peutDemander ? `<button class="btn" onclick="ACT.congeNouveau()">${U.icon('plus')} Nouvelle demande</button>` : ''}<span class="spacer"></span>
    <button class="btn ghost sm" style="flex:none;width:auto" onclick="UI.set('cg_mois','${U.addM(mk, -1)}')">‹</button><b style="min-width:150px;text-align:center">${U.monthLabel(mk)}</b><button class="btn ghost sm" style="flex:none;width:auto" onclick="UI.set('cg_mois','${U.addM(mk, 1)}')">›</button>
    <button class="btn ghost" style="flex:none;width:auto" onclick="window.print()">${U.icon('print')} PDF</button></div>
  ${valid ? `<div class="card flush" style="border-top-color:var(--orange)"><div class="card-h"><div><div class="eyebrow">À valider par la direction</div><h3>Demandes en attente (${attente.length})</h3></div></div>
    ${attente.length ? `<div class="tbl-wrap"><table class="t"><thead><tr><th>Personne</th><th>Type</th><th>Période</th><th class="num">Jours ouvrés</th><th>Commentaire</th><th>Absents en même temps</th><th></th></tr></thead><tbody>
    ${attente.map(c => { const ch = Conges.chevauche(c.debut, c.fin, c.id).filter(x => x.personne !== c.personne); return `<tr><td>${avatarDe(c.personne)}<b>${e(c.personne)}</b><div class="hint">demandé le ${U.fdate((c.creeLe || '').slice(0, 10))}</div></td><td>${e(c.type)}</td><td>${libPeriode(c)}</td><td class="num"><b>${U.num1(c.jours)}</b></td><td class="small">${e(c.commentaire || '')}</td>
      <td class="small">${ch.length ? ch.map(x => `<span class="${x.statut === 'acceptee' ? 'bad-t' : 'warn-t'}">${e(x.personne)}</span>`).join(', ') : '<span class="mute">personne</span>'}</td>
      <td class="num"><button class="btn sm" onclick="ACT.congeDecider('${c.id}','acceptee')">Accepter</button> <button class="btn sm ghost" onclick="ACT.congeDecider('${c.id}','refusee')">Refuser</button></td></tr>`; }).join('')}</tbody></table></div>` : `<p class="hint" style="padding:0 18px 14px">Aucune demande en attente.</p>`}</div>` : ''}
  ${planning(mk)}
  ${!valid && miennes.length ? `<div class="card flush"><div class="card-h"><h3>Mes demandes</h3></div><div class="tbl-wrap"><table class="t"><thead><tr><th>Personne</th><th>Type</th><th>Période</th><th class="num">Jours</th><th>Statut</th><th></th></tr></thead><tbody>
    ${miennes.map(c => `<tr><td>${avatarDe(c.personne)}${e(c.personne)}</td><td>${e(c.type)}</td><td>${libPeriode(c)}</td><td class="num">${U.num1(c.jours)}</td><td>${tagStatut(c.statut)}${c.motifRefus ? `<div class="hint">${e(c.motifRefus)}</div>` : ''}</td><td class="num">${c.statut === 'attente' ? `<button class="lnk small" onclick="ACT.congeAnnuler('${c.id}')">Annuler</button>` : ''}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
  ${voirTout && histo.length ? `<div class="card flush"><div class="card-h"><h3>Historique des demandes</h3></div>
    ${UI.table('cg_h', histo, [{key:'personne', label:'Personne', fmt:c => avatarDe(c.personne) + e(c.personne), get:c => c.personne}, {key:'type', label:'Type', get:c => c.type},
      {key:'debut', label:'Période', fmt:c => libPeriode(c), get:c => c.debut}, {key:'jours', label:'Jours', num:true, fmt:c => U.num1(c.jours), get:c => c.jours},
      {key:'statut', label:'Statut', fmt:c => tagStatut(c.statut) + (c.motifRefus ? `<div class="hint">${e(c.motifRefus)}</div>` : ''), get:c => c.statut}, {key:'traite', label:'Traité par', fmt:c => c.traitePar ? e(c.traitePar) + `<div class="hint">${U.fdate((c.traiteLe || '').slice(0, 10))}</div>` : '', get:c => c.traiteLe || ''}],
      {sort:'debut', per:20, csv:'Demandes_de_conge'})}</div>` : ''}`;
}};
function planning(mk){
  const P = Conges.personnes(), j0 = mk + '-01', nb = new Date(+mk.slice(0, 4), +mk.slice(5, 7), 0).getDate();
  const jours = Array.from({length:nb}, (_, i) => mk + '-' + String(i + 1).padStart(2, '0')), fer = Conges.feries(+mk.slice(0, 4));
  const JS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
  const cell = (p, d) => {
    if(!ouvre(d)) return `<td style="background:#e9edf3"></td>`;
    const c = Conges.liste.find(x => x.personne === p.nom && ['attente', 'acceptee'].includes(x.statut) && x.debut <= d && x.fin >= d);
    if(!c) return '<td></td>';
    const demi = (d === c.debut && c.demiDebut === 'pm') || (d === c.fin && c.demiFin === 'am');
    const col = c.statut === 'acceptee' ? 'rgba(30,148,85,.8)' : 'rgba(224,138,30,.75)';
    return `<td title="${e(p.nom)} · ${e(c.type)} · ${c.statut === 'acceptee' ? 'acceptée' : 'en attente'}" style="background:${demi ? `linear-gradient(135deg,${col} 50%,transparent 50%)` : col}"></td>`;
  };
  return `<div class="card flush"><div class="card-h"><div><div class="eyebrow">Vert : acceptée · orange : en attente · gris : week-end et jours fériés</div><h3>Planning de l'équipe · ${U.monthLabel(mk)}</h3></div></div>
    <div class="tbl-wrap"><table class="heat"><thead><tr><th class="cl">Personne</th>${jours.map(d => `<th title="${e(fer[d] || '')}" style="${!ouvre(d) ? 'color:#9aa6b8' : ''}">${JS[new Date(d + 'T12:00:00').getDay()]}<br>${+d.slice(8)}</th>`).join('')}</tr></thead><tbody>
    ${P.map(p => `<tr><td class="cl">${avatarDe(p.nom)}${e(p.nom)}</td>${jours.map(d => cell(p, d)).join('')}</tr>`).join('')}</tbody></table></div>
    ${Object.keys(fer).filter(d => d.startsWith(mk)).length ? `<p class="hint" style="padding:0 18px 12px">Jour(s) férié(s) : ${Object.entries(fer).filter(([d]) => d.startsWith(mk)).map(([d, n]) => U.fdate(d) + ' ' + e(n)).join(', ')}</p>` : ''}</div>`;
}

/* ---------- Actions ---------- */
ACT.congeNouveau = () => {
  const P = mesPersonnes(), auj = U.todayIso();
  U.modal(`<div class="eyebrow">Nouvelle demande</div><h3>Demande de congé</h3>
    <div class="grid g2">
      <label class="f"><span>Pour</span><select id="cgPers">${P.map(p => `<option value="${e(p.nom)}">${e(p.nom)}</option>`).join('')}</select></label>
      <label class="f"><span>Type</span><select id="cgType">${TYPES.map(t => `<option>${t}</option>`).join('')}</select></label>
      <label class="f"><span>Du</span><input type="date" id="cgDeb" value="${auj}" oninput="ACT.congeCalc()"></label>
      <label class="f"><span>Au</span><input type="date" id="cgFin" value="${auj}" oninput="ACT.congeCalc()"></label>
      <label class="row small" style="gap:6px"><input type="checkbox" id="cgDemiDeb" onchange="ACT.congeCalc()"> Commence l'après-midi</label>
      <label class="row small" style="gap:6px"><input type="checkbox" id="cgDemiFin" onchange="ACT.congeCalc()"> Finit le matin</label>
    </div>
    <label class="f"><span>Commentaire (facultatif)</span><textarea id="cgCom" style="min-height:60px" placeholder="Ex. : mariage, vacances scolaires…"></textarea></label>
    <div id="cgInfo" class="note blue" style="margin:8px 0"></div>
    <p class="hint">Ne mets aucune information médicale : pour un arrêt, choisis simplement « Absence ».</p>
    <div class="row end"><button class="btn ghost" onclick="U.closeModal()">Annuler</button><button class="btn" onclick="ACT.congeEnvoyer()">${U.icon('check')} Envoyer la demande</button></div>`, {nofocus:window.innerWidth < 700});
  ACT.congeCalc();
};
ACT.congeCalc = () => {
  const g = id => document.getElementById(id); if(!g('cgInfo')) return;
  const deb = g('cgDeb').value, fin = g('cgFin').value, n = Conges.jours(deb, fin, g('cgDemiDeb').checked ? 'pm' : null, g('cgDemiFin').checked ? 'am' : null);
  const ch = deb && fin && fin >= deb ? Conges.chevauche(deb, fin).filter(x => x.personne !== g('cgPers').value) : [];
  g('cgInfo').innerHTML = !deb || !fin || fin < deb ? 'Vérifie les dates.' : `<b>${U.num1(n)} jour${n > 1 ? 's' : ''} ouvré${n > 1 ? 's' : ''}</b> (week-ends et jours fériés exclus)${ch.length ? `<br><span class="warn-t">Déjà absent sur cette période : ${ch.map(x => e(x.personne) + (x.statut === 'attente' ? ' (en attente)' : '')).join(', ')}</span>` : ''}`;
};
ACT.congeEnvoyer = async () => {
  const g = id => document.getElementById(id);
  const deb = g('cgDeb').value, fin = g('cgFin').value, demiDebut = g('cgDemiDeb').checked ? 'pm' : null, demiFin = g('cgDemiFin').checked ? 'am' : null;
  const jours = Conges.jours(deb, fin, demiDebut, demiFin);
  if(!deb || !fin || fin < deb) return U.toast('Vérifie les dates.', 'bad');
  if(!jours) return U.toast('Aucun jour ouvré sur cette période.', 'bad');
  const pers = Conges.personnes().find(p => p.nom === g('cgPers').value);
  const c = {id:U.uid(), personne:pers.nom, commercial:pers.com, compte:A.current.id, compteNom:A.current.nom, type:g('cgType').value, debut:deb, fin, demiDebut, demiFin, jours, commentaire:g('cgCom').value.trim(), statut:'attente', creeLe:new Date().toISOString()};
  try { await ecrire(c); U.closeModal(); U.toast('Demande envoyée à la direction.', 'ok'); App.renderShell(); App.render(); }
  catch(err){ U.toast('Envoi impossible : ' + e(err.message), 'bad'); }
};
ACT.congeAnnuler = id => U.confirm('Annuler cette demande ?', async () => {
  const c = Object.assign({}, Conges.liste.find(x => x.id === id), {statut:'annulee', annuleLe:new Date().toISOString()});
  try { await ecrire(c); App.renderShell(); App.render(); } catch(err){ U.toast(e(err.message), 'bad'); }
}, 'Annuler la demande');
ACT.congeDecider = (id, statut) => {
  const c0 = Conges.liste.find(x => x.id === id);
  const fini = async motif => {
    const c = Object.assign({}, c0, {statut, motifRefus:motif || '', traiteLe:new Date().toISOString(), traitePar:A.current.nom});
    try { await ecrire(c); U.closeModal(); U.toast(statut === 'acceptee' ? 'Demande acceptée.' : 'Demande refusée.', 'ok'); App.renderShell(); App.render(); } catch(err){ U.toast(e(err.message), 'bad'); }
  };
  if(statut === 'acceptee') return U.confirm(`Accepter la demande de ${e(c0.personne)} : ${e(c0.type)}, ${libPeriode(c0)} (${U.num1(c0.jours)} j) ?`, () => fini(''), 'Accepter');
  U.modal(`<h3>Refuser la demande de ${e(c0.personne)}</h3><p class="small">${e(c0.type)} · ${libPeriode(c0)}</p>
    <label class="f"><span>Motif du refus (visible par le demandeur)</span><textarea id="cgMotif" style="min-height:70px"></textarea></label>
    <div class="row end"><button class="btn ghost" onclick="U.closeModal()">Annuler</button><button class="btn" onclick="ACT.congeRefus()">Refuser</button></div>`);
  ACT.congeRefus = () => fini(document.getElementById('cgMotif').value.trim());
};
})();
