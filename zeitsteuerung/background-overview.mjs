export function backgroundOverview(external,chatgpt) {
 return [
 ...external.map(j=>({source:'Extern',id:j.id,name:j.name??j.id,enabled:Boolean(j.enabled),status:j.status,lastSuccess:j.last_success??null,nextRun:j.next_run||null,controllable:true})),
 ...chatgpt.map(j=>({source:'ChatGPT',id:j.id,name:j.name,enabled:j.enabled??null,status:'Live-Status nicht bestätigt',lastSuccess:j.lastSuccess??null,nextRun:null,controllable:false}))
 ];
}
