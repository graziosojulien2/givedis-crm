/* =====================================================================
   GIVEDIS CRM — NOTES DE FRAIS
   Saisie : Clément et Lorris (droit « frais »), depuis le téléphone :
   photo du ticket, Carburant (montant, kilométrage, litres) ou Repas
   (montant + invités obligatoires). Saisie limitée au mois en cours.
   Suivi : direction et administrateur (sans validation).
   Photos réduites et rangées à part (frais_photos/{id}).
   ===================================================================== */
(function(){
'use strict';
const e = U.esc, V = window.VIEWS, ACT = window.ACT;
const LS = 'gcrm_frais', LSP = 'gcrm_frais_photos';
const Frais = window.Frais = {liste:[]};
const fb = () => CONFIG.SOURCE === 'firebase';
const suivi = () => A.isAdmin() || (A.current && A.current.preset === 'direction' && A.can('frais'));
const nomPers = u => { const p = (CONFIG.PERSONNES || []).find(x => x[0] === u.personne); return p ? p[1] : (u.nom || u.login); };

Frais.charger = async () => {
  try {
    if(fb()){
      const db = firebase.firestore();
      const s = suivi() ? await db.collection('frais').get() : await db.collection('frais').where('compte', '==', A.current.id).get();
      Frais.liste = s.docs.map(d => Object.assign({id:d.id}, d.data()));
    } else Frais.liste = JSON.parse(localStorage.getItem(LS) || '[]');
  } catch(err){ console.warn('Frais :', err); Frais.liste = []; }
};
const ecrire = async (f, photo) => {
  if(fb()){
    const db = firebase.firestore(), b = db.batch();
    b.set(db.doc('frais/' + f.id), JSON.parse(JSON.stringify(f)));
    if(photo) b.set(db.doc('frais_photos/' + f.id), {compte:f.compte, data:photo});
    await b.commit();
  } else {
    localStorage.setItem(LS, JSON.stringify(Frais.liste.filter(x => x.id !== f.id).concat([f])));
    if(photo){ const P = JSON.parse(localStorage.getItem(LSP) || '{}'); P[f.id] = photo; try { localStorage.setItem(LSP, JSON.stringify(P)); } catch(err){ U.toast('Photo trop lourde pour la démo.', 'bad'); } }
  }
  Frais.liste = Frais.liste.filter(x => x.id !== f.id).concat([f]);
};
const supprimer = async f => {
  if(fb()){ const db = firebase.firestore(), b = db.batch(); b.delete(db.doc('frais/' + f.id)); b.delete(db.doc('frais_photos/' + f.id)); await b.commit(); }
  else { localStorage.setItem(LS, JSON.stringify(Frais.liste.filter(x => x.id !== f.id))); const P = JSON.parse(localStorage.getItem(LSP) || '{}'); delete P[f.id]; localStorage.setItem(LSP, JSON.stringify(P)); }
  Frais.liste = Frais.liste.filter(x => x.id !== f.id);
};
const lirePhoto = async id => {
  if(fb()){ const d = await firebase.firestore().doc('frais_photos/' + id).get(); return d.exists ? d.data().data : null; }
  return (JSON.parse(localStorage.getItem(LSP) || '{}'))[id] || null;
};
/* Réduction de la photo : 1400 px maximum, JPEG, moins de 600 Ko */
const reduire = f => new Promise((ok, ko) => {
  const r = new FileReader();
  r.onload = () => { const img = new Image(); img.onload = () => {
    let max = 1400, q = .72, out = '';
    for(let i = 0; i < 6; i++){
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      out = c.toDataURL('image/jpeg', q); if(out.length < 600000) break; max *= .8; q -= .08;
    }
    ok(out);
  }; img.onerror = () => ko(new Error('Image illisible.')); img.src = r.result; };
  r.onerror = () => ko(new Error('Lecture de la photo impossible.')); r.readAsDataURL(f);
});

/* Consommation : distance depuis le plein précédent du même commercial */
const avecConso = l => {
  const parCom = U.groupBy(l.filter(f => f.nature === 'Carburant' && f.km), f => f.compte), out = {};
  Object.values(parCom).forEach(g => g.sort((a, b) => a.km - b.km).forEach((f, i) => { if(i > 0){ const d = f.km - g[i - 1].km; if(d > 0) out[f.id] = {dist:d, conso:f.litres ? f.litres / d * 100 : null}; } }));
  return out;
};
const libInvites = f => (f.invites || []).map(x => `${e(x.prenom)} ${e(x.nom)}${x.entreprise ? ' <span class="hint">(' + e(x.entreprise) + ')</span>' : ''}`).join(', ');

V.frais = {eyebrow:'Équipe', title:'Notes de frais', render(p){
  if(p && p[0] === 'etat') return etat(p[1], p[2]);
  const S_ = suivi(), mk = UI.get('fr_mois', U.curMk()), peut = A.canEdit('frais'), cur = U.curMk();
  const coms = [...new Set(Frais.liste.map(f => f.compte))].map(id => ({id, nom:(Frais.liste.find(f => f.compte === id) || {}).personne || '?'})).sort((a, b) => a.nom.localeCompare(b.nom));
  const fc = UI.get('fr_com', ''), fn = UI.get('fr_nat', '');
  let l = Frais.liste.filter(f => f.mois === mk);
  if(!S_) l = l.filter(f => f.compte === A.current.id);
  if(fc) l = l.filter(f => f.compte === fc); if(fn) l = l.filter(f => f.nature === fn);
  l.sort((a, b) => b.date.localeCompare(a.date) || (b.creeLe || '').localeCompare(a.creeLe || ''));
  const conso = avecConso(Frais.liste), tot = n => U.sum(l.filter(f => !n || f.nature === n), f => +f.montant || 0);
  const mois = [...new Set(Frais.liste.map(f => f.mois).concat([cur]))].sort().reverse();
  const parPers = S_ ? coms.map(c => { const x = Frais.liste.filter(f => f.mois === mk && f.compte === c.id); return {c, n:x.length, carb:U.sum(x.filter(f => f.nature === 'Carburant'), f => +f.montant), repas:U.sum(x.filter(f => f.nature === 'Repas'), f => +f.montant), litres:U.sum(x, f => +f.litres || 0)}; }).filter(r => r.n) : [];
  return `<div class="filters no-print">${peut && mk === cur ? `<button class="btn" onclick="ACT.fraisNouveau()">${U.icon('plus')} Note de frais</button>` : ''}
    <select class="inline" onchange="UI.set('fr_mois',this.value)">${mois.map(m => `<option value="${m}" ${m === mk ? 'selected' : ''}>${U.monthLabel(m)}</option>`).join('')}</select>
    ${S_ && coms.length > 1 ? `<select class="inline" onchange="UI.set('fr_com',this.value)"><option value="">Tous</option>${coms.map(c => `<option value="${c.id}" ${c.id === fc ? 'selected' : ''}>${e(c.nom)}</option>`).join('')}</select>` : ''}
    <select class="inline" onchange="UI.set('fr_nat',this.value)"><option value="">Carburant et repas</option><option ${fn === 'Carburant' ? 'selected' : ''}>Carburant</option><option ${fn === 'Repas' ? 'selected' : ''}>Repas</option></select>
    <span class="spacer"></span>${S_ ? `<a class="btn ghost" href="#/frais/etat/${mk}/${fc || 'tous'}">${U.icon('print')} État du mois (PDF)</a>` : ''}</div>
  ${peut && mk !== cur ? `<div class="note orange" style="margin-bottom:12px">${U.monthLabel(mk)} est clos : la saisie n'est possible que pour les tickets du mois en cours.</div>` : ''}
  <div class="grid g4" style="margin-bottom:16px">${UI.kpi('Total du mois', U.eur(tot()), l.length + ' note' + (l.length > 1 ? 's' : ''), 'blue')}${UI.kpi('Carburant', U.eur(tot('Carburant')), U.num1(U.sum(l, f => +f.litres || 0)) + ' L', 'orange')}${UI.kpi('Repas', U.eur(tot('Repas')), U.num(l.filter(f => f.nature === 'Repas').length) + ' repas', 'green')}${UI.kpi('Invités', U.num(U.sum(l, f => (f.invites || []).length)), 'aux repas')}</div>
  ${S_ && parPers.length > 1 ? `<div class="card flush"><div class="card-h"><h3>Par commercial · ${U.monthLabel(mk)}</h3></div><table class="t"><thead><tr><th>Commercial</th><th class="num">Notes</th><th class="num">Carburant</th><th class="num">Litres</th><th class="num">Repas</th><th class="num">Total</th></tr></thead><tbody>
    ${parPers.map(r => `<tr><td><b>${e(r.c.nom)}</b></td><td class="num">${r.n}</td><td class="num">${U.eur(r.carb)}</td><td class="num">${U.num1(r.litres)} L</td><td class="num">${U.eur(r.repas)}</td><td class="num"><b>${U.eur(r.carb + r.repas)}</b></td></tr>`).join('')}</tbody></table></div>` : ''}
  <div class="card flush"><div class="card-h"><h3>Notes de ${U.monthLabel(mk)}</h3></div>
    ${l.length ? `<div class="tbl-wrap"><table class="t"><thead><tr><th>Date</th>${S_ ? '<th>Commercial</th>' : ''}<th>Nature</th><th>Détail</th><th class="num">Montant TTC</th><th>Ticket</th><th></th></tr></thead><tbody>
    ${l.map(f => `<tr><td>${U.fdate(f.date)}</td>${S_ ? `<td>${e(f.personne)}</td>` : ''}<td>${UI.tag(f.nature, f.nature === 'Repas' ? 'green' : 'orange')}</td>
      <td class="small">${f.nature === 'Carburant' ? `${U.num(f.km)} km · ${U.num1(f.litres)} L${conso[f.id] ? ` <span class="hint">· ${U.num(conso[f.id].dist)} km depuis le plein précédent${conso[f.id].conso ? ' · ' + U.num1(conso[f.id].conso) + ' L/100' : ''}</span>` : ''}` : `Invités : ${libInvites(f)}`}${f.commentaire ? `<div class="hint">${e(f.commentaire)}</div>` : ''}</td>
      <td class="num"><b>${U.eur(f.montant)}</b></td><td><button class="lnk small" onclick="ACT.fraisPhoto('${f.id}')">${U.icon('eye')} voir</button></td>
      <td class="num">${f.compte === A.current.id && f.mois === cur && peut ? `<button class="lnk small" onclick="ACT.fraisSuppr('${f.id}')">supprimer</button>` : ''}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="${S_ ? 4 : 3}">Total</td><td class="num">${U.eur(tot())}</td><td colspan="2"></td></tr></tfoot></table></div>` : `<p class="hint" style="padding:0 18px 14px">Aucune note de frais pour ce mois.</p>`}</div>`;
}};
function etat(mk, com){
  const coms = [...new Set(Frais.liste.filter(f => f.mois === mk && (com === 'tous' || f.compte === com)).map(f => f.compte))];
  const conso = avecConso(Frais.liste);
  return `<div class="row no-print" style="margin-bottom:12px"><a class="btn ghost" href="#/frais">${U.icon('arrowL')} Retour</a><button class="btn" onclick="window.print()">${U.icon('print')} Imprimer / PDF</button></div>
  ${coms.length ? coms.map(c => { const l = Frais.liste.filter(f => f.mois === mk && f.compte === c).sort((a, b) => a.date.localeCompare(b.date)), nom = l[0].personne;
    const carb = U.sum(l.filter(f => f.nature === 'Carburant'), f => +f.montant), repas = U.sum(l.filter(f => f.nature === 'Repas'), f => +f.montant);
    return `<section class="pf-sec"><div class="card" style="border-top:5px solid var(--blue)"><div class="row between"><div><div class="eyebrow">État des notes de frais · ${U.monthLabel(mk)}</div><h2>${e(nom)}</h2></div><img src="assets/logo-givedis.png" alt="GIVEDIS" style="height:30px"></div><div class="hint">Édité le ${U.fdateL(U.todayIso())}</div>
      <table class="t" style="margin-top:12px"><thead><tr><th>Date</th><th>Nature</th><th>Détail</th><th class="num">Montant TTC</th></tr></thead><tbody>
      ${l.map(f => `<tr><td>${U.fdate(f.date)}</td><td>${e(f.nature)}</td><td class="small">${f.nature === 'Carburant' ? `${U.num(f.km)} km · ${U.num1(f.litres)} L${conso[f.id] && conso[f.id].conso ? ' · ' + U.num1(conso[f.id].conso) + ' L/100' : ''}` : 'Invités : ' + libInvites(f)}</td><td class="num">${U.eur(f.montant)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="3">Carburant</td><td class="num">${U.eur(carb)}</td></tr><tr><td colspan="3">Repas</td><td class="num">${U.eur(repas)}</td></tr><tr><td colspan="3"><b>Total</b></td><td class="num"><b>${U.eur(carb + repas)}</b></td></tr></tfoot></table>
      <div class="grid g3" style="margin-top:18px">${['Le commercial · ' + nom, 'La direction', 'La comptabilité'].map(x => `<div style="border:1px dashed var(--line2);border-radius:8px;padding:10px;min-height:80px"><div class="hint">Visa — ${e(x)}</div></div>`).join('')}</div></div></section>`; }).join('') : `<div class="card">${U.empty('Aucune note de frais pour ce mois.')}</div>`}`;
}

/* ---------- Saisie ---------- */
let PHOTO = null;
ACT.fraisNouveau = () => {
  PHOTO = null;
  U.modal(`<div class="eyebrow">Mois en cours : ${U.monthLabel(U.curMk())}</div><h3>Nouvelle note de frais</h3>
    <label class="btn" style="width:100%;justify-content:center;cursor:pointer;margin-bottom:10px">${U.icon('upload')} Prendre le ticket en photo<input type="file" accept="image/*" capture="environment" style="display:none" onchange="ACT.fraisPhotoChoisie(this.files[0])"></label>
    <div id="frApercu" class="hint" style="text-align:center;margin-bottom:10px">Aucune photo pour l'instant.</div>
    <div class="grid g2">
      <label class="f"><span>Date du ticket</span><input type="date" id="frDate" value="${U.todayIso()}" min="${U.curMk()}-01" max="${U.todayIso()}"></label>
      <label class="f"><span>Nature</span><select id="frNat" onchange="ACT.fraisNature()"><option>Carburant</option><option>Repas</option></select></label>
      <label class="f"><span>Montant TTC (€)</span><input type="number" step="0.01" min="0" id="frMt" inputmode="decimal"></label>
    </div>
    <div id="frCarb" class="grid g2"><label class="f"><span>Kilométrage de la voiture</span><input type="number" id="frKm" inputmode="numeric" placeholder="ex. 48 250"></label><label class="f"><span>Litres</span><input type="number" step="0.01" id="frL" inputmode="decimal"></label></div>
    <div id="frRepas" style="display:none"><div class="row between" style="margin:6px 0"><b class="small">Personnes invitées (obligatoire)</b><button class="lnk small" onclick="ACT.fraisInvite()">+ ajouter une personne</button></div><div id="frInv"></div></div>
    <label class="f"><span>Commentaire (facultatif)</span><input id="frCom"></label>
    <div class="row end" style="margin-top:8px"><button class="btn ghost" onclick="U.closeModal()">Annuler</button><button class="btn" onclick="ACT.fraisEnvoyer()">${U.icon('check')} Enregistrer</button></div>`, {nofocus:true});
  ACT.fraisInvite();
};
ACT.fraisNature = () => { const r = document.getElementById('frNat').value === 'Repas'; document.getElementById('frRepas').style.display = r ? '' : 'none'; document.getElementById('frCarb').style.display = r ? 'none' : ''; };
ACT.fraisInvite = () => document.getElementById('frInv').insertAdjacentHTML('beforeend', `<div class="grid g3 frI" style="margin-bottom:6px"><input class="iP" placeholder="Prénom"><input class="iN" placeholder="Nom"><input class="iE" placeholder="Entreprise (facultatif)"></div>`);
ACT.fraisPhotoChoisie = async f => {
  if(!f) return; const a = document.getElementById('frApercu'); a.textContent = 'Préparation de la photo…';
  try { PHOTO = await reduire(f); a.innerHTML = `<img src="${PHOTO}" style="max-height:160px;max-width:100%;border-radius:8px;border:1px solid var(--line2)"><div class="hint">${Math.round(PHOTO.length * .75 / 1024)} Ko</div>`; }
  catch(err){ PHOTO = null; a.textContent = err.message; }
};
ACT.fraisEnvoyer = async () => {
  const g = id => document.getElementById(id), nat = g('frNat').value, date = g('frDate').value, mt = parseFloat(g('frMt').value);
  if(!PHOTO) return U.toast('Prends le ticket en photo.', 'bad');
  if(!date || date.slice(0, 7) !== U.curMk() || date > U.todayIso()) return U.toast('Seuls les tickets du mois en cours sont acceptés.', 'bad');
  if(!(mt > 0)) return U.toast('Indique le montant.', 'bad');
  const f = {id:U.uid(), compte:A.current.id, personne:nomPers(A.current), commercial:A.current.commercial || null, date, mois:date.slice(0, 7), nature:nat, montant:Math.round(mt * 100) / 100, commentaire:g('frCom').value.trim(), creeLe:new Date().toISOString()};
  if(nat === 'Carburant'){
    f.km = parseInt(g('frKm').value, 10); f.litres = parseFloat(g('frL').value);
    if(!(f.km > 0)) return U.toast('Indique le kilométrage de la voiture.', 'bad');
    if(!(f.litres > 0)) return U.toast('Indique le nombre de litres.', 'bad');
  } else {
    f.invites = [...document.querySelectorAll('.frI')].map(r => ({prenom:r.querySelector('.iP').value.trim(), nom:r.querySelector('.iN').value.trim(), entreprise:r.querySelector('.iE').value.trim()})).filter(x => x.prenom || x.nom);
    if(!f.invites.length || f.invites.some(x => !x.prenom || !x.nom)) return U.toast('Pour un repas, indique le prénom et le nom de chaque personne invitée.', 'bad');
  }
  try { await ecrire(f, PHOTO); PHOTO = null; U.closeModal(); U.toast('Note de frais enregistrée.', 'ok'); App.render(); }
  catch(err){ U.toast('Enregistrement impossible : ' + e(err.message), 'bad'); }
};
ACT.fraisPhoto = async id => {
  const f = Frais.liste.find(x => x.id === id);
  U.modal(`<h3>Ticket · ${e(f.personne)} · ${U.fdate(f.date)} · ${U.eur(f.montant)}</h3><div id="frImg" class="hint">Chargement…</div>`, {wide:true});
  try { const d = await lirePhoto(id); document.getElementById('frImg').innerHTML = d ? `<img src="${d}" style="max-width:100%;border-radius:8px">` : 'Photo introuvable.'; }
  catch(err){ document.getElementById('frImg').textContent = err.message; }
};
ACT.fraisSuppr = id => U.confirm('Supprimer cette note de frais ?', async () => { try { await supprimer(Frais.liste.find(x => x.id === id)); App.render(); } catch(err){ U.toast(e(err.message), 'bad'); } }, 'Supprimer');
})();
