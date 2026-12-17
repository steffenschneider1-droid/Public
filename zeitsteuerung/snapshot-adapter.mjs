export async function updateSnapshot({fetchData,validate,store,read}) {
 const data=await fetchData();
 if(!await validate(data)) throw new Error("Datenprüfung fehlgeschlagen");
 const payload=JSON.stringify(data);
 if(typeof payload!=='string') throw new Error("Keine speicherbaren Daten");
 const previous=await read();
 if(previous!==payload) await store(payload);
 if(await read()!==payload) throw new Error("Speicherung nicht bestätigt");
 return {ok:true,verified:true,status:previous===payload?'unchanged':'updated'};
}
