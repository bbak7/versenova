// Canon protestant (66 livres) : id canonique, code USFM, testament, nom français, nombre de chapitres attendu.
export const BOOKS = [
  [1,"GEN","AT","Genèse",50],[2,"EXO","AT","Exode",40],[3,"LEV","AT","Lévitique",27],[4,"NUM","AT","Nombres",36],
  [5,"DEU","AT","Deutéronome",34],[6,"JOS","AT","Josué",24],[7,"JDG","AT","Juges",21],[8,"RUT","AT","Ruth",4],
  [9,"1SA","AT","1 Samuel",31],[10,"2SA","AT","2 Samuel",24],[11,"1KI","AT","1 Rois",22],[12,"2KI","AT","2 Rois",25],
  [13,"1CH","AT","1 Chroniques",29],[14,"2CH","AT","2 Chroniques",36],[15,"EZR","AT","Esdras",10],[16,"NEH","AT","Néhémie",13],
  [17,"EST","AT","Esther",10],[18,"JOB","AT","Job",42],[19,"PSA","AT","Psaumes",150],[20,"PRO","AT","Proverbes",31],
  [21,"ECC","AT","Ecclésiaste",12],[22,"SNG","AT","Cantique des Cantiques",8],[23,"ISA","AT","Ésaïe",66],[24,"JER","AT","Jérémie",52],
  [25,"LAM","AT","Lamentations",5],[26,"EZK","AT","Ézéchiel",48],[27,"DAN","AT","Daniel",12],[28,"HOS","AT","Osée",14],
  [29,"JOL","AT","Joël",3],[30,"AMO","AT","Amos",9],[31,"OBA","AT","Abdias",1],[32,"JON","AT","Jonas",4],
  [33,"MIC","AT","Michée",7],[34,"NAM","AT","Nahum",3],[35,"HAB","AT","Habacuc",3],[36,"ZEP","AT","Sophonie",3],
  [37,"HAG","AT","Aggée",2],[38,"ZEC","AT","Zacharie",14],[39,"MAL","AT","Malachie",4],
  [40,"MAT","NT","Matthieu",28],[41,"MRK","NT","Marc",16],[42,"LUK","NT","Luc",24],[43,"JHN","NT","Jean",21],
  [44,"ACT","NT","Actes",28],[45,"ROM","NT","Romains",16],[46,"1CO","NT","1 Corinthiens",16],[47,"2CO","NT","2 Corinthiens",13],
  [48,"GAL","NT","Galates",6],[49,"EPH","NT","Éphésiens",6],[50,"PHP","NT","Philippiens",4],[51,"COL","NT","Colossiens",4],
  [52,"1TH","NT","1 Thessaloniciens",5],[53,"2TH","NT","2 Thessaloniciens",3],[54,"1TI","NT","1 Timothée",6],[55,"2TI","NT","2 Timothée",4],
  [56,"TIT","NT","Tite",3],[57,"PHM","NT","Philémon",1],[58,"HEB","NT","Hébreux",13],[59,"JAS","NT","Jacques",5],
  [60,"1PE","NT","1 Pierre",5],[61,"2PE","NT","2 Pierre",3],[62,"1JN","NT","1 Jean",5],[63,"2JN","NT","2 Jean",1],
  [64,"3JN","NT","3 Jean",1],[65,"JUD","NT","Jude",1],[66,"REV","NT","Apocalypse",22],
];
export const BY_CODE = Object.fromEntries(BOOKS.map(b => [b[1], { id: b[0], code: b[1], testament: b[2], name: b[3], chapters: b[4] }]));
