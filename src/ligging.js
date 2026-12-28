// Waar de huizen en de toren staan, zonder 3D. Het dorp bouwt erop en de spelregels rekenen ermee.
export const TOREN = { x: 31, z: -21 };

// Een binnenring en een buitenring, aan de voorkant open naar de camera.
export const PLEKKEN = (() => {
  const uit = [], g = Math.PI / 180;
  const binnen = [180, 145, 215, 109, 251, 76, 284], buiten = [162, 198, 128, 232, 96, 264, 180, 74, 286];
  binnen.forEach((a) => uit.push({ x: Math.sin(a * g) * 15.2, z: Math.cos(a * g) * 14.2 - 0.6, ring: 0, a }));
  buiten.forEach((a) => uit.push({ x: Math.sin(a * g) * 25.5, z: Math.cos(a * g) * 23 - 0.8, ring: 1, a }));
  uit[13] = { x: 9.5, z: -26, ring: 1, a: 160 }; // achter het plein staat de kerk
  // Volgorde waarin plekken gevuld worden, zodat het dorp altijd in evenwicht is.
  return [0, 1, 2, 3, 4, 7, 8, 5, 6, 9, 10, 11, 12, 13, 14, 15].map((i) => uit[i]);
})();

// Een spoor verraadt alleen of iemand de deur uit linksaf of rechtsaf ging, met je rug naar het huis.
// Geeft { links, rechts }: alle plekken, eerlijk in tweeën gedeeld. Bij minder dan vier plekken zou
// een richting het antwoord al geven, dus dan is er geen richting te zien.
export function kanten(van, plekken) {
  if (plekken.length < 4) return null;
  const l = Math.hypot(van.x, van.z) || 1, fx = -van.x / l, fz = -van.z / l;
  const hoek = ({ x, z }) => Math.atan2((x - van.x) * -fz + (z - van.z) * fx, (x - van.x) * fx + (z - van.z) * fz);
  const op = [...plekken].sort((a, b) => hoek(a) - hoek(b)).map((p) => p.id), m = Math.ceil(op.length / 2);
  return { links: op.slice(0, m), rechts: op.slice(m) };
}
