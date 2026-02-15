// SOLUCIÓN AL ERROR ROJO: Agregamos "type" aquí
import type { Obra, MaterialBoveda, ElementoLineal, Habitacion } from './types';

export interface ReporteItem {
  categoria: string;
  nombre: string;
  cantidad: number;
  unidad: string;
  costo: number;
}

// BUSCADOR INTELIGENTE
const obtenerPrecio = (boveda: MaterialBoveda[], id: number | undefined, categoriaBuscada: string): { precio: number, nombre: string } => {
  if (id) {
    const mat = boveda.find(m => m.id === id);
    if (mat) return { precio: mat.precio, nombre: mat.nombre };
  }
  // Busca el primer material que coincida con la categoría
  const matCat = boveda.find(m => m.categoria === categoriaBuscada);
  if (matCat) return { precio: matCat.precio, nombre: matCat.nombre };

  // Fallback: Busca por nombre si no hay categoría exacta (ej: Arena)
  const matNombre = boveda.find(m => m.nombre.toLowerCase().includes(categoriaBuscada.toLowerCase()));
  if (matNombre) return { precio: matNombre.precio, nombre: matNombre.nombre };

  return { precio: 0, nombre: `${categoriaBuscada} (No encontrado)` };
};

export const generarReporteMateriales = (obra: Obra, boveda: MaterialBoveda[]): ReporteItem[] => {
  const reporte: ReporteItem[] = [];

  // --- 1. ELEMENTOS LINEALES (MUROS, CADENAS...) ---
  obra.elementos.forEach((el: ElementoLineal) => {
    // === MUROS ===
    if (el.tipo === 'Muro') {
      const altura = el.altura || 2.4;
      const areaMuro = el.longitud * altura;
      
      // A. BLOQUES
      const matBloque = boveda.find(m => m.id === el.configId);
      const cantidadBloques = Math.ceil(areaMuro * 12.5); // 12.5 bloques por m2
      if (matBloque) {
        reporte.push({
          categoria: 'Muros',
          nombre: matBloque.nombre,
          cantidad: cantidadBloques,
          unidad: 'un',
          costo: cantidadBloques * matBloque.precio
        });
      }

      // B. MORTERO (CEMENTO) - 1 Saco cada 3 m2
      const cemento = obtenerPrecio(boveda, undefined, "Cimento"); 
      const sacosMortero = Math.ceil(areaMuro / 3);
      if (cemento.precio > 0) {
        reporte.push({
          categoria: 'Muros',
          nombre: "Mortero (Cemento)",
          cantidad: sacosMortero,
          unidad: 'sacos',
          costo: sacosMortero * cemento.precio
        });
      }

      // C. MORTERO (ARENA) - ¡NUEVO! Aprox 0.1 m3 por saco de cemento
      const arena = obtenerPrecio(boveda, undefined, "Arena");
      const m3ArenaMuro = parseFloat((sacosMortero * 0.1).toFixed(2));
      if (m3ArenaMuro > 0) {
        reporte.push({
          categoria: 'Muros',
          nombre: "Mortero (Arena)",
          cantidad: m3ArenaMuro,
          unidad: 'm3',
          costo: m3ArenaMuro * arena.precio
        });
      }
    } 
    
    // === CADENAS ===
    else if (el.tipo === 'Cadena') {
      // Fierro
      const matFierro = boveda.find(m => m.id === el.configId);
      const cantidadCadenas = Math.ceil(el.longitud / 6);
      if (matFierro) {
        reporte.push({
          categoria: 'Estructura',
          nombre: matFierro.nombre,
          cantidad: cantidadCadenas,
          unidad: 'tiras',
          costo: cantidadCadenas * matFierro.precio
        });
      }
      // Hormigón Cadena (Solo Cemento por ahora)
      const volHormigon = el.longitud * 0.15 * 0.20;
      const cemento = obtenerPrecio(boveda, undefined, "Cimento");
      const sacos = Math.ceil(volHormigon * 6);
      reporte.push({
        categoria: 'Estructura',
        nombre: 'Hormigón Cadena (Cemento)',
        cantidad: sacos,
        unidad: 'sacos',
        costo: sacos * cemento.precio
      });
    }

    // === TUBERÍAS ===
    else if (el.tipo === 'Tubería') {
      const matTubo = boveda.find(m => m.id === el.configId);
      const largoTira = el.largoTira || 3;
      const cantidadTubos = Math.ceil(el.longitud / largoTira);
      
      if (matTubo) {
        reporte.push({
          categoria: 'Instalaciones',
          nombre: matTubo.nombre,
          cantidad: cantidadTubos,
          unidad: 'tiras',
          costo: cantidadTubos * matTubo.precio
        });
      }
    }
  });

  // --- 2. PISOS (RADIERES) ---
  obra.habitaciones.forEach((hab: Habitacion) => {
    const espesorMetros = hab.config.espesor / 100;
    const volumenHormigon = hab.area * espesorMetros;

    if (hab.config.tipoSuperficie === 'Hormigon') {
      // CEMENTO
      const cementoInfo = obtenerPrecio(boveda, undefined, "Cimento");
      const sacos = Math.ceil(volumenHormigon * 6);
      reporte.push({
        categoria: 'Obra Gruesa',
        nombre: 'Cemento (Radier)',
        cantidad: sacos,
        unidad: 'sacos',
        costo: sacos * cementoInfo.precio
      });

      // ARENA (Busca material que contenga "Arena")
      const arenaInfo = obtenerPrecio(boveda, undefined, "Arena");
      const m3Arena = parseFloat((volumenHormigon * 0.55).toFixed(2));
      reporte.push({
        categoria: 'Obra Gruesa',
        nombre: 'Arena (Radier)',
        cantidad: m3Arena,
        unidad: 'm3',
        costo: m3Arena * arenaInfo.precio
      });

      // GRAVILLA (Busca material que contenga "Gravilla")
      const gravillaInfo = obtenerPrecio(boveda, undefined, "Gravilla");
      const m3Gravilla = parseFloat((volumenHormigon * 0.8).toFixed(2));
      reporte.push({
        categoria: 'Obra Gruesa',
        nombre: 'Gravilla (Radier)',
        cantidad: m3Gravilla,
        unidad: 'm3',
        costo: m3Gravilla * gravillaInfo.precio
      });

      // MALLA ACMA
      if (hab.config.tipoRefuerzo === 'Malla') {
        const idMalla = hab.config.idRefuerzo;
        const cantidadUser = hab.config.cantidadMallas || 0;
        
        const mallaInfo = obtenerPrecio(boveda, idMalla, "Malla");
        
        if (cantidadUser > 0) {
            reporte.push({
              categoria: 'Obra Gruesa',
              nombre: mallaInfo.nombre,
              cantidad: cantidadUser,
              unidad: 'un',
              costo: cantidadUser * mallaInfo.precio
            });
        }
      } 
    }
  });

  // --- 3. PILARES ---
  obra.pilares.forEach(p => {
      const matPilar = boveda.find(m => m.id === p.configId);
      if(matPilar) {
          reporte.push({
              categoria: 'Estructura',
              nombre: matPilar.nombre,
              cantidad: 1,
              unidad: 'un',
              costo: matPilar.precio
          });
      }
  });

  // --- 4. EXTRAS ---
  obra.itemsAdicionales.forEach(i => {
    reporte.push({
      categoria: 'Extras',
      nombre: i.nombre,
      cantidad: i.cantidad,
      unidad: 'un',
      costo: i.total
    });
  });

  return reporte;
};