export function rainProbability(hour, fallback=null) {
 const primary=hour?.data?.next_1_hours?.details?.probability_of_precipitation;
 for(const value of [primary,fallback]) {
  if(typeof value==='number' && Number.isFinite(value) && value>=0 && value<=100) return value;
 }
 return null;
}
