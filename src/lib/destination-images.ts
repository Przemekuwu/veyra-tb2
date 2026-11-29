// Fotografías referenciales por destino para los paquetes de veyra_db.
// La base de la PC4 (MongoDB) no guarda imagen_url, a diferencia de la API original del frontend;
// por eso cada paquete muestra una foto de su ciudad, detectada en la ubicación del hotel o en el título.
// Todas provienen de Wikimedia Commons con licencia Creative Commons; el crédito se muestra en el detalle.
export interface DestinationImage { url: string; credit: string; source: string; licenseUrl: string }

export const destinationImages: Record<string, DestinationImage> = {
  'cusco': { url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/Plaza_de_Cusco_Allison_Bellido.jpg/1280px-Plaza_de_Cusco_Allison_Bellido.jpg", credit: "Allison Bellido (CC BY-SA 4.0, Wikimedia Commons)", source: "https://commons.wikimedia.org/wiki/File:Plaza_de_Cusco_Allison_Bellido.jpg", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  'arequipa': { url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5f/Catedral_Arequipa%2C_Peru.jpg/1280px-Catedral_Arequipa%2C_Peru.jpg", credit: "DocSlyper (CC BY-SA 2.0, Wikimedia Commons)", source: "https://commons.wikimedia.org/wiki/File:Catedral_Arequipa,_Peru.jpg", licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0" },
  'ayacucho': { url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/86/PLAZA_MAYOR_DE_AYACUCHO.jpg/1280px-PLAZA_MAYOR_DE_AYACUCHO.jpg", credit: "Pollinhhsano (CC BY-SA 4.0, Wikimedia Commons)", source: "https://commons.wikimedia.org/wiki/File:PLAZA_MAYOR_DE_AYACUCHO.jpg", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  'mancora': { url: "https://upload.wikimedia.org/wikipedia/commons/6/65/Mancorabeach1.jpg", credit: "Theodore Scott from Houston, USA (CC BY 2.0, Wikimedia Commons)", source: "https://commons.wikimedia.org/wiki/File:Mancorabeach1.jpg", licenseUrl: "https://creativecommons.org/licenses/by/2.0" },
  'chachapoyas': { url: "https://upload.wikimedia.org/wikipedia/commons/8/8f/Chachapoyas.jpg", credit: "J0EL 20001 (CC BY-SA 4.0, Wikimedia Commons)", source: "https://commons.wikimedia.org/wiki/File:Chachapoyas.jpg", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  'puno': { url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Islas_flotantes_de_los_Uros%2C_Lago_Titicaca%2C_Per%C3%BA%2C_2015-08-01%2C_DD_37.JPG/1280px-Islas_flotantes_de_los_Uros%2C_Lago_Titicaca%2C_Per%C3%BA%2C_2015-08-01%2C_DD_37.JPG", credit: "Diego Delso (CC BY-SA 4.0, Wikimedia Commons)", source: "https://commons.wikimedia.org/wiki/File:Islas_flotantes_de_los_Uros,_Lago_Titicaca,_Per%C3%BA,_2015-08-01,_DD_37.JPG", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  'nazca': { url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Nasca_-_Plaza_de_Armas_-_panoramio.jpg/1280px-Nasca_-_Plaza_de_Armas_-_panoramio.jpg", credit: "Pavel Špindler (CC BY 3.0, Wikimedia Commons)", source: "https://commons.wikimedia.org/wiki/File:Nasca_-_Plaza_de_Armas_-_panoramio.jpg", licenseUrl: "https://creativecommons.org/licenses/by/3.0" },
  'lima': { url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Bas%C3%ADlica_Catedral_Metropolitana_de_Lima_%28cropped%29.jpg/1280px-Bas%C3%ADlica_Catedral_Metropolitana_de_Lima_%28cropped%29.jpg", credit: "David Felipe Ruiz Hoyos (CC BY-SA 4.0, Wikimedia Commons)", source: "https://commons.wikimedia.org/wiki/File:Bas%C3%ADlica_Catedral_Metropolitana_de_Lima_(cropped).jpg", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  'puerto maldonado': { url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/71/Lago_Sandoval.jpg/1280px-Lago_Sandoval.jpg", credit: "Ozesama (CC BY-SA 4.0, Wikimedia Commons)", source: "https://commons.wikimedia.org/wiki/File:Lago_Sandoval.jpg", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  'iquitos': { url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/34/Iquitos_amaz%C3%B3nico.jpg/1280px-Iquitos_amaz%C3%B3nico.jpg", credit: "Brian.Mo (CC BY 2.0, Wikimedia Commons)", source: "https://commons.wikimedia.org/wiki/File:Iquitos_amaz%C3%B3nico.jpg", licenseUrl: "https://creativecommons.org/licenses/by/2.0" },
  'tarapoto': { url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Port_de_Sauce_a_la_Laguna_de_Sauce_a_la_prov%C3%ADncia_de_San_Mart%C3%ADn.jpg/1280px-Port_de_Sauce_a_la_Laguna_de_Sauce_a_la_prov%C3%ADncia_de_San_Mart%C3%ADn.jpg", credit: "Pitxiquin (CC BY-SA 4.0, Wikimedia Commons)", source: "https://commons.wikimedia.org/wiki/File:Port_de_Sauce_a_la_Laguna_de_Sauce_a_la_prov%C3%ADncia_de_San_Mart%C3%ADn.jpg", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  'paracas': { url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Reserva_Nacional_de_Paracas%2C_Playa_Supay%2C_Ica%2C_Per%C3%BA.JPG/1280px-Reserva_Nacional_de_Paracas%2C_Playa_Supay%2C_Ica%2C_Per%C3%BA.JPG", credit: "Josue Hermoza (CC BY-SA 3.0, Wikimedia Commons)", source: "https://commons.wikimedia.org/wiki/File:Reserva_Nacional_de_Paracas,_Playa_Supay,_Ica,_Per%C3%BA.JPG", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  'trujillo': { url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Chan_Chan_02.jpg/1280px-Chan_Chan_02.jpg", credit: "Bernard Gagnon (CC BY-SA 3.0, Wikimedia Commons)", source: "https://commons.wikimedia.org/wiki/File:Chan_Chan_02.jpg", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  'cajamarca': { url: "https://upload.wikimedia.org/wikipedia/commons/c/ca/Plaza_de_cajamarca.jpg", credit: "Wasaberta (CC BY-SA 4.0, Wikimedia Commons)", source: "https://commons.wikimedia.org/wiki/File:Plaza_de_cajamarca.jpg", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  'huaraz': { url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/21/Laguna_69%2C_Yungay_-_Huaraz_-_Per%C3%BA.jpg/1280px-Laguna_69%2C_Yungay_-_Huaraz_-_Per%C3%BA.jpg", credit: "Christian Cruzado (CC BY 2.0, Wikimedia Commons)", source: "https://commons.wikimedia.org/wiki/File:Laguna_69,_Yungay_-_Huaraz_-_Per%C3%BA.jpg", licenseUrl: "https://creativecommons.org/licenses/by/2.0" },
};

// Compara sin tildes ni mayúsculas y por palabra completa ("Lima" no coincide con "climatizado").
function normalize(text: string): string {
  return ` ${text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
}
const ALIASES: Record<string, string> = { nasca: 'nazca' };

// Devuelve la foto del primer destino conocido que aparezca en los textos recibidos, o null.
export function destinationImage(...texts: unknown[]): DestinationImage | null {
  const text = normalize(texts.filter(value => typeof value === 'string').join(' '));
  for (const name of [...Object.keys(destinationImages), ...Object.keys(ALIASES)]) {
    if (text.includes(` ${name} `)) return destinationImages[ALIASES[name] ?? name];
  }
  return null;
}
