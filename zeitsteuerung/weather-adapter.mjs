export async function updateWeather({fetchData,store,read,now=Date.now()}) {
 const data=await fetchData();
 const series=data?.properties?.timeseries;
 if(!Array.isArray(series)||!series.length||!series.some(x=>Number.isFinite(x?.data?.instant?.details?.air_temperature)&&Date.parse(x.time)>=now-3600000)) throw new Error("Keine aktuellen gültigen Wetterdaten");
 const payload=JSON.stringify(data);
 const previous=await read();
 if(previous!==payload) await store(payload);
 if(await read()!==payload) throw new Error("Wetterdaten nicht bestätigt");
 return {ok:true,verified:true,status:previous===payload?"unchanged":"updated"};
}
