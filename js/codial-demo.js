/* =====================================================================
   GIVEDIS CRM — Générateur de données CODIAL FICTIVES (mode démo)
   ---------------------------------------------------------------------
   Produit un jeu de données au format canonique (voir codial.js) :
   clients, articles, tarifs datés, devis → commandes → BL → factures,
   avoirs, règlements, achats fournisseurs et stock.
   Reproductible (graine fixe) et toujours calé sur la date du jour.
   Ce fichier ne sert plus une fois CODIAL branché.
   ===================================================================== */
(function(){
'use strict';

function generate(){
  const R = U.rng(20261106);
  const rnd = (a, b) => a + R() * (b - a);
  const rint = (a, b) => Math.floor(rnd(a, b + 1));
  const pick = a => a[Math.floor(R() * a.length)];
  const chance = p => R() < p;
  const wpick = (items, w) => { const t = w.reduce((s, x) => s + x, 0); let r = R() * t; for(let i = 0; i < items.length; i++){ r -= w[i]; if(r <= 0) return items[i]; } return items[items.length-1]; };
  const poisson = l => { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= R(); } while(p > L); return k - 1; };
  const r2 = v => Math.round(v * 100) / 100;
  const TODAY = U.todayIso();
  const START = (+TODAY.slice(0,4) - 2) + '-01-01';

  /* ---------- Commerciaux ---------- */
  const commerciaux = [
    {code:'CLE', nom:'Clément', email:'', actif:true},
    {code:'LOR', nom:'Lorris',  email:'', actif:true},
    {code:'CPT', nom:'Comptoir', email:'', actif:true, comptoir:true}
  ];

  /* ---------- Familles d'articles ---------- */
  const familles = [
    {code:'VIS', libelle:'Visserie & boulonnerie'},
    {code:'FIX', libelle:'Fixation & chevillage'},
    {code:'OUT', libelle:'Outillage à main'},
    {code:'ELP', libelle:'Électroportatif'},
    {code:'QBA', libelle:'Quincaillerie bâtiment'},
    {code:'SER', libelle:'Serrurerie & contrôle d\'accès'},
    {code:'PLB', libelle:'Plomberie & sanitaire'},
    {code:'ELE', libelle:'Électricité'},
    {code:'EPI', libelle:'EPI & sécurité'},
    {code:'COL', libelle:'Colles, mastics & étanchéité'},
    {code:'ABR', libelle:'Abrasifs & consommables'},
    {code:'PEI', libelle:'Peinture & droguerie'},
    {code:'QAM', libelle:'Quincaillerie d\'ameublement'},
    {code:'MAN', libelle:'Manutention & stockage'}
  ];

  /* ---------- Fournisseurs ---------- */
  const fournisseurs = [
    {code:'F001', nom:'SPIT', ville:'Bourg-lès-Valence', familles:['FIX','ELP']},
    {code:'F002', nom:'Fischer France', ville:'Strasbourg', familles:['FIX','COL']},
    {code:'F003', nom:'Facom', ville:'Morangis', familles:['OUT']},
    {code:'F004', nom:'Stanley Black & Decker', ville:'Lyon', familles:['OUT','ELP','MAN']},
    {code:'F005', nom:'Makita France', ville:'Croissy-Beaubourg', familles:['ELP']},
    {code:'F006', nom:'Bricard', ville:'Lyon', familles:['SER','QBA']},
    {code:'F007', nom:'Vachette', ville:'Saint-Ouen', familles:['SER','QBA']},
    {code:'F008', nom:'Hettich France', ville:'Laval', familles:['QAM']},
    {code:'F009', nom:'Legrand', ville:'Limoges', familles:['ELE']},
    {code:'F010', nom:'Comap', ville:'Lyon', familles:['PLB']},
    {code:'F011', nom:'Würth France', ville:'Erstein', familles:['VIS','ABR','COL','EPI']},
    {code:'F012', nom:'Delta Plus', ville:'Apt', familles:['EPI']},
    {code:'F013', nom:'Tollens Pro', ville:'Lyon', familles:['PEI']},
    {code:'F014', nom:'Norton Abrasifs', ville:'Conflans', familles:['ABR']},
    {code:'F015', nom:'Acier Visserie Rhône', ville:'Vénissieux', familles:['VIS','MAN']}
  ];
  const fournDe = fam => fournisseurs.filter(f => f.familles.includes(fam));

  /* ---------- Articles ---------- */
  const T = {
    VIS: [['Vis agglo tête fraisée Pozi {d}', ['3,5x30','4x40','4x50','5x60','5x80','6x100'], 'Boîte de 200', [9,26]],
          ['Vis à bois tête hexagonale {d}', ['6x60','8x80','8x100','10x120'], 'Boîte de 50', [11,34]],
          ['Boulon TH zingué {d} + écrou', ['M8x40','M10x60','M12x80'], 'Boîte de 25', [8,22]],
          ['Tige filetée zinguée {d} 1 m', ['M6','M8','M10','M12'], 'Pièce', [1.6,6.5]],
          ['Vis inox A2 tête fraisée TX {d}', ['4x35','5x50','5x70'], 'Boîte de 100', [16,38]]],
    FIX: [['Cheville nylon universelle {d}', ['6 mm','8 mm','10 mm'], 'Boîte de 100', [7,19]],
          ['Cheville à frapper {d}', ['6x40','6x60','8x80'], 'Boîte de 100', [12,29]],
          ['Goujon d\'ancrage acier {d}', ['M8x75','M10x90','M12x110'], 'Boîte de 50', [24,58]],
          ['Scellement chimique résine {d}', ['300 ml','410 ml'], 'Cartouche', [11,24]],
          ['Cheville métal plaque de plâtre {d}', ['M5x37','M6x52'], 'Boîte de 100', [14,27]]],
    OUT: [['Marteau de coffreur {d}', ['600 g','750 g'], 'Pièce', [19,34]],
          ['Jeu de tournevis isolés 1000 V {d}', ['6 pièces','8 pièces'], 'Coffret', [29,59]],
          ['Mètre ruban magnétique {d}', ['5 m','8 m','10 m'], 'Pièce', [9,24]],
          ['Clé à molette chromée {d}', ['200 mm','250 mm','300 mm'], 'Pièce', [17,39]],
          ['Niveau à bulle aluminium {d}', ['60 cm','100 cm','200 cm'], 'Pièce', [21,69]],
          ['Pince multiprise {d}', ['250 mm','300 mm'], 'Pièce', [18,36]],
          ['Scie égoïne coupe fine {d}', ['450 mm','550 mm'], 'Pièce', [14,26]]],
    ELP: [['Perforateur SDS+ {d}', ['18 V 2 batteries','800 W filaire'], 'Coffret', [189,429]],
          ['Visseuse à chocs {d}', ['18 V 2x5 Ah','12 V compacte'], 'Coffret', [159,349]],
          ['Meuleuse d\'angle {d}', ['125 mm 1200 W','230 mm 2200 W'], 'Pièce', [89,219]],
          ['Batterie Li-ion {d}', ['18 V 5 Ah','18 V 3 Ah'], 'Pièce', [69,119]],
          ['Scie sauteuse pendulaire {d}', ['720 W','18 V nue'], 'Pièce', [129,239]]],
    QBA: [['Paumelle acier {d}', ['110x71','140x80'], 'Paire', [3.5,9]],
          ['Ferme-porte à bras compas {d}', ['force 2-4','force 3-6'], 'Pièce', [59,149]],
          ['Béquille double sur rosace {d}', ['alu argent','inox brossé'], 'Paire', [19,49]],
          ['Butoir de porte sol {d}', ['caoutchouc','inox'], 'Pièce', [4,13]],
          ['Crémone pompier {d}', ['2,10 m','2,50 m'], 'Pièce', [39,79]]],
    SER: [['Cylindre européen {d}', ['30x30','30x40','40x40'], 'Pièce', [24,69]],
          ['Serrure en applique 3 points {d}', ['horizontale','verticale'], 'Pièce', [149,329]],
          ['Cadenas laiton {d}', ['40 mm','50 mm'], 'Pièce', [9,22]],
          ['Organigramme cylindre sur plan {d}', ['A2P*','A2P**'], 'Pièce', [89,179]],
          ['Serrure à larder {d}', ['axe 40','axe 50'], 'Pièce', [19,46]]],
    PLB: [['Raccord à sertir multicouche {d}', ['16 mm','20 mm','26 mm'], 'Sachet de 10', [19,49]],
          ['Robinet d\'arrêt quart de tour {d}', ['15x21','20x27'], 'Pièce', [8,19]],
          ['Flexible inox sanitaire {d}', ['30 cm','50 cm'], 'Pièce', [4,9]],
          ['Siphon de lavabo laiton {d}', ['32 mm','40 mm'], 'Pièce', [16,34]],
          ['Tube multicouche couronne {d}', ['16 mm 100 m','20 mm 100 m'], 'Couronne', [79,149]]],
    ELE: [['Disjoncteur phase+neutre {d}', ['10 A','16 A','20 A','32 A'], 'Pièce', [8,24]],
          ['Interrupteur différentiel 30 mA {d}', ['40 A type AC','63 A type A'], 'Pièce', [39,119]],
          ['Câble R2V {d}', ['3G1,5 100 m','3G2,5 100 m'], 'Couronne', [69,139]],
          ['Prise 2P+T Céliane {d}', ['blanc','titane'], 'Pièce', [6,14]],
          ['Boîte d\'encastrement {d}', ['simple','double'], 'Sachet de 10', [9,19]]],
    EPI: [['Gants de manutention nitrile {d}', ['T8','T9','T10'], 'Paquet de 12', [11,24]],
          ['Chaussures de sécurité S3 {d}', ['pointure 42','pointure 43','pointure 44'], 'Paire', [49,99]],
          ['Lunettes de protection {d}', ['incolores','teintées'], 'Pièce', [3,9]],
          ['Casque de chantier ventilé {d}', ['blanc','jaune'], 'Pièce', [9,19]],
          ['Masque FFP2 {d}', ['sans valve','avec valve'], 'Boîte de 20', [12,29]]],
    COL: [['Mastic silicone sanitaire {d}', ['blanc','transparent'], 'Cartouche', [5,11]],
          ['Mastic-colle MS polymère {d}', ['blanc','gris'], 'Cartouche', [8,16]],
          ['Mousse expansive pistolable {d}', ['750 ml'], 'Aérosol', [8,14]],
          ['Colle néoprène {d}', ['1 L','5 L'], 'Pot', [14,49]],
          ['Bande d\'étanchéité butyle {d}', ['75 mm x 10 m','150 mm x 10 m'], 'Rouleau', [12,26]]],
    ABR: [['Disque à tronçonner inox {d}', ['125x1','230x1,9'], 'Boîte de 25', [19,59]],
          ['Disque diamant universel {d}', ['125 mm','230 mm'], 'Pièce', [24,79]],
          ['Foret béton SDS+ {d}', ['6x160','8x160','10x210','12x260'], 'Pièce', [3.5,11]],
          ['Coffret forets métal HSS {d}', ['19 pièces','25 pièces'], 'Coffret', [24,59]],
          ['Lame de scie sauteuse bois {d}', ['T101B','T144D'], 'Paquet de 5', [6,13]]],
    PEI: [['Peinture acrylique mate {d}', ['blanc 10 L','blanc 15 L'], 'Pot', [49,129]],
          ['Rouleau anti-gouttes {d}', ['180 mm','230 mm'], 'Pièce', [6,14]],
          ['Ruban de masquage {d}', ['25 mm','50 mm'], 'Rouleau', [2,6]],
          ['Enduit de rebouchage {d}', ['1 kg','5 kg'], 'Sac', [6,21]],
          ['White spirit {d}', ['1 L','5 L'], 'Bidon', [4,15]]],
    QAM: [['Charnière invisible 110° {d}', ['à visser','à clipser'], 'Sachet de 10', [9,26]],
          ['Coulisse à billes {d}', ['350 mm','450 mm','550 mm'], 'Paire', [8,21]],
          ['Poignée de meuble entraxe {d}', ['128 mm','160 mm','192 mm'], 'Pièce', [2.5,9]],
          ['Taquet d\'étagère {d}', ['5 mm','laiton'], 'Sachet de 50', [3,9]],
          ['Pied de meuble réglable {d}', ['100 mm','150 mm'], 'Lot de 4', [9,24]]],
    MAN: [['Diable de manutention {d}', ['200 kg','350 kg'], 'Pièce', [79,189]],
          ['Caisse à outils métallique {d}', ['5 cases','7 cases'], 'Pièce', [29,69]],
          ['Escabeau aluminium {d}', ['4 marches','6 marches'], 'Pièce', [59,129]],
          ['Sangle à cliquet {d}', ['5 m 2 T','8 m 5 T'], 'Pièce', [9,24]],
          ['Bac à bec de stockage {d}', ['n° 4','n° 5'], 'Lot de 10', [19,39]]]
  };
  const articles = [];
  let refN = 1000;
  Object.entries(T).forEach(([fam, tpls]) => {
    tpls.forEach(([des, dims, unite, [pmin, pmax]]) => {
      dims.forEach((d, i) => {
        const four = pick(fournDe(fam).length ? fournDe(fam) : fournisseurs);
        const base = r2(pmin + (pmax - pmin) * (dims.length > 1 ? i / (dims.length - 1) : .5) * rnd(.85, 1.1));
        const coef = rnd(.44, .58);
        /* Tarifs datés : hausses de début d'année + quelques hausses de mi-année */
        const tarifs = []; let pv = base;
        const y0 = +START.slice(0,4);
        for(let y = y0; y <= +TODAY.slice(0,4); y++){
          if(y > y0) pv = r2(pv * rnd(1.02, 1.065));
          tarifs.push({depuis: y + '-01-01', pv, pa: r2(pv * coef * rnd(.98, 1.03))});
          if(chance(.18) && (y + '-07-01') <= TODAY){ pv = r2(pv * rnd(1.015, 1.04)); tarifs.push({depuis: y + '-07-01', pv, pa: r2(pv * coef)}); }
        }
        const stockMini = unite === 'Coffret' || base > 100 ? rint(1, 4) : rint(5, 30);
        const stock = chance(.08) ? rint(0, Math.max(0, stockMini - 1)) : rint(stockMini, stockMini * 6 + 10);
        articles.push({
          ref: fam + String(++refN).slice(-4) , designation: des.replace('{d}', d), famille: fam,
          marque: four.nom.split(' ')[0], fournisseur: four.code, unite,
          tarifs, stock, stockMini, emplacement: 'A' + rint(1, 24) + '-' + rint(1, 6),
          cmup: tarifs[tarifs.length-1].pa
        });
      });
    });
  });
  const artByFam = U.groupBy(articles, a => a.famille);
  const tarifAt = (a, date) => { let t = a.tarifs[0]; for(const x of a.tarifs){ if(x.depuis <= date) t = x; else break; } return t; };

  /* ---------- Clients ---------- */
  const CATS = [
    {c:'Plombier-chauffagiste', w:16, fam:{PLB:9,VIS:3,FIX:3,COL:4,OUT:2,ELP:2,ABR:2,EPI:1}, noms:['Plomberie','Chauffage Sanitaire','Thermique','Plomberie Services']},
    {c:'Électricien',           w:14, fam:{ELE:10,FIX:3,VIS:2,OUT:2,ELP:2,ABR:2,EPI:1}, noms:['Électricité','Elec Services','Électricité Générale','Courant Fort']},
    {c:'Menuisier-agenceur',    w:13, fam:{QAM:7,QBA:5,VIS:5,FIX:2,COL:3,ELP:2,ABR:2,OUT:1}, noms:['Menuiserie','Agencement','Ébénisterie','Menuiserie Bois & Alu']},
    {c:'Maçon / gros œuvre',    w:11, fam:{FIX:6,ABR:5,EPI:4,OUT:3,ELP:3,VIS:2,MAN:3,COL:2}, noms:['Maçonnerie','Bâtiment','Construction','BTP']},
    {c:'Serrurier-métallier',   w:9,  fam:{SER:9,QBA:6,VIS:3,FIX:3,ABR:4,ELP:2}, noms:['Serrurerie','Métallerie','Serrurerie Dépannage','Ferronnerie']},
    {c:'Peintre-façadier',      w:7,  fam:{PEI:10,COL:4,ABR:3,EPI:2,OUT:1}, noms:['Peinture','Décoration','Façades','Peinture & Revêtements']},
    {c:'Collectivité',          w:7,  fam:{QBA:4,SER:4,OUT:3,EPI:3,ELE:2,PLB:2,PEI:2,MAN:2,VIS:2,FIX:2}, noms:null},
    {c:'Industrie / maintenance', w:8, fam:{VIS:5,EPI:5,ABR:5,OUT:4,ELP:3,MAN:3,FIX:2,COL:2}, noms:['Industries','Mécanique','Maintenance Industrielle','Usinage']},
    {c:'Paysagiste',            w:5,  fam:{OUT:4,MAN:3,EPI:3,VIS:3,FIX:2,ELP:2}, noms:['Paysages','Espaces Verts','Jardins','Création Paysagère']},
    {c:'Syndic / gestionnaire', w:5,  fam:{SER:6,QBA:5,ELE:2,PLB:2,PEI:2}, noms:['Immobilier','Gestion','Syndic']},
  ];
  const NOMS = ['Martin','Bernard','Faure','Roux','Garnier','Chabert','Reynaud','Blanc','Girard','Moulin','Bonnet','Fournier','Morel','Gauthier','Perrin','Robin','Clément','Chevalier','Mercier','Arnaud','Brun','Rolland','Vincent','Masson','Lambert','Barbier','Fabre','Roche','Guillot','Charrier','Ollier','Vial','Brunel','Jacquet','Ferrand','Bouvier','Peyrard','Rey','Coste','Chapuis','Teyssier','Grangeon','Faure-Brac','Delorme','Rousset','Achard','Lacroix','Payan','Bard','Mounier'];
  const PRENOMS = ['Julien','Thomas','Nicolas','Stéphane','Laurent','David','Sébastien','Christophe','Pierre','Mathieu','Olivier','Cédric','Sandrine','Nathalie','Céline','Aurélie','Karine','Romain','Benoît','Jérôme'];
  const VILLES = [
    ['Valence','26000'],['Romans-sur-Isère','26100'],['Bourg-de-Péage','26300'],['Montélimar','26200'],['Crest','26400'],['Chabeuil','26120'],['Portes-lès-Valence','26800'],['Saint-Marcellin','38160'],['Tain-l\'Hermitage','26600'],['Saint-Vallier','26240'],['Die','26150'],['Livron-sur-Drôme','26250'],['Loriol-sur-Drôme','26270'],['Jaillans','26300'],['Pierrelatte','26700'],
    ['Grenoble','38000'],['Voiron','38500'],['Vienne','38200'],['Bourgoin-Jallieu','38300'],['Vinay','38470'],['Tournon-sur-Rhône','07300'],['Guilherand-Granges','07500'],['Annonay','07100'],['Privas','07000'],['Le Pouzin','07250'],['Aubenas','07200']
  ];
  const FORMES = ['SARL','SAS','EURL','SASU','Ent.'];
  const RUES = ['rue de la République','avenue Victor Hugo','ZA les Fontaines','ZI de Briffaut','chemin des Mûriers','rue Jean Jaurès','route de Grenoble','ZA du Plateau','boulevard Gambetta','impasse des Artisans','ZAC des Revols','rue de l\'Industrie'];
  const MODES = [
    {mode:'LCR 30 j fin de mois', jours:30, fdm:true, w:40},
    {mode:'Virement 45 j fin de mois', jours:45, fdm:true, w:25},
    {mode:'Chèque à 30 j', jours:30, fdm:false, w:15},
    {mode:'Virement à réception', jours:0, fdm:false, w:10},
    {mode:'CB comptant', jours:0, fdm:false, w:10}
  ];

  const clients = [];
  const usedNames = new Set();
  const nbClients = 150;
  const comAt = i => i % 20 < 8 ? 'CLE' : i % 20 < 16 ? 'LOR' : 'CPT';
  for(let i = 0; i < nbClients; i++){
    const cat = wpick(CATS, CATS.map(c => c.w));
    const [ville, cp] = pick(VILLES);
    let nom;
    do {
      if(cat.c === 'Collectivité') nom = pick(['Mairie de ','Commune de ','Communauté de communes de ','Lycée professionnel de ','Centre technique municipal de ']) + ville;
      else if(chance(.45)) nom = pick(FORMES) + ' ' + pick(NOMS) + ' ' + pick(cat.noms);
      else nom = pick(cat.noms) + ' ' + pick(NOMS) + (chance(.4) ? ' & Fils' : chance(.3) ? ' Frères' : '');
    } while(usedNames.has(nom));
    usedNames.add(nom);
    const com = comAt(i);
    /* Ancienneté : 80 % de clients historiques, 20 % ouverts sur la période */
    let dateCreation;
    if(chance(.8)) dateCreation = rint(2008, +START.slice(0,4) - 1) + '-' + String(rint(1,12)).padStart(2,'0') + '-' + String(rint(1,28)).padStart(2,'0');
    else { const span = U.daysBetween(START, TODAY); dateCreation = U.addD(START, rint(0, span - 20)); }
    const m = com === 'CPT' && chance(.6) ? MODES[4] : wpick(MODES.slice(0,4), MODES.slice(0,4).map(x => x.w));
    const contact = pick(PRENOMS) + ' ' + pick(NOMS);
    /* Remises par famille : palier client + ajustements */
    const palier = cat.c === 'Collectivité' ? rnd(.12, .22) : com === 'CPT' ? rnd(.05, .15) : rnd(.15, .34);
    const remises = {}; familles.forEach(f => remises[f.code] = Math.round(U.clamp(palier + rnd(-.06, .06), 0, .45) * 100));
    /* Profil d'achat */
    const taille = wpick(['petit','moyen','gros','grand compte'], [35, 38, 20, 7]);
    const lam = {petit: rnd(.35, .9), moyen: rnd(.9, 1.8), gros: rnd(1.8, 3.2), 'grand compte': rnd(3.2, 5)}[taille] * (com === 'CPT' ? .8 : 1);
    const panier = {petit: rnd(.6, 1), moyen: rnd(.9, 1.4), gros: rnd(1.2, 2), 'grand compte': rnd(1.6, 2.8)}[taille];
    const trend = wpick([rnd(-.45, -.15), rnd(-.12, .12), rnd(.15, .6)], [20, 55, 25]); // évolution sur la période
    const arret = chance(.09) ? U.addD(START, rint(200, U.daysBetween(START, TODAY) - 60)) : null; // client perdu / dormant
    const [rue, n] = [pick(RUES), rint(1, 140)];
    clients.push({
      code: 'C' + String(10001 + i).slice(1), nom, categorie: cat.c,
      adresse: n + ' ' + rue, cp, ville, dept: cp.slice(0, 2),
      tel: '04 ' + [rint(70,79), rint(10,99), rint(10,99), rint(10,99)].join(' '),
      email: 'contact@' + U.norm(nom).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g,'').slice(0, 28) + '.fr',
      contact, telContact: '06 ' + [rint(10,99), rint(10,99), rint(10,99), rint(10,99)].join(' '),
      siret: String(rint(300,999)) + ' ' + String(rint(100,999)) + ' ' + String(rint(100,999)) + ' ' + String(rint(10000,99999)),
      commercial: com, dateCreation, modeReglement: m.mode, _mode: m,
      plafondEncours: Math.round({petit:3000, moyen:8000, gros:20000, 'grand compte':45000}[taille] * rnd(.8, 1.3) / 500) * 500,
      remises, tarif: taille === 'grand compte' ? 'Tarif grands comptes' : cat.c === 'Collectivité' ? 'Tarif marchés publics' : 'Tarif professionnel',
      actif: true,
      _p: {cat, lam, panier, trend, arret, taille, payeur: wpick(['bon','moyen','lent','mauvais'], [55, 28, 13, 4]), transfo: rnd(.45, .78)}
    });
  }

  /* ---------- Documents de vente ---------- */
  const documents = [], reglements = [];
  const cnt = {DE:0, CC:0, BL:0, FA:0, AV:0, RG:0};
  const numDoc = (t, date) => t + date.slice(2,4) + String(++cnt[t]).padStart(5, '0');
  const BIZ = d => { const w = new Date(d + 'T12:00:00').getDay(); return w === 0 ? U.addD(d, 1) : w === 6 ? U.addD(d, 2) : d; };
  const SEASON = [0.9, 0.95, 1.08, 1.08, 1.05, 1.1, 0.95, 0.45, 1.05, 1.1, 1.0, 0.8];

  function makeLignes(cl, date, big){
    const p = cl._p, fams = Object.keys(p.cat.fam), w = Object.values(p.cat.fam);
    const nl = Math.max(1, Math.round(rnd(1, 5.5) * (big ? 1.6 : 1)));
    const lignes = [], seen = new Set();
    for(let k = 0; k < nl; k++){
      const fam = wpick(fams, w);
      const a = pick(artByFam[fam]); if(seen.has(a.ref)) continue; seen.add(a.ref);
      const t = tarifAt(a, date);
      let rem = cl.remises[fam];
      /* Négociations ponctuelles : remise supplémentaire sur les gros devis */
      if(big && chance(.35)) rem = Math.min(55, rem + rint(3, 8));
      const qmax = t.pv > 150 ? 2 : t.pv > 50 ? 4 : t.pv > 15 ? 10 : 25;
      const qte = Math.max(1, Math.round(rnd(1, qmax) * p.panier * (big ? 1.8 : 1)));
      const pun = r2(t.pv * (1 - rem / 100));
      lignes.push({ref:a.ref, des:a.designation, fam, qte, pub:t.pv, rem, pun, pa:t.pa, mt:r2(pun * qte)});
    }
    return lignes;
  }
  const totals = d => {
    d.ht = r2(U.sum(d.lignes, l => l.mt));
    d.marge = r2(U.sum(d.lignes, l => (l.pun - l.pa) * l.qte));
    d.tva = r2(d.ht * .2); d.ttc = r2(d.ht + d.tva);
    return d;
  };
  const CHANTIERS = ['Rénovation école','Résidence Les Tilleuls','Lotissement Le Clos','Réhabilitation mairie','Bureaux ZA','Atelier','Chantier Gare','Immeuble centre-ville','Maison individuelle','Entretien patrimoine','Stock dépôt','Agencement boutique','Extension gymnase','Cuisine pro','Salle des fêtes'];

  const months = U.rangeM(U.mk(START), U.mk(TODAY));
  clients.forEach(cl => {
    const p = cl._p, nMonths = months.length;
    months.forEach((mk, mi) => {
      const first = mk + '-01';
      if(U.endOfMonth(first) < cl.dateCreation) return;
      if(p.arret && first > p.arret) return;
      const prog = mi / Math.max(1, nMonths - 1);
      const lam = p.lam * SEASON[+mk.slice(5) - 1] * Math.max(.15, 1 + p.trend * (prog - .5) * 2);
      const n = poisson(lam);
      for(let k = 0; k < n; k++){
        let date = BIZ(mk + '-' + String(rint(1, 28)).padStart(2, '0'));
        if(date < cl.dateCreation) date = BIZ(cl.dateCreation);
        if(date > TODAY) continue;
        const big = chance(cl.commercial === 'CPT' ? .08 : .22);
        const avecDevis = big || chance(cl.commercial === 'CPT' ? .1 : .3);
        const lignes = makeLignes(cl, date, big);
        if(!lignes.length) continue;
        const ref = big ? pick(CHANTIERS) : (chance(.3) ? 'Réassort' : '');
        let ccDate = date, devis = null;
        if(avecDevis){
          devis = totals({num:numDoc('DE', date), type:'DE', date, client:cl.code, commercial:cl.commercial, ref, lignes, validite:U.addD(date, 30), origine:null});
          documents.push(devis);
          const age = U.daysBetween(date, TODAY);
          const accepte = chance(p.transfo * (big ? .85 : 1));
          ccDate = BIZ(U.addD(date, rint(2, 24)));
          if(!accepte || ccDate > TODAY){
            devis.statut = (ccDate > TODAY && accepte) || age <= 30 ? 'En cours' : (chance(.6) ? 'Refusé' : 'Expiré');
            if(devis.statut === 'Refusé') devis.motif = pick(['Prix trop élevé','Chantier reporté','Parti à la concurrence','Projet abandonné','Délai trop long']);
            continue;
          }
          devis.statut = 'Accepté';
        }
        const cc = totals({num:numDoc('CC', ccDate), type:'CC', date:ccDate, client:cl.code, commercial:cl.commercial, ref, lignes, origine: devis ? devis.num : null, livraison: U.addD(ccDate, rint(0, 6))});
        documents.push(cc);
        if(devis) devis.suite = cc.num;
        const blDate = BIZ(U.addD(ccDate, cl.commercial === 'CPT' && !big ? 0 : rint(0, 7)));
        if(blDate > TODAY){ cc.statut = 'En cours'; continue; }
        const bl = totals({num:numDoc('BL', blDate), type:'BL', date:blDate, client:cl.code, commercial:cl.commercial, ref, lignes, origine:cc.num});
        documents.push(bl); cc.suite = bl.num;
        const faDate = cl._mode.fdm && chance(.3) ? U.endOfMonth(blDate) : blDate;
        if(faDate > TODAY){ bl.statut = 'À facturer'; cc.statut = 'Livrée'; continue; }
        bl.statut = 'Facturé'; cc.statut = 'Facturée';
        const fa = totals({num:numDoc('FA', faDate), type:'FA', date:faDate, client:cl.code, commercial:cl.commercial, ref, lignes, origine:bl.num});
        let ech = cl._mode.fdm ? U.endOfMonth(U.addD(faDate, cl._mode.jours)) : U.addD(faDate, cl._mode.jours);
        if(cl._mode.fdm && cl._mode.jours === 30) ech = U.endOfMonth(U.addD(U.endOfMonth(faDate), 30));
        fa.echeance = ech; fa.modeReglement = cl.modeReglement;
        documents.push(fa); bl.suite = fa.num;
        /* Avoirs (retours, erreurs) */
        let du = fa.ttc;
        if(chance(.035)){
          const l0 = pick(lignes);
          const avDate = BIZ(U.addD(faDate, rint(3, 25)));
          if(avDate <= TODAY){
            const q = Math.max(1, Math.round(l0.qte * rnd(.2, 1)));
            const av = totals({num:numDoc('AV', avDate), type:'AV', date:avDate, client:cl.code, commercial:cl.commercial, ref:'Retour marchandise',
              lignes:[Object.assign({}, l0, {qte:q, mt:r2(l0.pun*q)})], origine:fa.num, motif: pick(['Retour marchandise','Erreur de référence','Produit défectueux','Geste commercial'])});
            av.ht = -av.ht; av.marge = -av.marge; av.tva = -av.tva; av.ttc = -av.ttc;
            documents.push(av);
            du = r2(du + av.ttc);
          }
        }
        /* Règlement */
        const ret = {bon:[-5, 6], moyen:[-2, 18], lent:[10, 45], mauvais:[25, 80]}[p.payeur];
        const payDate = BIZ(U.addD(ech, rint(ret[0], ret[1])));
        if(p.payeur === 'mauvais' && chance(.3) && faDate > U.addD(TODAY, -150)) continue; // impayé récent
        if(payDate <= TODAY){
          const mode = cl._mode.mode.split(' ')[0];
          if(chance(.04) && du > 200){
            const part = r2(du * rnd(.3, .7));
            reglements.push({num:'RG' + String(++cnt.RG).padStart(6,'0'), date:payDate, client:cl.code, facture:fa.num, montant:part, mode});
            const p2 = BIZ(U.addD(payDate, rint(15, 45)));
            if(p2 <= TODAY) reglements.push({num:'RG' + String(++cnt.RG).padStart(6,'0'), date:p2, client:cl.code, facture:fa.num, montant:r2(du - part), mode});
          } else reglements.push({num:'RG' + String(++cnt.RG).padStart(6,'0'), date:payDate, client:cl.code, facture:fa.num, montant:du, mode});
        }
      }
    });
  });
  documents.sort((a, b) => a.date.localeCompare(b.date) || a.num.localeCompare(b.num));
  /* Numérotation chronologique par type et par année, comme dans CODIAL */
  const ren = {}, ctr = {};
  documents.forEach(d => { const k = d.type + d.date.slice(2,4); ctr[k] = (ctr[k] || 0) + 1; ren[d.num] = k + String(ctr[k]).padStart(5, '0'); });
  documents.forEach(d => { d.num = ren[d.num]; if(d.origine) d.origine = ren[d.origine]; if(d.suite) d.suite = ren[d.suite]; });
  reglements.forEach(r => r.facture = ren[r.facture]);
  reglements.sort((a, b) => a.date.localeCompare(b.date));
  reglements.forEach((r, i) => r.num = 'RG' + String(i + 1).padStart(6, '0'));

  /* ---------- Achats fournisseurs (CF → BR → FF) ---------- */
  const achats = []; const ca = {CF:0, BR:0, FF:0};
  const artRef = {}; articles.forEach(a => artRef[a.ref] = a);
  const vendu = {};
  documents.filter(d => d.type === 'FA').forEach(d => d.lignes.forEach(l => {
    const a = artRef[l.ref]; const k = a.fournisseur + '|' + U.mk(d.date);
    (vendu[k] = vendu[k] || {}); vendu[k][l.ref] = (vendu[k][l.ref] || 0) + l.qte;
  }));
  Object.entries(vendu).sort().forEach(([k, refs]) => {
    const [four, mk] = k.split('|');
    const nb = chance(.5) ? 2 : 1;
    const items = Object.entries(refs);
    for(let b = 0; b < nb; b++){
      const part = items.filter((_, i) => i % nb === b); if(!part.length) continue;
      const date = BIZ(mk + '-' + String(b ? rint(15, 26) : rint(2, 12)).padStart(2,'0'));
      if(date > TODAY) continue;
      const lignes = part.map(([ref, q]) => { const a = artRef[ref], t = tarifAt(a, date); const qte = Math.max(1, Math.round(q * rnd(.8, 1.2))); return {ref, des:a.designation, qte, pu:t.pa, mt:r2(t.pa * qte)}; });
      const ht = r2(U.sum(lignes, l => l.mt));
      const cf = {num:'CF' + date.slice(2,4) + String(++ca.CF).padStart(5,'0'), type:'CF', date, fournisseur:four, lignes, ht, statut:'Reçue'};
      const brDate = BIZ(U.addD(date, rint(2, 10)));
      if(brDate > TODAY){ cf.statut = 'En attente de livraison'; cf.livraisonPrevue = brDate; achats.push(cf); continue; }
      const br = {num:'BR' + brDate.slice(2,4) + String(++ca.BR).padStart(5,'0'), type:'BR', date:brDate, fournisseur:four, lignes, ht, origine:cf.num, statut: 'Facturé'};
      const ffDate = BIZ(U.addD(brDate, rint(0, 12)));
      achats.push(cf, br); cf.suite = br.num;
      if(ffDate > TODAY){ br.statut = 'À recevoir en facture'; continue; }
      const ff = {num:'FF' + ffDate.slice(2,4) + String(++ca.FF).padStart(5,'0'), type:'FF', date:ffDate, fournisseur:four, lignes, ht, origine:br.num, echeance: U.endOfMonth(U.addD(ffDate, 45)), statut: U.endOfMonth(U.addD(ffDate, 45)) < TODAY ? 'Réglée' : 'À régler'};
      achats.push(ff); br.suite = ff.num;
    }
  });
  achats.sort((a, b) => a.date.localeCompare(b.date));

  /* Nettoyage des champs internes */
  clients.forEach(c => { if(c._p.arret) c.actif = true; delete c._p; delete c._mode; });
  fournisseurs.forEach(f => { f.tel = '0' + rint(1,5) + ' ' + [rint(10,99), rint(10,99), rint(10,99), rint(10,99)].join(' '); f.delai = rint(2, 10) + ' jours'; f.franco = rint(3, 12) * 100; });

  return {
    meta: {source:'demo', societe:'GIVEDIS', generatedAt:new Date().toISOString(), derniereSynchro:new Date().toISOString(), debut:START},
    commerciaux, familles, fournisseurs, articles, clients, documents, reglements, achats
  };
}

window.CODIAL_DEMO = { generate };
})();
