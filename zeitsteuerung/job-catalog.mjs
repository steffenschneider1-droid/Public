// Proposed independent jobs; only tested adapters may be activated.
export const jobs=[
 {id:'wetter',name:'Wetter Adeje',interval:60,adapter:'JOB_WETTER',ready:true},
 {id:'bus',name:'TITSA Fahrplandaten',interval:1440,adapter:'JOB_BUS',ready:false},
 {id:'meldungen',name:'Regierungsmeldungen RSS',interval:2880,adapter:'JOB_MELDUNGEN',ready:true},
 {id:'meldungen_adeje',name:'Gemeinde Adeje Meldungen',interval:2880,adapter:'JOB_MELDUNGEN_ADEJE',ready:false},
 {id:'wecker_bereinigung',name:'Erledigte Wecker bereinigen',interval:1440,adapter:null,ready:false}
];
