// DEFINICIÓN DE TIPOS - CORREGIDA
export type CategoriaMaterial = 
  | 'General' | 'Bloque' | 'Ladrillo' | 'Cimento' | 'Pilar' 
  | 'Cadena' | 'Fierro' | 'Malla' | 'Madera' | 'Planchas' 
  | 'Perfiles' | 'Tuberia' | 'Electricidad' | 'Otro';

export interface MaterialBoveda {
  id: number;
  nombre: string;
  categoria: CategoriaMaterial;
  unidad: string;
  precio: number;
}

export interface Punto { x: number; y: number; }

export interface ConfigPiso {
  tipoSoporte: string; tipoSuperficie: string; espesor: number;
  formatoArido: string; tipoRefuerzo: string; separacionFierro: number;
  extraFierro: number; cantidadMallas?: number; idRefuerzo?: number;
  materialSoporteId?: number; materialSuperficieId?: number;
}

export interface Habitacion {
  id: number; nombre: string; p1: Punto; p2: Punto; area: number; config: ConfigPiso;
}

export interface ElementoLineal {
  id: number; tipo: 'Muro' | 'Cadena' | 'Tubería'; subtipo?: string; 
  configId: number; p1: Punto; p2: Punto; longitud: number;
  precioAplicado: number; altura?: number; tieneEstuco?: boolean;
  tienePintura?: boolean; largoTira?: number;
}

export interface PilarPoint {
  id: number; tipo: 'Pilar'; nombre: string; configId: number; p: Punto;
  ancho: number; largo: number; precioAplicado: number;
}

export interface ItemAdicional {
  id: number; nombre: string; cantidad: number; precioUnitario: number; total: number;
}

export interface ItemManoObra {
  id: number; rol: string; tipoPago: 'Global' | 'Hora';
  precio: number; cantidad: number; total: number;
}

export interface Obra {
  id: number; nombre: string; cliente: string; estado: string;
  elementos: ElementoLineal[]; pilares: PilarPoint[]; habitaciones: Habitacion[];
  itemsAdicionales: ItemAdicional[]; manoDeObra?: ItemManoObra[];
  presupuestoExtra: number;
}

// AQUÍ ESTABA EL ERROR: Cambiamos 'obraId' por 'proyectoId'
export interface Finanza {
  id: number;
  fecha: string;
  descripcion: string;
  monto: number;
  tipo: 'Ingreso' | 'Gasto';
  proyectoId?: number;  // <--- ¡AHORA SÍ COINCIDE CON TU CÓDIGO!
}