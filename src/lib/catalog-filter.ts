// Filtros del catálogo aplicados en el navegador.
// La API de la PC4 devuelve todos los paquetes en GET /paquetes sin filtrar ni paginar,
// por lo que la búsqueda, la categoría, el hotel y "Solo disponibles" se resuelven aquí.
import type { Category, Hotel, TravelPackage } from './domain';

// Compara sin distinguir mayúsculas ni tildes ("rio" encuentra "Río de Janeiro").
function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// El listado de la API trae los nombres de categoría y hotel, no sus _id; el filtro
// traduce el _id elegido en el formulario a su nombre usando las listas ya cargadas.
// Mientras una lista no ha cargado, ese filtro todavía no se aplica.
export function filterPackages(items: TravelPackage[], query: URLSearchParams, categories: Category[] | null, hotels: Hotel[] | null): TravelPackage[] {
  const q = normalize(query.get('q')?.trim() ?? '');
  const categoryId = query.get('id_categoria');
  const hotelId = query.get('id_hotel');
  const category = categoryId && categories ? categories.find(item => String(item.id) === categoryId) : undefined;
  const hotel = hotelId && hotels ? hotels.find(item => String(item.id) === hotelId) : undefined;
  return items.filter(pkg => {
    if (q && !normalize([pkg.title, pkg.description, pkg.category?.name, pkg.hotel?.name, pkg.hotel?.location].filter(Boolean).join(' ')).includes(q)) return false;
    if (categoryId && categories && pkg.category?.name !== category?.name && String(pkg.category?.id) !== categoryId) return false;
    if (hotelId && hotels && pkg.hotel?.name !== hotel?.name && String(pkg.hotel?.id) !== hotelId) return false;
    if (query.get('disponibles') === 'true' && !(pkg.availableSpots > 0)) return false;
    return true;
  });
}
