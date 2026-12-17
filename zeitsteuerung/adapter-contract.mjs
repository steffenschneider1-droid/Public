export async function verifyAdapterResponse(response) {
  if (!response.ok) throw new Error("Adapter HTTP " + response.status);
  let result;
  try { result = await response.json(); } catch { throw new Error("Adapter: ungültige Rückmeldung"); }
  if (!result || result.ok !== true || result.verified !== true ||
      !["updated", "unchanged"].includes(result.status)) {
    throw new Error("Adapter: Speicherung oder Datenprüfung nicht bestätigt");
  }
  return result.status;
}
