/* =====================================================================
   GIVEDIS CRM — PILOTAGE (règles GIVEDIS OS)
   Tableau de bord « où agir » · Alertes de cohérence · Bilan annuel ·
   Réunion hebdomadaire + Mot de la Direction · Analyse v2 + comparaison
   N / N-1 par client · Graphiques
   ===================================================================== */
(function(){
'use strict';
const e = U.esc;
const V = window.VIEWS, ACT = window.ACT;
const ref = () => C.dernierMois();                                   // dernier mois complet / en cours
const clos = () => { const m = C.dernierMois(); return m < U.curMk() ? m : U.addM(U.curMk(), -1); };
const terrain = () => (M.terrain().length ? M.terrain() : M.coms());
const carte = (titre, sous, corps, extra='') => `<div class="card"><div class="card-h"><div>${sous ? `<div class="eyebrow">${sous}</div>` : ''}<h3>${titre}</h3></div>${extra}</div>${corps}</div>`;
const lien = c => `<a href="#/client/${c.code}">${e(c.nom)}</a>`;
const ca12 = (code, m) => U.sum(U.rangeM(U.addM(m, -11), m), x => M.caMois(code, x));

/* =================== ALERTES DE COHÉRENCE =================== */
M.alertes = () => {
  const out = [], meta = C.D.meta || {}, cur = U.curMk(), prev = U.addM(cur, -1), y = U.curYear(), today = U.todayIso();
  if(meta.sansLignes){
    if(C.dernierMois() < prev) out.push({id:'donnees|' + prev, niv:'bad', txt:`Chiffres de ${U.monthLabel(prev).toLowerCase()} absents ou incomplets (sauvegarde GIVEDIS OS / import compta) (dernier mois complet : ${U.monthLabel(C.dernierMois()).toLowerCase()}).`, lien:'#/sauvegarde'});
  } else if(meta.source === 'firebase' && meta.derniereSynchro && U.daysBetween(meta.derniereSynchro.slice(0, 10), today) > 2)
    out.push({id:'synchro|' + today, niv:'bad', txt:`Dernière synchronisation CODIAL le ${U.fdate(meta.derniereSynchro.slice(0, 10))} : les chiffres ne sont plus à jour.`, lien:'#/connexion'});
  M.coms().forEach(c => {
    const s = C.caCom(c.code, [clos()]);
    if(s.ca > 1000 && Math.abs(s.marge) < 1) out.push({id:'marge0|' + c.code + '|' + clos(), niv:'bad', txt:`${c.nom} : marge à 0 € sur ${U.monthLabel(clos()).toLowerCase()} malgré ${U.eur(s.ca)} de CA.`, lien:'#/officiels'});
    if(!M.objAn(c.code, y).ca) out.push({id:'obj|' + c.code + '|' + y, niv:'warn', txt:`${c.nom} : objectif annuel ${y} non saisi.`, lien:'#/objectifs'});
    if(cur.endsWith('-12') && !M.objAn(c.code, String(+y + 1)).ca) out.push({id:'obj|' + c.code + '|' + (+y + 1), niv:'warn', txt:`${c.nom} : objectif ${+y + 1} à préparer.`, lien:'#/objectifs'});
  });
  terrain().filter(c => !c.comptoir).forEach(c => {
    const lun = U.weekMonday(U.isoWeek(today)), n = S.d.visites.filter(v => v.commercial === c.code && v.date >= U.addD(lun, -7) && v.date < lun).length;
    const jour = new Date(today + 'T12:00:00').getDay();
    if(window.Conges && Conges.absent(c.code, U.addD(lun, -7), U.addD(lun, -3))) return;
    if(jour >= 1 && jour <= 5 && n === 0 && S.d.visites.some(v => v.commercial === c.code)) out.push({id:'visites|' + c.code + '|' + U.isoWeek(U.addD(lun, -7)), niv:'warn', txt:`${c.nom} : aucune visite remontée la semaine dernière (synchro terrain ?).`, lien:'#/visites'});
  });
  const m2 = U.addM(cur, -2);
  if(A.can('primes') && !(S.d.clotures || {})[m2] && C.dernierMois() >= m2) out.push({id:'cloture|' + m2, niv:'warn', txt:`Primes de ${U.monthLabel(m2).toLowerCase()} pas encore clôturées.`, lien:'#/primes'});
  const ign = S.d.alertesIgnorees || {};
  return out.filter(a => !ign[a.id]);
};
ACT.ignorerAlerte = async id => { S.d.alertesIgnorees[id] = U.todayIso(); await S.save('alertesIgnorees'); App.render(); };
const bandeauAlertes = () => {
  if(!A.isAdmin() && !A.canEdit('objectifs')) return '';
  const l = M.alertes(); if(!l.length) return '';
  const bad = l.filter(a => a.niv === 'bad').length;
  return `<div class="card no-print" style="border-top-color:${bad ? 'var(--red)' : 'var(--orange)'};padding:12px 18px"><div class="row" style="margin-bottom:6px"><b>${U.icon('alert')} Alertes de cohérence</b><span class="hint">${l.length} point${l.length > 1 ? 's' : ''} à vérifier avant de se fier aux chiffres et aux primes</span></div>
    ${l.map(a => `<div class="row" style="padding:5px 0;border-top:1px solid var(--line);flex-wrap:nowrap"><span class="tag ${a.niv === 'bad' ? 'red' : 'orange'}">${a.niv === 'bad' ? 'à corriger' : 'à vérifier'}</span><span class="small" style="flex:1">${e(a.txt)}</span><a class="small" href="${a.lien}">Voir</a><button class="lnk small" onclick="ACT.ignorerAlerte('${a.id}')">Ignorer</button></div>`).join('')}</div>`;
};

/* =================== TABLEAU DE BORD : blocs « où agir » =================== */
function checklist(){
  const j = U.today().getDate(); if(j < 25 && j > 5) return '';
  const mk = j >= 25 ? U.curMk() : U.addM(U.curMk(), -1), it = terrain().filter(c => !c.comptoir);
  const donnees = C.dernierMois() >= mk;
  const reu = (S.d.reunions || []).some(r => r.semaine === U.isoWeek(U.todayIso()));
  const cr = it.every(c => !!(S.d.comptesRendus || {})[mk + '|' + c.code]);
  const clo = !!(S.d.clotures || {})[mk], al = M.alertes().filter(a => a.niv === 'bad').length;
  const vis = it.every(c => S.d.visites.some(v => v.commercial === c.code && v.date.slice(0, 7) === mk));
  const items = [[donnees, `Chiffres de ${U.monthLabel(mk).toLowerCase()} complets (${C.D.meta.sansLignes ? 'sauvegarde GIVEDIS OS ou compta' : 'synchro CODIAL'})`, (CONFIG.SOURCE === 'firebase' && C.D.meta.sansLignes ? '#/sauvegarde' : '#/connexion')],
    [vis, 'Visites du mois remontées pour chaque commercial', '#/visites'], [reu, 'Réunion hebdomadaire de la semaine faite', '#/reunion'],
    [cr, `Compte rendu mensuel de ${U.monthLabel(mk).toLowerCase()} rédigé pour chaque commercial`, '#/compterendu'],
    [!al, al ? al + ' alerte(s) « à corriger » restante(s)' : 'Aucune alerte « à corriger »', '#/dashboard'], [clo, `Primes de ${U.monthLabel(mk).toLowerCase()} clôturées`, '#/primes']];
  if(window.Cloud && Cloud.actif() && A.isAdmin() && Cloud.sauvegardes) items.push([Cloud.sauvegardes.some(x => x.id === U.curMk()), 'Sauvegarde mensuelle des saisies faite', '#/sauvegarde']);
  const fait = items.filter(i => i[0]).length;
  return `<div class="card no-print" style="border-left:4px solid ${fait === items.length ? 'var(--green)' : 'var(--acc2)'}"><div class="card-h"><div><div class="eyebrow">Fin de mois</div><h3>Checklist de clôture · ${U.monthLabel(mk)}</h3></div>${UI.tag(fait + ' / ' + items.length, fait === items.length ? 'green' : 'blue')}</div>
    ${items.map(i => `<div class="row" style="padding:6px 0;border-top:1px solid var(--line);flex-wrap:nowrap"><span style="font-size:16px;color:${i[0] ? 'var(--green)' : 'var(--ink3)'}">${i[0] ? '✔' : '○'}</span><span style="flex:1" class="${i[0] ? 'mute' : ''}">${e(i[1])}</span>${i[0] ? '' : `<a class="small" href="${i[2]}">Ouvrir</a>`}</div>`).join('')}</div>`;
}
/* Trajectoire vers l'objectif annuel : par commercial, équipe commerciale, Global GIVEDIS */
function trajectoire(){
  const y = U.curYear(), m = clos(), mi = +m.slice(5, 7);
  const carteT = (nom, coms, objAnnuel) => {
    const real = U.sum(coms, c => M.ytd(c, y, mi).ca), prev = U.sum(coms, c => M.ytd(c, String(+y - 1), mi).ca), prevAn = U.sum(coms, c => M.ytd(c, String(+y - 1), 12).ca);
    const objAD = U.sum(coms, c => M.objCumul(c, y, mi).ca), ratio = prev ? real / prev : 1;
    const proj = real + (prevAn - prev) * ratio, pct = objAnnuel ? real / objAnnuel * 100 : null, attendu = objAnnuel ? objAD / objAnnuel * 100 : null;
    return `<div class="kpi ${objAnnuel && proj >= objAnnuel ? 'green' : objAnnuel ? 'orange' : ''}"><div class="lab">${e(nom)} · trajectoire ${y}</div><div class="val">${U.eur(real)}</div>
      <div class="sub">${objAnnuel ? `${U.pct(pct)} de ${U.eur(objAnnuel)} · attendu à fin ${U.MOIS[mi - 1]} : ${U.pct(attendu)}` : 'objectif annuel non saisi'} · ${U.delta(real, prev)} vs N-1</div>
      ${objAnnuel ? `<div style="position:relative;height:14px;border-radius:4px;border:1px solid var(--line2);margin:8px 0 4px;background:repeating-linear-gradient(90deg,transparent 0 calc(10% - 1px),rgba(16,36,63,.15) calc(10% - 1px) 10%),#e6ecf3"><i style="display:block;height:100%;width:${U.clamp(pct, 0, 100)}%;border-radius:3px;background:linear-gradient(90deg,var(--blue-d),var(--blue))"></i><b style="position:absolute;top:-4px;bottom:-4px;left:${U.clamp(attendu, 0, 100)}%;width:4px;margin-left:-2px;border-radius:2px;background:var(--orange);box-shadow:0 0 0 2px #fff"></b></div>` : ''}
      <div class="sub">Projection au 31/12 : <b>${U.eur(proj)}</b>${objAnnuel ? ` (${proj >= objAnnuel ? '+' : ''}${U.eur(proj - objAnnuel)})` : ''}</div></div>`;
  };
  const it = M.coms().filter(c => !c.comptoir), tous = M.coms();
  const cartes = it.map(c => carteT(c.nom, [c.code], +M.objAn(c.code, y).ca || 0));
  if(it.length > 1) cartes.push(carteT('Équipe commerciale', it.map(c => c.code), U.sum(it, c => +M.objAn(c.code, y).ca || 0)));
  if(tous.length > it.length && !A.coms()) cartes.push(carteT('Global GIVEDIS', tous.map(c => c.code), +((S.d.objectifs.global || {})[y] || {}).ca || U.sum(tous, c => +M.objAn(c.code, y).ca || 0)));
  return `<div class="grid g${Math.min(4, cartes.length)}" style="margin-bottom:16px">${cartes.join('')}</div>`;
}
/* Écart avec N-1 mois par mois, cliquable */
function ecartN1(){
  const y = U.curYear(), coms = M.comCodes(), lim = clos();
  const ms = U.monthsOfYear(y).filter(m => m <= lim);
  const rows = ms.map(m => { const n = U.sum(coms, c => C.caCom(c, [m]).ca), p = U.sum(coms, c => C.caCom(c, [U.addM(m, -12)]).ca); return {m, n, p, d:n - p}; });
  let cum = 0;
  return carte('Écart avec ' + (+y - 1) + ', mois par mois', 'Cliquez sur un mois pour voir les clients qui font l\'écart', `<div class="tbl-wrap"><table class="t"><thead><tr><th>Mois</th><th class="num">CA ${y}</th><th class="num">CA ${+y - 1}</th><th class="num">Écart</th><th class="num">Écart cumulé</th></tr></thead><tbody>
    ${rows.map(r => { cum += r.d; return `<tr class="click" onclick="ACT.ecartMois('${r.m}')"><td><b>${U.monthLabel(r.m)}</b></td><td class="num">${U.eur(r.n)}</td><td class="num mute">${U.eur(r.p)}</td><td class="num"><b class="${r.d >= 0 ? 'ok-t' : 'bad-t'}">${r.d >= 0 ? '+' : ''}${U.eur(r.d)}</b></td><td class="num ${cum >= 0 ? 'ok-t' : 'bad-t'}">${cum >= 0 ? '+' : ''}${U.eur(cum)}</td></tr>`; }).join('')}
  </tbody></table></div>`);
}
const nature = (code, m) => {
  const n = M.caMois(code, m), p = M.caMois(code, U.addM(m, -12));
  if(p > 0 && n <= 0){
    if(M.caMois(code, U.addM(m, 1)) > 0 || M.caMois(code, U.addM(m, -1)) > 0) return 'Décalage de commande';
    let vide = 0; for(let i = 0; i < 6; i++) if(M.caMois(code, U.addM(m, -i)) <= 0) vide++;
    return vide >= 6 ? 'Perdu' : 'Décroché';
  }
  if(p <= 0 && n > 0) return 'Nouveau ou revenu';
  if(n < p){ const y = m.slice(0, 4), a = U.sum(U.monthsOfYear(y).filter(x => x <= m), x => M.caMois(code, x)), b = U.sum(U.monthsOfYear(y).filter(x => x <= m), x => M.caMois(code, U.addM(x, -12))); return b && a < b * .8 ? 'Baisse de fond' : 'Baisse ponctuelle'; }
  return 'En hausse';
};
M.natureEcart = nature;
ACT.ecartMois = m => {
  const coms = M.comCodes(), cl = C.D.clients.concat(C.D.clientsHors || []);
  const docs = C.D.documents.filter(d => (d.type === 'FA' || d.type === 'AV') && coms.includes(d.commercial) && (d.date.slice(0, 7) === m || d.date.slice(0, 7) === U.addM(m, -12)));
  const par = {}; docs.forEach(d => { const x = (par[d.client] = par[d.client] || {n:0, p:0}); if(d.date.slice(0, 7) === m) x.n += d.ht; else x.p += d.ht; });
  const rows = Object.entries(par).map(([code, x]) => ({c:C.D.cli[code] || {code, nom:code}, n:x.n, p:x.p, d:x.n - x.p, nat:nature(code, m)})).filter(r => Math.abs(r.d) >= 1).sort((a, b) => a.d - b.d);
  const tot = U.sum(rows, r => r.d), parNat = U.groupBy(rows, r => r.nat);
  U.modal(`<div class="eyebrow">Écart avec ${U.monthLabel(U.addM(m, -12))}</div><h3>${U.monthLabel(m)} : ${tot >= 0 ? '+' : ''}${U.eur(tot)}</h3>
    <div class="row" style="margin-bottom:10px">${Object.entries(parNat).sort((a, b) => U.sum(a[1], r => r.d) - U.sum(b[1], r => r.d)).map(([k, l]) => `<span class="tag ${U.sum(l, r => r.d) >= 0 ? 'green' : 'red'}">${e(k)} : ${U.eur(U.sum(l, r => r.d))} (${l.length})</span>`).join(' ')}</div>
    <div class="tbl-wrap" style="max-height:60vh"><table class="t"><thead><tr><th>Client</th><th>Nature</th><th class="num">${U.monthShort(m)}</th><th class="num">${U.monthShort(U.addM(m, -12))}</th><th class="num">Écart</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td>${C.D.cli[r.c.code] ? `<a href="#/client/${r.c.code}" onclick="U.closeModal()">${e(r.c.nom)}</a>` : e(r.c.nom)}</td><td class="small">${e(r.nat)}</td><td class="num">${U.eur(r.n)}</td><td class="num mute">${U.eur(r.p)}</td><td class="num"><b class="${r.d >= 0 ? 'ok-t' : 'bad-t'}">${r.d >= 0 ? '+' : ''}${U.eur(r.d)}</b></td></tr>`).join('')}</tbody></table></div>`, {wide:true, nofocus:true});
};
function jaugeMarge(){
  if(!A.marges()) return '';
  const y = U.curYear(), pm = M.confPrimeMarge(y);
  const cartes = terrain().filter(c => !c.comptoir).map(c => {
    const r = M.primeMarge(c.code, y); if(r.taux == null || r.ref == null) return '';
    const d = r.ecart, rg = r.regle || {}, pas = +rg.pas || 1, mt = +rg.montant || 0, proch = d >= 0 ? (Math.floor(d / pas + 1e-9) + 1) * pas - d : pas - d;
    return `<div class="kpi ${d >= 0 ? 'green' : 'red'}"><div class="lab">${e(c.nom)} · taux de marge ${y}</div><div class="val">${U.pct(r.taux)}</div>
      <div class="sub">référence ${+y - 1} : ${U.pct(r.ref)} · <b class="${d >= 0 ? 'ok-t' : 'bad-t'}">${d > 0 ? '+' : ''}${U.num1(d)} pt</b></div>
      <div style="position:relative;height:8px;border-radius:4px;margin:8px 0 4px;background:linear-gradient(90deg,var(--red),#e9ecf2 50%,var(--green))"><span style="position:absolute;left:${U.clamp(50 + d / 3 * 50, 0, 100)}%;top:-3px;width:3px;height:14px;background:var(--ink);border-radius:2px"></span></div>
      <div class="sub">−3 pt · réf · +3 pt — ${mt ? 'prochain palier : encore ' + U.num1(proch) + ' pt → ' + U.eur((Math.max(0, Math.floor(d / pas + 1e-9)) + 1) * mt) : 'prime marge : montant à définir'}</div></div>`;
  }).filter(Boolean);
  return cartes.length ? `<div class="grid g${Math.min(4, cartes.length)}" style="margin-bottom:16px">${cartes.join('')}</div>` : '';
}
function margeBasse(){
  if(!A.marges()) return '';
  const coms = M.coms(), com = coms.some(c => c.code === UI.get('tb_bas')) ? UI.get('tb_bas') : (terrain()[0] || coms[0] || {}).code; if(!com) return '';
  const y = U.curYear(), ms = U.monthsOfYear(y).filter(m => m <= clos());
  const rows = C.D.clients.filter(c => c.commercial === com).map(c => { const r = C.caCli(c.code, ms); return {c, ca:r.ca, tx:r.ca ? r.marge / r.ca * 100 : null}; }).filter(r => r.ca > 0);
  const caT = U.sum(rows, r => r.ca), mgT = U.sum(rows, r => r.ca * r.tx / 100), txP = caT ? mgT / caT * 100 : 0;
  const bas = rows.filter(r => r.tx < txP && r.ca >= 1000).map(r => Object.assign(r, {manque:r.ca * (txP - r.tx) / 100})).sort((a, b) => b.manque - a.manque).slice(0, 10);
  const gain = U.sum(bas, r => r.manque), gain2 = U.sum(bas, r => r.ca * .02);
  return carte('Clients qui tirent la marge vers le bas', 'depuis janvier ' + y, `<div class="row" style="margin-bottom:10px"><select class="inline" onchange="UI.set('tb_bas',this.value)">${coms.map(c => `<option value="${c.code}" ${c.code === com ? 'selected' : ''}>${e(c.nom)}</option>`).join('')}</select><span class="hint">Taux du portefeuille : <b>${U.pct(txP)}</b> sur ${U.eur(caT)}</span></div>
    <div class="note blue" style="margin-bottom:10px">Simulation : si ces ${bas.length} clients remontaient au taux du portefeuille, <b>+${U.eur(gain)}</b> de marge, soit <b>+${U.num1(caT ? gain / caT * 100 : 0)} pt</b> sur le taux. Avec seulement +2 points chez eux : +${U.eur(gain2)}.</div>
    ${bas.length ? `<table class="t"><thead><tr><th>Client</th><th class="num">CA ${y}</th><th class="num">Taux</th><th class="num">Écart</th><th class="num">Marge « manquante »</th></tr></thead><tbody>${bas.map(r => `<tr><td>${lien(r.c)}</td><td class="num">${U.eur(r.ca)}</td><td class="num bad-t">${U.pct(r.tx)}</td><td class="num">${U.num1(r.tx - txP)} pt</td><td class="num"><b>${U.eur(r.manque)}</b></td></tr>`).join('')}</tbody></table>` : U.empty('Aucun client nettement sous le taux du portefeuille.')}`);
}
function mouvements(){
  const m = clos(), s = M.seuil();
  const col = M.coms().map(c => {
    const G = M.clientsDe(c.code, m), nv = M.nouveauxDuMois(c.code, m), nvId = new Set(nv.map(x => x.client.code));
    const revenus = G.filter(g => !nvId.has(g.code) && M.caMois(g.code, m) >= s && [1, 2, 3].every(i => M.caMois(g.code, U.addM(m, -i)) <= 0));
    const decro = G.filter(g => M.caMois(g.code, m) <= 0 && M.caMois(g.code, U.addM(m, -1)) <= 0 && [2, 3, 4, 5, 6, 7].filter(i => M.caMois(g.code, U.addM(m, -i)) > 0).length >= 4)
      .map(g => ({g, moy:U.sum([2, 3, 4, 5, 6, 7], i => M.caMois(g.code, U.addM(m, -i))) / 6})).sort((a, b) => b.moy - a.moy);
    return `<div><h4 style="margin-bottom:6px">${e(c.nom)}</h4>
      <div class="hint">Gagnés (nouveaux) : <b>${nv.length}</b></div>${nv.slice(0, 4).map(x => `<div class="small">• ${lien(x.client)}</div>`).join('')}
      <div class="hint" style="margin-top:8px">Revenus après 3 mois sans commande : <b>${revenus.length}</b></div>${revenus.slice(0, 4).map(g => `<div class="small">• ${lien(g)} <span class="hint">${U.eur(M.caMois(g.code, m))}</span></div>`).join('')}
      <div class="hint bad-t" style="margin-top:8px">Décrochent (réguliers, rien depuis 2 mois) : <b>${decro.length}</b></div>${decro.slice(0, 6).map(x => `<div class="small">• ${lien(x.g)} <span class="hint">${U.eur(x.moy)}/mois</span></div>`).join('')}</div>`;
  });
  return carte('Mouvements de clients', U.monthLabel(m), `<div class="grid g${Math.min(3, col.length)}" style="align-items:start">${col.join('')}</div>`);
}
function grosNonVisites(){
  if(!A.can('visites')) return '';
  const m = clos(), J = 45;
  const col = terrain().filter(c => !c.comptoir).map(c => {
    const G = M.clientsDe(c.code, m).map(g => ({g, t:ca12(g.code, m)})).sort((a, b) => b.t - a.t).slice(0, 20)
      .map(x => { const v = M.visitesClient(x.g.code)[0]; x.der = v ? v.date : null; x.j = v ? U.daysBetween(v.date, U.todayIso()) : null; return x; }).filter(x => x.j == null || x.j > J);
    return `<div><h4 style="margin-bottom:6px">${e(c.nom)} <span class="hint">${G.length} / 20 premiers clients</span></h4>${G.length ? G.slice(0, 8).map(x => `<div class="row small" style="justify-content:space-between;padding:3px 0;border-top:1px solid var(--line);flex-wrap:nowrap"><span>${lien(x.g)}</span><span class="hint">${U.keur(x.t)} · ${x.der ? 'vu il y a ' + x.j + ' j' : 'jamais vu'}</span></div>`).join('') : '<p class="hint">Tous vus récemment.</p>'}</div>`;
  });
  return col.length ? carte('Gros clients pas visités depuis 45 jours', '20 premiers clients par CA sur 12 mois', `<div class="grid g${Math.min(3, col.length)}" style="align-items:start">${col.join('')}</div>`) : '';
}
function panier(){
  const m = clos(), mP = U.addM(m, -12), s = M.seuil();
  const rows = M.coms().map(c => {
    const G = M.clientsDe(c.code, m), ach = G.filter(g => M.caMois(g.code, m) > 0), achP = G.filter(g => M.caMois(g.code, mP) > 0);
    const act = ach.filter(g => M.caMois(g.code, m) >= s).length, actP = achP.filter(g => M.caMois(g.code, mP) >= s).length;
    const t = U.sum(ach, g => M.caMois(g.code, m)), tP = U.sum(achP, g => M.caMois(g.code, mP)), pan = ach.length ? t / ach.length : 0, panP = achP.length ? tP / achP.length : 0;
    const lect = achP.length && panP ? (ach.length >= achP.length && pan < panP ? 'plus de clients, paniers plus petits' : ach.length < achP.length && pan >= panP ? 'moins de clients, paniers plus gros' : ach.length >= achP.length ? 'plus de clients et paniers plus gros' : 'moins de clients et paniers plus petits') : '';
    return `<tr><td><b>${e(c.nom)}</b></td><td class="num">${ach.length} <span class="hint">/ ${achP.length}</span></td><td class="num">${act} <span class="hint">/ ${actP}</span></td><td class="num"><b>${U.eur(pan)}</b></td><td class="num mute">${U.eur(panP)}</td><td>${U.delta(pan, panP)}</td><td class="hint">${lect}</td></tr>`;
  });
  return carte('Clients actifs et panier moyen', `${U.monthLabel(m)} face à ${U.monthLabel(mP)} (même portefeuille)`, `<div class="tbl-wrap"><table class="t"><thead><tr><th>Portefeuille</th><th class="num">Acheteurs / N-1</th><th class="num">Actifs ≥ ${U.eur(s)} / N-1</th><th class="num">Panier moyen</th><th class="num">N-1</th><th>Évol.</th><th>Lecture</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`);
}
function prospection(){
  if(!A.can('visites')) return '';
  const y = U.curYear();
  const rows = terrain().filter(c => !c.comptoir).map(c => {
    const vs = S.d.visites.filter(v => v.commercial === c.code && v.date.slice(0, 4) === y && v.type === 'Prospection');
    const first = {}; vs.forEach(v => { const k = v.client || ('p:' + U.norm(v.clientNom)); if(!first[k] || v.date < first[k].date) first[k] = v; });
    let caConv = 0;
    const conv = Object.entries(first).filter(([k, v]) => { if(k.startsWith('p:')) return false; const m0 = v.date.slice(0, 7);
      for(let i = 1; i <= 12; i++) if(M.caMois(k, U.addM(m0, -i)) > 0) return false;
      const apres = U.sum(U.rangeM(m0, ref()).filter(m => m.slice(0, 4) === y), m => M.caMois(k, m)); if(apres >= M.seuil()){ caConv += apres; return true; } return false; });
    const n = Object.keys(first).length, pot = U.sum(vs, v => +(v.prospection || {}).potentiel || 0);
    return `<tr><td><b>${e(c.nom)}</b></td><td class="num">${vs.length}</td><td class="num">${n}</td><td class="num"><b>${conv.length}</b></td><td class="num">${n ? `<span class="tag ${conv.length / n >= .2 ? 'green' : 'orange'}">${U.pct(conv.length / n * 100)}</span>` : '—'}</td><td class="num">${U.eur(caConv)}</td><td class="num">${conv.length ? U.num1(vs.length / conv.length) : '—'}</td><td class="num">${U.keur(pot)}</td></tr>`;
  });
  return rows.length ? carte('Efficacité de la prospection', 'depuis janvier ' + y, `<div class="tbl-wrap"><table class="t"><thead><tr><th>Commercial</th><th class="num">RDV prospection</th><th class="num">Prospects vus</th><th class="num">Devenus clients</th><th class="num">Transformation</th><th class="num">CA de ces clients</th><th class="num">RDV par client gagné</th><th class="num">Potentiel déclaré</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
    <p class="hint">« Devenu client » : au moins ${U.eur(M.seuil())} d'achats depuis le mois de sa première visite de prospection, sans aucun achat dans les 12 mois d'avant.</p>`) : '';
}
function dependance(){
  const m = clos();
  const cartes = M.coms().map(c => {
    const G = M.clientsDe(c.code, m).map(g => ({g, t:ca12(g.code, m)})).filter(x => x.t > 0).sort((a, b) => b.t - a.t);
    const tot = U.sum(G, x => x.t), t10 = U.sum(G.slice(0, 10), x => x.t), part = tot ? t10 / tot * 100 : 0;
    return `<div class="kpi ${part >= 60 ? 'red' : part >= 45 ? 'orange' : 'green'}"><div class="lab">${e(c.nom)}</div><div class="val">${U.pct(part)}</div><div class="sub">du CA 12 mois fait par les 10 premiers clients</div>${U.progress(part, part >= 60 ? 'bad' : part >= 45 ? 'warn' : 'ok')}<div class="sub" style="margin-top:4px">1er client : ${G.length ? e(G[0].g.nom) + ' · ' + U.pct(tot ? G[0].t / tot * 100 : 0) : '—'}</div></div>`;
  });
  return carte('Dépendance aux 10 premiers clients', '12 mois glissants jusqu\'à ' + U.monthLabel(m), `<div class="grid g${Math.min(4, cartes.length)}">${cartes.join('')}</div>`);
}
function rdvSemaine(){
  if(!A.can('visites')) return '';
  const wk = U.isoWeek(U.todayIso()), lun = U.weekMonday(wk), ven = U.addD(lun, 4);
  const col = terrain().filter(c => !c.comptoir).map(c => { const vs = S.d.visites.filter(v => v.commercial === c.code && v.date >= lun && v.date <= ven).sort((a, b) => a.date.localeCompare(b.date));
    return `<div><h4 style="margin-bottom:6px">${e(c.nom)} <span class="hint">${vs.length} RDV</span></h4>${vs.slice(0, 10).map(v => `<div class="small" style="padding:2px 0;border-top:1px solid var(--line)">${U.fdate(v.date).slice(0, 5)} · ${v.client ? lien(C.D.cli[v.client] || {code:v.client, nom:v.clientNom || v.client}) : e(v.clientNom || '')} ${UI.tag(v.type, v.type === 'Prospection' ? 'blue' : '')} ${UI.tag(v.resultat, S.tagResultat(v.resultat))}</div>`).join('') || '<p class="hint">Aucun RDV remonté.</p>'}</div>`; });
  return col.length ? carte('RDV de la semaine', `Semaine ${wk.slice(6)} · du ${U.fdate(lun)} au ${U.fdate(ven)}`, `<div class="grid g${Math.min(3, col.length)}" style="align-items:start">${col.join('')}</div>`) : '';
}
const dashOrig = V.dashboard.render;
V.dashboard.render = p => bandeauAlertes() + checklist() + trajectoire() + dashOrig(p) + ecartN1() + jaugeMarge() + rdvSemaine() + margeBasse() + mouvements() + grosNonVisites() + panier() + prospection() + dependance();

/* =================== BILAN ANNUEL =================== */
V.bilan = {eyebrow:'Pilotage', title:'Bilan annuel', render(){
  const y = UI.get('bi_year', U.curYear()), yp = String(+y - 1), coms = M.coms(), lim = y === U.curYear() ? clos() : y + '-12';
  const choix = UI.get('bi_com', ''), sel = choix && coms.some(c => c.code === choix) ? [choix] : coms.map(c => c.code), nom = sel.length === 1 ? C.nomCom(sel[0]) : (A.coms() ? 'Mon périmètre' : 'Vue d\'ensemble GIVEDIS');
  const ms = U.monthsOfYear(y).filter(m => m <= lim), msP = ms.map(m => U.addM(m, -12));
  const N = C.caComs(sel, ms), P = C.caComs(sel, msP), obj = U.sum(sel, c => +M.objAn(c, y).ca || 0), objAD = U.sum(sel, c => M.objCumul(c, y, ms.length).ca);
  const cls = C.D.clients.filter(c => sel.includes(c.commercial));
  const rows = cls.map(c => { const n = C.caCli(c.code, ms), p = C.caCli(c.code, msP); return {c, n:n.ca, p:p.ca, d:n.ca - p.ca, mg:n.marge}; }).filter(r => r.n || r.p);
  const cat = r => r.p <= 0 ? 'Nouveaux / revenus' : r.n <= 0 ? 'Perdus' : r.d >= 0 ? 'En progression' : 'En baisse';
  const esc = ['En progression', 'Nouveaux / revenus', 'En baisse', 'Perdus'].map(k => ({k, l:rows.filter(r => cat(r) === k)})).map(x => Object.assign(x, {v:U.sum(x.l, r => r.d)}));
  const autres = (N.ca - P.ca) - U.sum(esc, x => x.v);
  const tri = [1, 2, 3, 4].map(q => { const qm = U.monthsOfYear(y).slice((q - 1) * 3, q * 3).filter(m => m <= lim); const n = C.caComs(sel, qm), p = C.caComs(sel, qm.map(m => U.addM(m, -12))); return {q, n, p, ok:qm.length}; });
  const vs = M.visites().filter(v => sel.includes(v.commercial) && v.date.slice(0, 4) === y && v.date.slice(0, 7) <= lim);
  const nv = ms.reduce((t, m) => t + U.sum(sel, c => M.nouveauxDuMois(c, m).length), 0);
  const ratio = P.ca ? N.ca / P.ca : 1, prevAn = C.caComs(sel, U.monthsOfYear(yp)).ca, proj = y === U.curYear() ? N.ca + (prevAn - P.ca) * ratio : N.ca;
  const relancer = rows.filter(r => ['Perdus', 'En baisse'].includes(cat(r)) && r.p > 1500).sort((a, b) => a.d - b.d).slice(0, 15);
  const top = rows.slice().sort((a, b) => b.n - a.n).slice(0, 15);
  const moisRows = ms.map(m => { const n = C.caComs(sel, [m]).ca, p = C.caComs(sel, [U.addM(m, -12)]).ca;
    const contrib = cls.map(c => ({c, d:M.caMois(c.code, m) - M.caMois(c.code, U.addM(m, -12))})).filter(x => Math.abs(x.d) > 1).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 4);
    return {m, n, p, d:n - p, contrib}; });
  const concl = [];
  concl.push(`${nom} réalise ${U.eur(N.ca)} sur ${ms.length} mois, ${N.ca >= P.ca ? 'en hausse' : 'en baisse'} de ${U.pct(Math.abs(U.varPct(N.ca, P.ca) || 0))} face à ${yp} (${N.ca - P.ca >= 0 ? '+' : ''}${U.eur(N.ca - P.ca)}).`);
  if(obj) concl.push(`L'objectif annuel de ${U.eur(obj)} est atteint à ${U.pct(N.ca / obj * 100)} ; la projection au 31/12 donne ${U.eur(proj)} (${proj >= obj ? 'objectif atteint' : 'manque ' + U.eur(obj - proj)}).`);
  const pire = esc.slice().sort((a, b) => a.v - b.v)[0], mieux = esc.slice().sort((a, b) => b.v - a.v)[0];
  if(mieux && mieux.v > 0) concl.push(`Le principal moteur : clients « ${mieux.k.toLowerCase()} » (+${U.eur(mieux.v)}, ${mieux.l.length} clients).`);
  if(pire && pire.v < 0) concl.push(`Le principal frein : clients « ${pire.k.toLowerCase()} » (${U.eur(pire.v)}, ${pire.l.length} clients) — ${relancer.length} clients prioritaires à relancer.`);
  if(A.marges()) concl.push(`Taux de marge ${U.pct(N.tx)} (${N.tx - P.tx >= 0 ? '+' : ''}${U.num1(N.tx - P.tx)} pt vs ${yp}).`);
  return `<div class="filters no-print">${UI.selYear('bi_year')}<select class="inline" onchange="UI.set('bi_com',this.value)">${coms.length > 1 ? `<option value="">${A.coms() ? 'Mon périmètre' : 'Vue d\'ensemble'}</option>` : ''}${coms.map(c => `<option value="${c.code}" ${c.code === choix ? 'selected' : ''}>${e(c.nom)}</option>`).join('')}</select><span class="spacer"></span><button class="btn" onclick="window.print()">${U.icon('print')} PDF</button></div>
  <div class="card" style="border-top:5px solid var(--blue)"><div class="row between"><div><div class="eyebrow">Bilan annuel ${y} · face à ${yp} · à périmètre constant, mêmes mois</div><h2>${e(nom)}</h2></div><img src="assets/logo-givedis.png" alt="GIVEDIS" style="height:30px"></div><div class="hint">Mois pris en compte : janvier → ${U.MOIS[ms.length - 1] || '—'} · édité le ${U.fdateL(U.todayIso())}</div></div>
  <div class="grid g5" style="margin-bottom:16px">${UI.kpi('CA ' + y, U.eur(N.ca), U.delta(N.ca, P.ca) + ' vs ' + yp)}${A.marges() ? UI.kpi('Marge', U.eur(N.marge), 'taux ' + U.pct(N.tx) + ' (' + (N.tx - P.tx >= 0 ? '+' : '') + U.num1(N.tx - P.tx) + ' pt)', 'kraft') : ''}
    ${UI.kpi('Objectif', obj ? U.pct(N.ca / obj * 100) : '—', obj ? 'attendu à date ' + U.pct(objAD / obj * 100) : 'non saisi', obj && N.ca >= objAD ? 'green' : 'orange')}${UI.kpi('Atterrissage', U.eur(proj), y === U.curYear() ? 'projection au 31/12' : 'exercice clos', 'blue')}${UI.kpi('Nouveaux clients', U.num(nv), vs.length + ' visites', 'yellow')}</div>
  <div class="grid g2">
    <div class="card"><h3 style="margin-bottom:10px">D'où vient l'écart sur l'année</h3>${U.hbars(esc.map(x => ({label:x.k, sub:x.l.length + ' clients', value:x.v, color:x.v >= 0 ? U.COL.green : U.COL.red})).concat([{label:'Autres (hors portefeuille, ajustements)', value:autres, color:U.COL.steel}]), {fmt:v => (v >= 0 ? '+' : '') + U.eur(v)})}</div>
    <div class="card"><h3 style="margin-bottom:10px">Trimestres</h3><table class="t"><thead><tr><th>Trimestre</th><th class="num">${y}</th><th class="num">${yp}</th><th class="num">Évol.</th>${A.marges() ? '<th class="num">Taux</th>' : ''}</tr></thead><tbody>${tri.map(t => t.ok ? `<tr><td>T${t.q}</td><td class="num"><b>${U.eur(t.n.ca)}</b></td><td class="num mute">${U.eur(t.p.ca)}</td><td class="num">${U.delta(t.n.ca, t.p.ca)}</td>${A.marges() ? `<td class="num">${U.pct(t.n.tx)}</td>` : ''}</tr>` : `<tr><td>T${t.q}</td><td colspan="4" class="mute">à venir</td></tr>`).join('')}</tbody></table></div></div>
  <div class="card flush"><div class="card-h"><h3>Mois par mois : l'écart et les clients qui le font</h3></div><div class="tbl-wrap"><table class="t"><thead><tr><th>Mois</th><th class="num">${y}</th><th class="num">${yp}</th><th class="num">Écart</th><th>Principaux clients de l'écart (nature)</th></tr></thead><tbody>
    ${moisRows.map(r => `<tr class="click" onclick="ACT.ecartMoisSel('${r.m}','${sel.join(',')}')"><td><b>${U.monthLabel(r.m)}</b></td><td class="num">${U.eur(r.n)}</td><td class="num mute">${U.eur(r.p)}</td><td class="num"><b class="${r.d >= 0 ? 'ok-t' : 'bad-t'}">${r.d >= 0 ? '+' : ''}${U.eur(r.d)}</b></td>
      <td class="small">${r.contrib.map(x => `${e(x.c.nom)} <span class="${x.d >= 0 ? 'ok-t' : 'bad-t'}">${x.d >= 0 ? '+' : ''}${U.keur(x.d)}</span> <span class="hint">(${e(nature(x.c.code, r.m).toLowerCase())})</span>`).join(' · ')}</td></tr>`).join('')}</tbody></table></div></div>
  <div class="grid g2">
    <div class="card"><h3 style="margin-bottom:10px">Classement clients ${y}</h3><table class="t"><thead><tr><th>#</th><th>Client</th><th class="num">CA</th><th class="num">${yp}</th><th class="num">Évol.</th></tr></thead><tbody>${top.map((r, i) => `<tr><td>${i + 1}</td><td>${lien(r.c)}</td><td class="num"><b>${U.eur(r.n)}</b></td><td class="num mute">${U.eur(r.p)}</td><td class="num">${r.p ? U.delta(r.n, r.p) : UI.tag('nouveau', 'yellow')}</td></tr>`).join('')}</tbody></table></div>
    <div class="card"><h3 style="margin-bottom:10px">Clients à relancer en priorité</h3>${relancer.length ? `<table class="t"><thead><tr><th>Client</th><th class="num">${yp}</th><th class="num">${y}</th><th class="num">Écart</th></tr></thead><tbody>${relancer.map(r => `<tr><td>${lien(r.c)}<div class="hint">${cat(r)}</div></td><td class="num">${U.eur(r.p)}</td><td class="num">${U.eur(r.n)}</td><td class="num bad-t"><b>${U.eur(r.d)}</b></td></tr>`).join('')}</tbody></table>` : U.empty('Aucun client prioritaire.')}</div></div>
  <div class="card"><h3 style="margin-bottom:10px">Activité terrain</h3><div class="grid g4">${UI.kpi('Visites', U.num(vs.length), U.num1(vs.length / Math.max(1, ms.length)) + ' par mois')}${UI.kpi('Prospection', U.num(vs.filter(v => v.type === 'Prospection').length), '', 'blue')}${UI.kpi('Ventes en visite', U.num(vs.filter(S.estCommande).length), '', 'green')}${UI.kpi('Devis établis', U.num(vs.filter(v => v.resultat === 'Devis établi').length), '', 'kraft')}</div></div>
  <div class="card" style="border-left:5px solid var(--blue)"><h3 style="margin-bottom:10px">Conclusion</h3>${concl.map(t => `<p style="margin:0 0 8px">${e(t)}</p>`).join('')}</div>`;
}};
ACT.ecartMoisSel = (m, sel) => { const keep = UI.get('db_com', ''); ACT.ecartMois(m); };

/* =================== RÉUNION HEBDOMADAIRE + MOT DE LA DIRECTION =================== */
V.reunion = {eyebrow:'Pilotage', title:'Réunion hebdomadaire', render(){
  const cur = U.isoWeek(U.todayIso()), wk = UI.get('re_wk', cur), lun = U.weekMonday(wk), ven = U.addD(lun, 4);
  const R = (S.d.reunions || []).find(r => r.semaine === wk) || {semaine:wk, date:lun, participants:'', sujets:'', compteRendu:'', commentaireChiffres:'', actions:[]};
  const prec = (S.d.reunions || []).filter(r => r.semaine < wk).sort((a, b) => b.semaine.localeCompare(a.semaine))[0];
  const ed = A.canEdit('reunion'), dis = ed ? '' : 'disabled', mot = (S.d.direction || {})[wk] || {};
  const semaines = []; for(let i = -12; i <= 1; i++) semaines.push(U.addW(cur, i));
  (S.d.reunions || []).forEach(r => { if(!semaines.includes(r.semaine)) semaines.push(r.semaine); }); semaines.sort().reverse();
  const mk = lun.slice(0, 7) > C.dernierMois() ? C.dernierMois() : lun.slice(0, 7);
  const point = terrain().map(c => { const vs = S.d.visites.filter(v => v.commercial === c.code && v.date >= lun && v.date <= ven); const caM = C.caCom(c.code, [mk]).ca, o = M.objMois(c.code, mk).ca;
    return `<tr><td><b>${e(c.nom)}</b></td><td class="num">${U.eur(caM)}</td><td class="num">${o ? U.pct(caM / o * 100) : '—'}</td><td class="num">${vs.length}</td><td class="num">${vs.filter(v => v.type === 'Prospection').length}</td><td class="num">${vs.filter(S.estCommande).length}</td><td class="num">${vs.filter(v => v.resultat === 'Devis établi').length}</td></tr>`; }).join('');
  return `<div class="filters no-print"><select class="inline" onchange="UI.set('re_wk',this.value)">${semaines.map(w => `<option value="${w}" ${w === wk ? 'selected' : ''}>Semaine ${w.slice(6)} · ${U.fdate(U.weekMonday(w))} → ${U.fdate(U.addD(U.weekMonday(w), 4))}${(S.d.reunions || []).some(r => r.semaine === w) ? ' ✓' : ''}</option>`).join('')}</select>
    <span class="spacer"></span><button class="btn ghost" onclick="window.print()">${U.icon('print')} PDF</button>${ed ? `<button class="btn" onclick="ACT.saveReunion('${wk}')">${U.icon('save')} Enregistrer la réunion</button>` : ''}</div>
  <div class="card" style="border-top:5px solid var(--blue)"><div class="row between"><div><div class="eyebrow">Réunion hebdomadaire · semaine ${wk.slice(6)}</div><h2>Du lundi ${U.fdate(lun)} au vendredi ${U.fdate(ven)}</h2></div><img src="assets/logo-givedis.png" alt="GIVEDIS" style="height:30px"></div></div>
  <div class="card" style="border-left:5px solid var(--orange)"><div class="card-h"><h3>${U.icon('note')} Le Mot de la Direction</h3>${mot.maj ? `<span class="hint">${e(mot.auteur || 'Direction')} · ${U.fdate(mot.maj.slice(0, 10))}</span>` : ''}</div>
    ${A.canEdit('motDirection') ? `<textarea id="reMot" placeholder="Message de la direction à l'équipe pour cette semaine…">${e(mot.texte || '')}</textarea><div class="row end no-print" style="margin-top:8px"><button class="btn ghost" onclick="ACT.saveMot('${wk}')">Publier le mot de la direction</button></div><div class="print-only" style="white-space:pre-wrap">${e(mot.texte || '')}</div>`
      : `<div style="white-space:pre-wrap">${e(mot.texte || 'Pas de mot de la direction cette semaine.')}</div><p class="hint">Écrit uniquement par la direction.</p>`}</div>
  <div class="grid g2">
    <div class="card"><h3 style="margin-bottom:10px">Participants et sujets</h3><label class="f"><span>Participants</span><input id="rePart" value="${e(R.participants || '')}" ${dis} placeholder="Julien, Clément, Lorris"></label><label class="f"><span>Sujets</span><textarea id="reSuj" ${dis}>${e(R.sujets || '')}</textarea></label></div>
    <div class="card"><h3 style="margin-bottom:10px">Point chiffré (calculé)</h3><table class="t"><thead><tr><th>Commercial</th><th class="num">CA ${U.MOIS[+mk.slice(5) - 1]}</th><th class="num">% obj.</th><th class="num">RDV sem.</th><th class="num">Prosp.</th><th class="num">Ventes</th><th class="num">Devis</th></tr></thead><tbody>${point}</tbody></table>
      <label class="f" style="margin-top:10px"><span>Commentaire sur les chiffres</span><textarea id="reCom" ${dis} style="min-height:60px">${e(R.commentaireChiffres || '')}</textarea></label></div></div>
  ${prec && (prec.actions || []).length ? `<div class="card"><h3 style="margin-bottom:10px">Suivi des actions de la réunion précédente <span class="hint">(semaine ${prec.semaine.slice(6)})</span></h3><table class="t"><thead><tr><th>Fait</th><th>Action</th><th>Qui</th><th>Échéance</th></tr></thead><tbody>${prec.actions.map((a, i) => `<tr><td><input type="checkbox" ${a.fait ? 'checked' : ''} ${dis} onchange="ACT.actionFaite('${prec.semaine}',${i},this.checked)"></td><td class="${a.fait ? 'mute' : ''}">${e(a.texte)}</td><td>${e(a.qui || '')}</td><td>${U.fdate(a.echeance)}</td></tr>`).join('')}</tbody></table></div>` : ''}
  <div class="card"><h3 style="margin-bottom:10px">Compte rendu</h3><textarea id="reCR" ${dis} style="min-height:180px">${e(R.compteRendu || '')}</textarea></div>
  <div class="card"><div class="card-h"><h3>Plan d'action de la semaine suivante</h3>${ed ? `<button class="btn ghost sm no-print" onclick="ACT.ajoutAction()">${U.icon('plus')} Ajouter une action</button>` : ''}</div>
    <table class="t" id="reActions"><thead><tr><th>Action</th><th>Qui</th><th>Échéance</th><th></th></tr></thead><tbody>${(R.actions || []).map(a => ligneAction(a, dis)).join('')}</tbody></table></div>`;
}};
const ligneAction = (a, dis) => `<tr class="reA"><td><input class="aT" value="${e(a.texte || '')}" ${dis}></td><td><input class="aQ" value="${e(a.qui || '')}" ${dis} style="width:140px"></td><td><input type="date" class="aE" value="${a.echeance || ''}" ${dis} style="width:150px"></td><td>${dis ? '' : `<button class="btn ghost icon sm no-print" onclick="this.closest('tr').remove()">${U.icon('trash')}</button>`}</td></tr>`;
ACT.ajoutAction = () => { document.querySelector('#reActions tbody').insertAdjacentHTML('beforeend', ligneAction({echeance:U.addD(U.weekMonday(UI.get('re_wk', U.isoWeek(U.todayIso()))), 11)}, '')); };
ACT.saveReunion = async wk => {
  const g = id => (document.getElementById(id) || {}).value || '';
  const old = (S.d.reunions || []).find(r => r.semaine === wk) || {id:U.uid(), semaine:wk, date:U.weekMonday(wk), createdAt:new Date().toISOString()};
  const actions = [...document.querySelectorAll('.reA')].map(tr => ({texte:tr.querySelector('.aT').value.trim(), qui:tr.querySelector('.aQ').value.trim(), echeance:tr.querySelector('.aE').value, fait:false})).filter(a => a.texte);
  const r = Object.assign({}, old, {participants:g('rePart'), sujets:g('reSuj'), commentaireChiffres:g('reCom'), compteRendu:g('reCR'), actions:actions.map(a => Object.assign(a, {fait:((old.actions || []).find(x => x.texte === a.texte) || {}).fait || false})), updatedAt:new Date().toISOString(), auteur:A.current.nom});
  S.d.reunions = (S.d.reunions || []).filter(x => x.semaine !== wk).concat([r]);
  await S.save('reunions'); U.toast('Réunion enregistrée.', 'ok'); App.render();
};
ACT.saveMot = async wk => { S.d.direction[wk] = {texte:document.getElementById('reMot').value, maj:new Date().toISOString(), auteur:A.current.nom}; await S.save('direction'); U.toast('Mot de la direction publié.', 'ok'); App.render(); };
ACT.actionFaite = async (wk, i, v) => { const r = (S.d.reunions || []).find(x => x.semaine === wk); if(!r) return; r.actions[i].fait = v; await S.save('reunions'); App.render(); };

/* =================== ANALYSE v2 + COMPARAISON N / N-1 =================== */
const anaOrig = V.analyse.render;
V.analyse.render = p => anaOrig(p) + predictif() + comparaison();
function predictif(){
  const coms = UI.comFilter('an_com'), m = ref(), today = C.dateRef(), y = m.slice(0, 4);
  const rows = C.D.clients.filter(c => coms.includes(c.commercial)).map(c => {
    const last = C.D.derniereFacture[c.code]; if(!last) return null;
    const ms12 = U.rangeM(U.addM(m, -11), m), vals = ms12.map(x => M.caMois(c.code, x)), moy12 = U.sum(vals) / 12, moy3 = U.sum(vals.slice(-3)) / 3;
    const actifsMois = vals.filter(v => v > 0).length; if(actifsMois < 3) return null;
    const rythme = 365 / Math.max(1, actifsMois), jours = U.daysBetween(last, today), attendu = U.addD(last, Math.round(rythme));
    const tendance = moy12 ? (moy3 - moy12) / moy12 * 100 : 0;
    const sd = Math.sqrt(U.sum(vals, v => Math.pow(v - moy12, 2)) / 12), cv = moy12 ? sd / moy12 : 0;
    let score = 0; if(jours > rythme * 2) score += 40; else if(jours > rythme * 1.4) score += 20; if(tendance < -40) score += 30; else if(tendance < -20) score += 15;
    const ytd = U.sum(U.monthsOfYear(y).filter(x => x <= m), x => M.caMois(c.code, x)), ytdP = U.sum(U.monthsOfYear(y).filter(x => x <= m), x => M.caMois(c.code, U.addM(x, -12)));
    if(ytdP > 0 && ytd < ytdP * .7) score += 20; if(cv > 1.2) score -= 10;
    const anP = U.sum(U.monthsOfYear(String(+y - 1)), x => M.caMois(c.code, x)), proj = ytdP > 0 ? ytd + (anP - ytdP) * (ytd / ytdP) : ytd * 12 / Math.max(1, +m.slice(5, 7));
    return {c, moy12, tendance, jours, rythme, attendu, score:U.clamp(score, 0, 100), proj, ytd};
  }).filter(Boolean);
  const risque = rows.filter(r => r.score >= 40).sort((a, b) => b.score - a.score || b.moy12 - a.moy12);
  const attendus = rows.filter(r => r.attendu >= U.addD(today, -7) && r.attendu <= U.addD(today, 21) && r.moy12 > 300).sort((a, b) => a.attendu.localeCompare(b.attendu));
  /* Contrôle sur le passé : clients notés « à risque » il y a 6 mois, ont-ils vraiment baissé ? */
  const m6 = U.addM(m, -6); let alertes = 0, justes = 0;
  C.D.clients.filter(c => coms.includes(c.commercial)).forEach(c => {
    const v = U.rangeM(U.addM(m6, -11), m6).map(x => M.caMois(c.code, x)); if(v.filter(x => x > 0).length < 3) return;
    const a = U.sum(v) / 12, b = U.sum(v.slice(-3)) / 3; if(a && (b - a) / a < -.4){ alertes++; const apres = U.sum(U.rangeM(U.addM(m6, 1), m), x => M.caMois(c.code, x)) / 6; if(apres < a * .8) justes++; }
  });
  return `<h2 style="margin:8px 0 12px">Prédictif</h2>
  <div class="grid g3" style="margin-bottom:16px">${UI.kpi('Clients à risque', U.num(risque.length), U.eur(U.sum(risque, r => r.moy12 * 12)) + ' de CA annuel en jeu', 'red')}${UI.kpi('Commandes attendues', U.num(attendus.length), 'dans les 3 prochaines semaines selon leur rythme', 'blue')}
    ${UI.kpi('Fiabilité du modèle', alertes ? U.pct(justes / alertes * 100) : '—', alertes ? `${justes} alertes justes sur ${alertes} il y a 6 mois` : 'pas assez d\'historique', alertes && justes / alertes >= .6 ? 'green' : 'orange')}</div>
  <div class="grid g2">
    <div class="card flush"><div class="card-h"><h3>${U.icon('alert')} Risque de décrochage</h3><span class="hint">rythme d'achat, tendance 3 mois, cumul vs N-1</span></div>
      ${UI.table('an_risk', risque, [{key:'nom', label:'Client', fmt:r => lien(r.c), get:r => r.c.nom}, {key:'score', label:'Risque', num:true, fmt:r => `<b class="${r.score >= 60 ? 'bad-t' : 'warn-t'}">${r.score}</b>`, get:r => r.score},
        {key:'j', label:'Sans commande', num:true, fmt:r => `${r.jours} j <div class="hint">rythme ~${Math.round(r.rythme)} j</div>`, get:r => r.jours}, {key:'t', label:'Tendance', num:true, fmt:r => `<span class="${r.tendance < 0 ? 'bad-t' : 'ok-t'}">${U.pct(r.tendance)}</span>`, get:r => r.tendance},
        {key:'m', label:'CA moyen / mois', num:true, fmt:r => U.eur(r.moy12), get:r => r.moy12}], {sort:'score', per:12, empty:'Aucun client à risque.'})}</div>
    <div class="card flush"><div class="card-h"><h3>Commandes attendues</h3><span class="hint">d'après le rythme habituel de chaque client</span></div>
      ${UI.table('an_att', attendus, [{key:'nom', label:'Client', fmt:r => lien(r.c), get:r => r.c.nom}, {key:'a', label:'Attendue vers le', fmt:r => U.fdate(r.attendu), get:r => r.attendu}, {key:'m', label:'Panier habituel', num:true, fmt:r => U.eur(r.moy12 * 12 / Math.max(1, 365 / r.rythme)), get:r => r.moy12},
        {key:'p', label:'Projection ' + y, num:true, fmt:r => U.eur(r.proj), get:r => r.proj}], {sort:'a', dir:1, per:12, empty:'Aucune commande attendue.'})}</div></div>`;
}
function comparaison(){
  const coms = UI.comFilter('an_com'), m = ref(), y = m.slice(0, 4), yp = String(+y - 1), ms = U.monthsOfYear(y).filter(x => x <= m), q = U.norm(UI.get('cmp_q', ''));
  let rows = C.D.clients.filter(c => coms.includes(c.commercial)).map(c => { const n = C.caCli(c.code, ms).ca, p = C.caCli(c.code, ms.map(x => U.addM(x, -12))).ca; return {c, n, p, d:n - p, v:U.varPct(n, p)}; }).filter(r => r.n || r.p);
  if(q) rows = rows.filter(r => U.norm(r.c.nom).includes(q));
  return `<div class="card flush"><div class="card-h"><div><div class="eyebrow">Janvier → ${U.MOIS[+m.slice(5, 7) - 1]} · un client = toutes ses fiches</div><h3>Comparaison ${y} / ${yp} par client</h3></div>${UI.search('cmp_q', 'Filtrer un client…')}</div>
    ${UI.table('an_cmp', rows, [{key:'nom', label:'Client', w:'220px', fmt:r => lien(r.c) + `<div class="hint">${e(C.nomCom(r.c.commercial))}</div>`, get:r => r.c.nom}, {key:'p', label:yp, num:true, fmt:r => U.eur(r.p), get:r => r.p},
      {key:'n', label:y, num:true, fmt:r => `<b>${U.eur(r.n)}</b>`, get:r => r.n}, {key:'d', label:'Écart', num:true, fmt:r => `<b class="${r.d >= 0 ? 'ok-t' : 'bad-t'}">${r.d >= 0 ? '+' : ''}${U.eur(r.d)}</b>`, get:r => r.d},
      {key:'v', label:'Évol.', num:true, fmt:r => r.p ? U.delta(r.n, r.p) : UI.tag('nouveau', 'yellow'), get:r => r.v}, {key:'s', label:'Statut', fmt:r => UI.tag(r.p <= 0 ? 'Nouveau / revenu' : r.n <= 0 ? 'Perdu' : r.d >= 0 ? 'En progression' : 'En baisse', r.p <= 0 ? 'yellow' : r.n <= 0 ? 'red' : r.d >= 0 ? 'green' : 'orange'), get:r => r.d}],
      {sort:'d', dir:1, per:30, csv:'Comparaison_N_N-1', foot:{nom:rows.length + ' clients', p:U.eur(U.sum(rows, r => r.p)), n:U.eur(U.sum(rows, r => r.n)), d:U.eur(U.sum(rows, r => r.d))}})}</div>`;
}

/* =================== GRAPHIQUES =================== */
V.graphiques = {eyebrow:'Pilotage', title:'Graphiques', render(){
  const y = UI.get('gr_year', U.curYear()), coms = M.coms(), lim = y === U.curYear() ? ref() : y + '-12', months = U.monthsOfYear(y), lab = months.map(m => U.MOISC[+m.slice(5) - 1]);
  const pal = [U.COL.blue, U.COL.orange, U.COL.green, U.COL.steel, U.COL.kraft];
  const ser = f => coms.map((c, i) => ({name:c.nom, values:months.map(m => m <= lim ? f(c.code, m) : null), color:pal[i % pal.length]}));
  const cum = (c, upto) => U.sum(months.filter(m => m <= upto), m => C.caCom(c, [m]).ca);
  return `<div class="filters">${UI.selYear('gr_year')}</div>
  <div class="grid g2">
    <div class="card"><h3 style="margin-bottom:10px">CA mensuel par portefeuille</h3>${U.chart(lab, ser((c, m) => C.caCom(c, [m]).ca).map(s => Object.assign(s, {type:'bar'})), {fmt:U.eur, h:240})}</div>
    <div class="card"><h3 style="margin-bottom:10px">CA cumulé et objectif</h3>${U.chart(lab, ser((c, m) => cum(c, m)).concat(coms.map((c, i) => ({name:'Objectif ' + c.nom, values:months.map(m => M.objCumul(c.code, y, +m.slice(5, 7)).ca), color:pal[i % pal.length], type:'dash'}))), {fmt:U.eur, h:240})}</div>
    ${A.marges() ? `<div class="card"><h3 style="margin-bottom:10px">Taux de marge mensuel</h3>${U.chart(lab, ser((c, m) => { const r = C.caCom(c, [m]); return r.ca ? r.marge / r.ca * 100 : null; }), {fmt:U.pct, h:240})}</div>` : ''}
    <div class="card"><h3 style="margin-bottom:10px">CA ${y} / ${+y - 1} (total)</h3>${U.chart(lab, [{name:y, values:months.map(m => m <= lim ? U.sum(coms, c => C.caCom(c.code, [m]).ca) : null), color:U.COL.blue, type:'bar'}, {name:String(+y - 1), values:months.map(m => U.sum(coms, c => C.caCom(c.code, [U.addM(m, -12)]).ca)), color:U.COL.steel}], {fmt:U.eur, h:240})}</div>
    ${A.can('visites') ? `<div class="card"><h3 style="margin-bottom:10px">Visites par mois</h3>${U.chart(lab, ser((c, m) => S.d.visites.filter(v => v.commercial === c && v.date.slice(0, 7) === m).length).filter((s, i) => !coms[i].comptoir), {h:240})}</div>` : ''}
    <div class="card"><h3 style="margin-bottom:10px">Nouveaux clients par mois</h3>${U.chart(lab, ser((c, m) => M.nouveauxDuMois(c, m).length).filter((s, i) => !coms[i].comptoir).map(s => Object.assign(s, {type:'bar'})), {h:240})}</div>
    <div class="card"><h3 style="margin-bottom:10px">Clients actifs par mois (≥ ${U.eur(M.seuil())})</h3>${U.chart(lab, ser((c, m) => M.actifsDuMois(c, m).length), {h:240})}</div>
  </div>`;
}};
})();

/* =================== MARGE PERDUE (baisse du taux de marge des clients existants) =================== */
(function(){
'use strict';
const e = U.esc, V = window.VIEWS;
/* Clients existants = acheteurs sur les mêmes mois en N et N-1, hors nouveaux clients de l'année.
   Argent perdu = (taux N-1 − taux N) × CA N, pour chaque client dont le taux de marge a baissé. */
M.margePerdue = (y, coms) => {
  const lim = y === U.curYear() || y === C.dernierMois().slice(0, 4) ? C.dernierMois() : y + '-12';
  const ms = U.monthsOfYear(y).filter(m => m <= lim), msP = ms.map(m => U.addM(m, -12));
  const nouveaux = new Set(); coms.forEach(c => ms.forEach(m => M.nouveauxDuMois(c, m).forEach(x => nouveaux.add(x.client.code))));
  const tous = [];
  C.D.clients.filter(c => coms.includes(c.commercial) && !nouveaux.has(c.code)).forEach(c => {
    const n = C.caCli(c.code, ms), p = C.caCli(c.code, msP);
    if(n.ca <= 0 || p.ca <= 0) return;
    const tN = n.marge / n.ca * 100, tP = p.marge / p.ca * 100;
    tous.push({c, com:c.commercial, caN:n.ca, caP:p.ca, mN:n.marge, mP:p.marge, tN, tP, ecart:tN - tP, perdu:tN < tP ? (tP - tN) / 100 * n.ca : 0});
  });
  return {ms, lim, existants:tous, baisse:tous.filter(r => r.perdu > 0).sort((a, b) => b.perdu - a.perdu), nouveaux:nouveaux.size};
};
V.margeperdue = {eyebrow:'Pilotage', title:'Marge perdue', render(){
  const y = UI.get('mp_year', C.dernierMois().slice(0, 4)), coms = UI.comFilter('mp_com'), yp = String(+y - 1);
  const R = M.margePerdue(y, coms), lab = R.ms.length ? (R.ms.length === 12 ? 'toute l\'année' : 'janvier → ' + U.MOIS[+R.lim.slice(5) - 1]) : '';
  const parPf = M.coms().filter(c => coms.includes(c.code)).map(k => {
    const ex = R.existants.filter(r => r.com === k.code), b = R.baisse.filter(r => r.com === k.code);
    const caN = U.sum(ex, r => r.caN), caP = U.sum(ex, r => r.caP), mN = U.sum(ex, r => r.mN), mP = U.sum(ex, r => r.mP);
    return {k, ex:ex.length, nb:b.length, perdu:U.sum(b, r => r.perdu), tN:caN ? mN / caN * 100 : 0, tP:caP ? mP / caP * 100 : 0, top:b.slice(0, 3)};
  });
  const T = {ex:R.existants.length, nb:R.baisse.length, perdu:U.sum(R.baisse, r => r.perdu)};
  const caN = U.sum(R.existants, r => r.caN), caP = U.sum(R.existants, r => r.caP); T.tN = caN ? U.sum(R.existants, r => r.mN) / caN * 100 : 0; T.tP = caP ? U.sum(R.existants, r => r.mP) / caP * 100 : 0;
  const pts = v => (v > 0 ? '+' : '') + U.num1(v) + ' pt';
  return `<div class="filters no-print">${UI.selYear('mp_year')}${M.coms().length > 1 ? UI.selCom('mp_com') : ''}<span class="spacer"></span><button class="btn ghost" onclick="window.print()">${U.icon('print')} PDF</button></div>
  <p class="hint no-print" style="margin:-6px 0 14px">${lab} ${y} face aux mêmes mois ${yp} · clients existants uniquement (${R.nouveaux} nouveaux clients exclus)</p>
  <div class="card print-only" style="border-top:5px solid var(--blue)"><div class="row between"><div><div class="eyebrow">Marge perdue ${y} · ${lab} · face à ${yp}</div><h2>État de l'année par portefeuille</h2></div><img src="assets/logo-givedis.png" alt="GIVEDIS" style="height:30px"></div><div class="hint">Édité le ${U.fdateL(U.todayIso())}</div></div>
  <div class="grid g4" style="margin-bottom:16px">
    ${UI.kpi('Argent perdu', U.eur(T.perdu), 'par la baisse du taux de marge', 'red')}
    ${UI.kpi('Clients en baisse', U.num(T.nb) + ' / ' + U.num(T.ex), 'clients existants', 'orange')}
    ${UI.kpi('Taux de marge ' + yp, U.pct(T.tP), 'clients existants')}
    ${UI.kpi('Taux de marge ' + y, U.pct(T.tN), pts(T.tN - T.tP), T.tN >= T.tP ? 'green' : 'red')}</div>
  <div class="card flush"><div class="card-h"><div><div class="eyebrow">Argent perdu = (taux ${yp} − taux ${y}) × CA ${y}, pour chaque client dont le taux a baissé</div><h3>État de l'année par portefeuille</h3></div></div>
    <div class="tbl-wrap"><table class="t"><thead><tr><th>Portefeuille</th><th class="num">Clients en baisse</th><th class="num">Taux ${yp}</th><th class="num">Taux ${y}</th><th class="num">Écart</th><th class="num">Argent perdu</th><th>Clients qui font perdre le plus</th></tr></thead><tbody>
    ${parPf.map(p => `<tr><td><b>${e(p.k.comptoir ? 'Magasin' : p.k.nom)}</b></td><td class="num">${p.nb} <span class="hint">/ ${p.ex}</span></td><td class="num">${U.pct(p.tP)}</td><td class="num">${U.pct(p.tN)}</td><td class="num"><b class="${p.tN >= p.tP ? 'ok-t' : 'bad-t'}">${pts(p.tN - p.tP)}</b></td><td class="num"><b class="bad-t">${U.eur(p.perdu)}</b></td>
      <td class="small">${p.top.map(r => `<a href="#/client/${r.c.code}">${e(r.c.nom)}</a> <span class="bad-t">${U.eur(r.perdu)}</span>`).join(' · ') || '<span class="mute">—</span>'}</td></tr>`).join('')}</tbody>
    ${parPf.length > 1 ? `<tfoot><tr><td>Total GIVEDIS</td><td class="num">${T.nb} / ${T.ex}</td><td class="num">${U.pct(T.tP)}</td><td class="num">${U.pct(T.tN)}</td><td class="num">${pts(T.tN - T.tP)}</td><td class="num">${U.eur(T.perdu)}</td><td></td></tr></tfoot>` : ''}</table></div></div>
  <div class="card flush"><div class="card-h"><div><div class="eyebrow">${R.baisse.length} clients dont le taux de marge a baissé · du plus grand montant perdu au plus petit</div><h3>Argent perdu client par client</h3></div></div>
    ${UI.table('mp_t', R.baisse, [
      {key:'nom', label:'Client', w:'220px', fmt:r => `<a href="#/client/${r.c.code}">${e(r.c.nom)}</a>${r.c.ville ? `<div class="hint">${e(r.c.ville)}</div>` : ''}`, get:r => r.c.nom},
      {key:'com', label:'Portefeuille', fmt:r => e(C.nomCom(r.com)), get:r => C.nomCom(r.com)},
      {key:'caP', label:'CA ' + yp, num:true, fmt:r => U.eur(r.caP), get:r => r.caP},
      {key:'caN', label:'CA ' + y, num:true, fmt:r => U.eur(r.caN), get:r => r.caN},
      {key:'mP', label:'Marge ' + yp, num:true, fmt:r => U.eur(r.mP), get:r => r.mP},
      {key:'mN', label:'Marge ' + y, num:true, fmt:r => U.eur(r.mN), get:r => r.mN},
      {key:'tP', label:'Taux ' + yp, num:true, fmt:r => U.pct(r.tP), get:r => r.tP},
      {key:'tN', label:'Taux ' + y, num:true, fmt:r => U.pct(r.tN), get:r => r.tN},
      {key:'ecart', label:'Écart', num:true, fmt:r => `<span class="bad-t">${pts(r.ecart)}</span>`, get:r => r.ecart},
      {key:'perdu', label:'Argent perdu', num:true, fmt:r => `<b class="bad-t">${U.eur(r.perdu)}</b>`, get:r => r.perdu}],
      {sort:'perdu', per:30, csv:'Marge_perdue_' + y, empty:'Aucun client existant en baisse de taux de marge.',
       foot:{nom:R.baisse.length + ' clients', caP:U.eur(U.sum(R.baisse, r => r.caP)), caN:U.eur(U.sum(R.baisse, r => r.caN)), mP:U.eur(U.sum(R.baisse, r => r.mP)), mN:U.eur(U.sum(R.baisse, r => r.mN)), perdu:U.eur(T.perdu)}})}</div>`;
}};
})();
