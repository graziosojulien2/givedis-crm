/* =====================================================================
   GIVEDIS CRM — DONNÉES
   Portefeuilles par exercice · Transferts de clients · Historique
   ===================================================================== */
(function(){
'use strict';
const e = U.esc;
const V = window.VIEWS, ACT = window.ACT;
const coms = () => (C.raw ? C.raw.commerciaux : M.coms()).filter(c => c.actif !== false);
const nomPf = code => { const c = coms().find(x => x.code === code); return c ? (c.comptoir ? 'Agence (magasin)' : c.nom) : code || '—'; };
const caAn = (code, y) => U.sum(U.monthsOfYear(String(y)), m => M.caMois(code, m));
const lireFichier = f => new Promise(ok => { const r = new FileReader(); r.onload = () => { if(r.result.includes('\uFFFD')){ const r2 = new FileReader(); r2.onload = () => ok(r2.result); r2.readAsText(f, 'windows-1252'); } else ok(r.result); }; r.readAsText(f, 'utf-8'); });
const parseCsv = txt => {
  const lines = txt.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  const sep = [';', '\t', ','].map(s => [s, (lines[0].split(s).length)]).sort((a, b) => b[1] - a[1])[0][0];
  const split = l => { const out = []; let cur = '', q = false; for(const ch of l){ if(ch === '"') q = !q; else if(ch === sep && !q){ out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()); };
  return lines.map(split);
};
const trouverCom = v => { const n = U.norm(v || ''); if(!n) return null; const c = coms().find(x => U.norm(x.code) === n || U.norm(x.nom) === n || (x.comptoir && /agence|magasin|comptoir/.test(n))); return c ? c.code : null; };

/* =================== PORTEFEUILLES PAR EXERCICE =================== */
V.portefeuilles = {eyebrow:'Données', title:'Portefeuilles par exercice', render(){
  const def = U.today().getMonth() >= 9 ? String(+U.curYear() + 1) : U.curYear();
  const y = UI.get('pf_year', def), yp = String(+y - 1), P = S.d.portefeuilles[y], ed = A.canEdit('portefeuilles');
  const years = [...new Set([String(+U.curYear() - 1), U.curYear(), String(+U.curYear() + 1)].concat(Object.keys(S.d.portefeuilles || {})))].sort();
  const sel = `<select class="inline" onchange="UI.set('pf_year',this.value)">${years.map(x => `<option ${x === y ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
  const all = C.D.clients;
  const actuel = c => M.proprietaireMois(c, U.curMk());
  const statut = !P ? UI.tag('Pas encore préparé', '') : P.statut === 'valide' ? UI.tag('Validé', 'green') : UI.tag('Brouillon', 'orange');
  if(!P) return `<div class="filters">${sel}<span class="spacer"></span>${statut}</div>
    <div class="card"><h3>Portefeuille ${y}</h3><p class="small">Chaque exercice a son portefeuille : quel client suit quel commercial, et quels clients restent à l'Agence (magasin). Une fois validé, il sert à toutes les comparaisons de ${y} (CA, objectifs, primes, nouveaux clients) à périmètre constant.</p>
      ${ed ? `<div class="row"><button class="btn" onclick="ACT.pfInit('${y}')">${U.icon('plus')} Partir du portefeuille actuel</button>
      <label class="btn ghost">${U.icon('upload')} Importer le tableau de la direction (CSV)<input type="file" accept=".csv,.txt" hidden onchange="ACT.pfImport('${y}',this.files[0])"></label>
      <button class="btn ghost" onclick="ACT.pfTrame('${y}')">${U.icon('download')} Télécharger la trame</button></div>` : '<p class="hint">Réservé à l\'administrateur.</p>'}</div>`;
  const q = U.norm(UI.get('pf_q', '')), fc = UI.get('pf_f', '');
  const rows = all.map(c => ({c, act:actuel(c), nv:P.affect[c.code] || actuel(c), ca:caAn(c.code, yp)}));
  const chg = rows.filter(r => r.nv !== r.act);
  const bilan = coms().map(k => { const gain = chg.filter(r => r.nv === k.code), perte = chg.filter(r => r.act === k.code), fin = rows.filter(r => r.nv === k.code);
    return {k, gain, perte, fin, caG:U.sum(gain, r => r.ca), caP:U.sum(perte, r => r.ca), caF:U.sum(fin, r => r.ca)}; });
  let vis = rows; if(q) vis = vis.filter(r => U.norm(r.c.nom + ' ' + (r.c.ville || '')).includes(q)); if(fc === 'chg') vis = chg.filter(r => !q || U.norm(r.c.nom).includes(q)); else if(fc) vis = vis.filter(r => r.nv === fc);
  const dis = ed && P.statut !== 'valide' ? '' : 'disabled';
  return `<div class="filters">${sel}<span class="spacer"></span>${statut}${P.source ? `<span class="hint">source : ${e(P.source)}</span>` : ''}
    ${ed ? (P.statut === 'valide' ? `<button class="btn ghost" onclick="ACT.pfStatut('${y}','brouillon')">Repasser en brouillon</button>` : `<button class="btn ghost" onclick="ACT.pfTrame('${y}')">${U.icon('download')} Trame CSV</button><label class="btn ghost">${U.icon('upload')} Importer<input type="file" accept=".csv,.txt" hidden onchange="ACT.pfImport('${y}',this.files[0])"></label><button class="btn" onclick="ACT.pfStatut('${y}','valide')">${U.icon('check')} Valider le portefeuille ${y}</button>`) : ''}
    ${ed ? `<button class="btn ghost icon" title="Supprimer ce portefeuille" onclick="ACT.pfSuppr('${y}')">${U.icon('trash')}</button>` : ''}</div>
  <div class="card flush"><div class="card-h"><div><div class="eyebrow">Aperçu avant validation · CA ${yp} des clients</div><h3>Gains et pertes par portefeuille</h3></div><span class="hint">${chg.length} client(s) changent de portefeuille</span></div>
    <div class="tbl-wrap"><table class="t"><thead><tr><th>Portefeuille</th><th class="num">Clients ${y}</th><th class="num">CA ${yp} du portefeuille ${y}</th><th class="num">Gagnés</th><th class="num">Perdus</th><th class="num">Solde</th></tr></thead><tbody>
    ${bilan.map(b => `<tr><td><b>${e(nomPf(b.k.code))}</b></td><td class="num">${b.fin.length}</td><td class="num">${U.eur(b.caF)}</td><td class="num ok-t">${b.gain.length ? '+' + b.gain.length + ' · ' + U.eur(b.caG) : '—'}</td><td class="num bad-t">${b.perte.length ? '−' + b.perte.length + ' · ' + U.eur(b.caP) : '—'}</td><td class="num"><b class="${b.caG - b.caP >= 0 ? 'ok-t' : 'bad-t'}">${b.caG - b.caP >= 0 ? '+' : ''}${U.eur(b.caG - b.caP)}</b></td></tr>`).join('')}</tbody></table></div></div>
  <div class="card flush"><div class="card-h"><h3>Répartition des clients</h3><div class="row">${UI.search('pf_q', 'Client, ville…')}<select class="inline" onchange="UI.set('pf_f',this.value)"><option value="">Tous les clients</option><option value="chg" ${fc === 'chg' ? 'selected' : ''}>Seulement les changements</option>${coms().map(k => `<option value="${k.code}" ${fc === k.code ? 'selected' : ''}>${e(nomPf(k.code))}</option>`).join('')}</select></div></div>
    ${UI.table('pf_t', vis, [{key:'nom', label:'Client', fmt:r => `<a href="#/client/${r.c.code}">${e(r.c.nom)}</a><div class="hint">${e(r.c.ville || '')}</div>`, get:r => r.c.nom},
      {key:'ca', label:'CA ' + yp, num:true, fmt:r => U.eur(r.ca), get:r => r.ca}, {key:'act', label:'Portefeuille actuel', fmt:r => e(nomPf(r.act)), get:r => r.act},
      {key:'nv', label:'Portefeuille ' + y, fmt:r => `<select class="inline" ${dis} onchange="ACT.pfSet('${y}','${r.c.code}',this.value)">${coms().map(k => `<option value="${k.code}" ${k.code === r.nv ? 'selected' : ''}>${e(nomPf(k.code))}</option>`).join('')}</select>${r.nv !== r.act ? ' ' + UI.tag('change', 'orange') : ''}`, get:r => r.nv}],
      {sort:'ca', per:40, csv:'Portefeuille_' + y})}</div>`;
}};
ACT.pfInit = async y => { const a = {}; C.D.clients.forEach(c => a[c.code] = M.proprietaireMois(c, U.curMk())); S.d.portefeuilles[y] = {statut:'brouillon', affect:a, source:'Portefeuille actuel', le:new Date().toISOString()}; await S.save('portefeuilles'); App.render(); };
ACT.pfSet = async (y, code, v) => { S.d.portefeuilles[y].affect[code] = v; await S.save('portefeuilles'); App.render(); };
ACT.pfStatut = (y, st) => U.confirm(st === 'valide' ? `Valider le portefeuille ${y} ? Il servira à toutes les comparaisons de l'exercice ${y} (CA, objectifs, primes) et les clients changeront de commercial à partir de janvier ${y}.` : `Repasser le portefeuille ${y} en brouillon ? Les chiffres ${y} reviendront au portefeuille CODIAL.`, async () => {
  S.d.portefeuilles[y].statut = st; S.d.portefeuilles[y].validePar = A.current.nom; S.d.portefeuilles[y].valideLe = new Date().toISOString();
  await S.save('portefeuilles'); C.rebuild(); if(window.Cloud) Cloud.republier(); U.toast(st === 'valide' ? 'Portefeuille ' + y + ' validé.' : 'Portefeuille repassé en brouillon.', 'ok'); App.render();
}, st === 'valide' ? 'Valider' : 'Repasser en brouillon');
ACT.pfSuppr = y => U.confirm(`Supprimer le portefeuille ${y} ?`, async () => { const v = S.d.portefeuilles[y].statut === 'valide'; delete S.d.portefeuilles[y]; await S.save('portefeuilles'); if(v) C.rebuild(); if(window.Cloud) Cloud.republier(); App.render(); }, 'Supprimer');
ACT.pfTrame = y => {
  const P = S.d.portefeuilles[y], yp = String(+y - 1);
  const rows = C.D.clients.map(c => ({c, act:M.proprietaireMois(c, U.curMk()), ca:caAn(c.code, yp)})).sort((a, b) => b.ca - a.ca);
  U.download('Portefeuille_' + y + '_trame.csv', U.csv(rows, [{label:'Code', get:r => r.c.code}, {label:'Client', get:r => r.c.nom}, {label:'Ville', get:r => r.c.ville || ''}, {label:'CA ' + yp, get:r => r.ca},
    {label:'Portefeuille actuel', get:r => nomPf(r.act)}, {label:'Portefeuille ' + y, get:r => nomPf((P && P.affect[r.c.code]) || r.act)}]), 'text/csv;charset=utf-8');
};
ACT.pfImport = async (y, f) => {
  if(!f) return;
  const rows = parseCsv(await lireFichier(f)), head = rows[0].map(h => U.norm(h));
  const iCode = head.findIndex(h => h === 'code' || h.includes('code client')), iNom = head.findIndex(h => h.includes('client') || h.includes('nom') || h.includes('raison'));
  let iPf = head.findIndex(h => h.includes('portefeuille ' + y) || h.includes('nouveau')); if(iPf < 0) iPf = head.length - 1;
  const parNom = {}; C.D.clients.forEach(c => parNom[U.norm(c.nom)] = c.code);
  const P = S.d.portefeuilles[y] && S.d.portefeuilles[y].statut !== 'valide' ? S.d.portefeuilles[y] : null;
  const a = P ? Object.assign({}, P.affect) : (() => { const x = {}; C.D.clients.forEach(c => x[c.code] = M.proprietaireMois(c, U.curMk())); return x; })();
  let ok = 0; const inconnus = [], pfInconnus = new Set();
  rows.slice(1).forEach(r => { const code = (iCode >= 0 && C.D.cli[r[iCode]]) ? r[iCode] : parNom[U.norm(r[iNom] || '')]; const com = trouverCom(r[iPf]);
    if(!code){ if(r[iNom]) inconnus.push(r[iNom]); return; } if(!com){ if(r[iPf]) pfInconnus.add(r[iPf]); return; } a[code] = com; ok++; });
  S.d.portefeuilles[y] = {statut:'brouillon', affect:a, source:'Import ' + f.name, le:new Date().toISOString()};
  await S.save('portefeuilles'); App.render();
  U.modal(`<h3>Import du portefeuille ${y}</h3><p><b>${ok}</b> client(s) affecté(s) depuis « ${e(f.name)} ».</p>
    ${inconnus.length ? `<p class="small">${inconnus.length} client(s) non trouvé(s) : ${inconnus.slice(0, 20).map(e).join(', ')}${inconnus.length > 20 ? '…' : ''}</p>` : ''}
    ${pfInconnus.size ? `<p class="small bad-t">Portefeuille(s) non reconnu(s) : ${[...pfInconnus].map(e).join(', ')} (attendu : ${coms().map(k => e(nomPf(k.code))).join(', ')})</p>` : ''}
    <p class="hint">Vérifiez l'aperçu des gains et pertes, puis validez.</p><div class="row end"><button class="btn" onclick="U.closeModal()">OK</button></div>`);
};

/* =================== TRANSFERTS DE CLIENTS =================== */
const etatAvantApres = (code, mois) => {
  const av = U.rangeM(U.addM(mois, -12), U.addM(mois, -1)), ap = U.rangeM(mois, C.dernierMois());
  const ca = ms => U.sum(ms, m => M.caMois(code, m)), cAv = ca(av), cAp = ca(ap), nAp = ap.length;
  const moyAv = cAv / 12, moyAp = nAp ? cAp / nAp : 0, ref = U.sum(ap, m => M.caMois(code, U.addM(m, -12))), mAp = nAp ? U.sum(ap, m => ((C.D.agg.cli[code] || {})[m] || {}).marge || 0) : 0;
  const vis = S.d.visites.filter(v => v.client === code), vAv = vis.filter(v => v.date.slice(0, 7) < mois && v.date.slice(0, 7) >= av[0]).length, vAp = vis.filter(v => v.date.slice(0, 7) >= mois).length;
  const verdict = !nAp ? ['trop tôt', ''] : !ref && !cAv ? ['à suivre', 'blue'] : cAp >= ref * 1.05 ? ['transfert réussi', 'green'] : cAp >= ref * .9 ? ['stable', ''] : ['en recul depuis le transfert', 'red'];
  return {moyAv, moyAp, cAp, ref, nAp, vAv, vAp, mAp, verdict};
};
V.transferts = {eyebrow:'Données', title:'Transferts de clients', render(){
  const ed = A.canEdit('transferts'), T = Object.entries(S.d.transferts || {}).map(([id, t]) => Object.assign({id}, t)).sort((a, b) => (b.mois || '').localeCompare(a.mois || '') || (b.le || '').localeCompare(a.le || ''));
  const q = U.norm(UI.get('tr_q', ''));
  const cands = q.length >= 2 ? C.D.clients.filter(c => U.norm(c.nom + ' ' + (c.ville || '')).includes(q)).slice(0, 8) : [];
  const ch = C.D.cli[UI.get('tr_cli', '')];
  return `${ed ? `<div class="card"><div class="card-h"><div><div class="eyebrow">Change le commercial d'un client à partir d'un mois</div><h3>Nouveau transfert</h3></div></div>
    <p class="small" style="margin-top:0">L'historique avant le mois de transfert reste à l'ancien commercial ; à partir du mois choisi, le CA, les nouveaux clients et les primes comptent pour le nouveau. Le portefeuille de l'exercice n'est pas modifié.</p>
    <div class="grid g4" style="align-items:end">
      <div style="grid-column:span 2;position:relative"><label class="f"><span>Client</span><input placeholder="Rechercher un client…" value="${e(ch ? ch.nom : UI.get('tr_q', ''))}" oninput="UI.set('tr_q',this.value,true);UI.set('tr_cli','',true);" onchange="App.render()"></label>
        ${cands.length && !ch ? `<div class="card" style="position:absolute;z-index:5;left:0;right:0;padding:6px">${cands.map(c => `<div class="click small" style="padding:5px" onclick="UI.set('tr_cli','${c.code}')">${e(c.nom)} <span class="hint">${e(c.ville || '')} · ${e(nomPf(M.proprietaireMois(c, U.curMk())))}</span></div>`).join('')}</div>` : ''}</div>
      <label class="f"><span>Vers</span><select id="trVers">${coms().filter(k => !ch || k.code !== M.proprietaireMois(ch, U.curMk())).map(k => `<option value="${k.code}">${e(nomPf(k.code))}</option>`).join('')}</select></label>
      <label class="f"><span>À partir de</span><input type="month" id="trMois" value="${U.curMk()}"></label></div>
    ${ch ? `<div class="row" style="margin-top:8px"><span class="small">Actuellement : <b>${e(nomPf(M.proprietaireMois(ch, U.curMk())))}</b> · CA 12 mois ${U.eur(U.sum(U.rangeM(U.addM(C.dernierMois(), -11), C.dernierMois()), m => M.caMois(ch.code, m)))}</span><span class="spacer"></span>
      <label class="f" style="flex:1"><span>Motif</span><input id="trMotif" placeholder="Ex. : secteur redécoupé, client suivi par le magasin…"></label><button class="btn" onclick="ACT.trAjout('${ch.code}')">${U.icon('check')} Transférer</button></div>` : ''}</div>` : ''}
  <div class="card flush"><div class="card-h"><div><div class="eyebrow">${T.length} transfert(s)</div><h3>Historique des transferts · état avant / après</h3></div></div>
    ${T.length ? `<div class="tbl-wrap"><table class="t"><thead><tr><th>Client</th><th>Transfert</th><th>À partir de</th><th class="num">Moy. / mois avant</th><th class="num">Moy. / mois après</th><th class="num">Après vs même période N-1</th><th class="num">Visites avant / après</th><th>Verdict</th><th></th></tr></thead><tbody>
      ${T.map(t => { const c = C.D.cli[t.client] || {code:t.client, nom:t.clientNom || t.client}; const s = etatAvantApres(t.client, t.mois);
        return `<tr class="${t.annule ? 'mute' : ''}"><td><a href="#/client/${c.code}">${e(c.nom)}</a>${t.motif ? `<div class="hint">${e(t.motif)}</div>` : ''}</td><td>${e(nomPf(t.de))} → <b>${e(nomPf(t.vers))}</b></td><td>${U.monthLabel(t.mois)}<div class="hint">${t.par ? 'par ' + e(t.par) : ''}</div></td>
          <td class="num">${U.eur(s.moyAv)}</td><td class="num">${s.nAp ? U.eur(s.moyAp) : '—'}</td><td class="num">${s.nAp ? U.eur(s.cAp) + ' ' + (s.ref ? U.delta(s.cAp, s.ref) : '') : '—'}</td><td class="num">${s.vAv} / ${s.vAp}</td>
          <td>${t.annule ? UI.tag('annulé', '') : UI.tag(s.verdict[0], s.verdict[1])}</td><td>${ed && !t.annule ? `<button class="lnk small" onclick="ACT.trAnnuler('${t.id}')">Annuler</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>` : U.empty('Aucun transfert pour l\'instant.', 'users')}</div>`;
}};
ACT.trAjout = code => {
  const c = C.D.cli[code], vers = document.getElementById('trVers').value, mois = document.getElementById('trMois').value, motif = (document.getElementById('trMotif') || {}).value || '';
  const de = M.proprietaireMois(c, mois);
  if(!vers || !mois) return U.toast('Choisissez le portefeuille et le mois.', 'bad');
  if(de === vers) return U.toast('Le client est déjà dans ce portefeuille à cette date.', 'bad');
  U.confirm(`Transférer ${e(c.nom)} de ${e(nomPf(de))} vers ${e(nomPf(vers))} à partir de ${U.monthLabel(mois).toLowerCase()} ?`, async () => {
    S.d.transferts[U.uid()] = {client:code, clientNom:c.nom, de, vers, mois, motif, le:new Date().toISOString(), par:A.current.nom};
    await S.save('transferts'); C.rebuild(); if(window.Cloud) Cloud.republier(); UI.set('tr_cli', ''); UI.set('tr_q', '', true); U.toast('Transfert enregistré.', 'ok'); App.render();
  }, 'Transférer');
};
ACT.trAnnuler = id => U.confirm('Annuler ce transfert ? Le client revient à son portefeuille précédent sur toute la période.', async () => { S.d.transferts[id].annule = true; S.d.transferts[id].annuleLe = new Date().toISOString(); await S.save('transferts'); C.rebuild(); if(window.Cloud) Cloud.republier(); App.render(); }, 'Annuler le transfert');

/* =================== HISTORIQUE DES MODIFICATIONS =================== */
V.journal = {eyebrow:'Données', title:'Historique des modifications', render(){
  const all = Object.entries(S.d.journal || {}).map(([id, j]) => Object.assign({id}, j)).sort((a, b) => (b.d || '').localeCompare(a.d || ''));
  const cats = [...new Set(all.map(j => j.cat).filter(Boolean))].sort(), users = [...new Set(all.map(j => j.user).filter(Boolean))].sort();
  const fc = UI.get('jo_cat', ''), fu = UI.get('jo_user', ''), q = U.norm(UI.get('jo_q', ''));
  let rows = all; if(fc) rows = rows.filter(j => j.cat === fc); if(fu) rows = rows.filter(j => j.user === fu); if(q) rows = rows.filter(j => U.norm([j.quoi, j.avant, j.apres].join(' ')).includes(q));
  return `<div class="filters"><select class="inline" onchange="UI.set('jo_cat',this.value)"><option value="">Toutes les rubriques</option>${cats.map(c => `<option ${c === fc ? 'selected' : ''}>${e(c)}</option>`).join('')}</select>
    <select class="inline" onchange="UI.set('jo_user',this.value)"><option value="">Tout le monde</option>${users.map(c => `<option ${c === fu ? 'selected' : ''}>${e(c)}</option>`).join('')}</select>${UI.search('jo_q', 'Rechercher…')}<span class="spacer"></span><span class="hint">Chaque saisie modifiée (objectifs, règles de prime, chiffres officiels, portefeuilles, transferts…) est tracée.</span></div>
  <div class="card flush">${UI.table('jo_t', rows, [{key:'d', label:'Date', fmt:j => j.d ? U.fdate(j.d.slice(0, 10)) + ' <span class="hint">' + j.d.slice(11, 16) + '</span>' : '—', get:j => j.d},
    {key:'user', label:'Qui', get:j => j.user || '—'}, {key:'cat', label:'Rubrique', fmt:j => UI.tag(j.cat || '—', 'blue'), get:j => j.cat}, {key:'quoi', label:'Élément', fmt:j => `<span class="small">${e(j.quoi || '')}</span>`, get:j => j.quoi},
    {key:'avant', label:'Avant', fmt:j => `<span class="small mute">${e(j.avant == null ? '—' : String(j.avant))}</span>`, get:j => j.avant}, {key:'apres', label:'Après', fmt:j => `<span class="small"><b>${e(j.apres == null ? '—' : String(j.apres))}</b></span>`, get:j => j.apres}],
    {sort:'d', per:50, csv:'Historique_modifications', empty:'Aucune modification enregistrée.'})}</div>`;
}};
})();
