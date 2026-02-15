import { useState } from 'react';
import type { MaterialBoveda, CategoriaMaterial } from '../types';

interface BovedaProps {
  materiales: MaterialBoveda[];
  setMateriales: (m: MaterialBoveda[]) => void;
}

// LISTA DE CATEGORÍAS (Debe coincidir con types.ts)
const CATEGORIAS: CategoriaMaterial[] = [
  "General", "Bloque", "Ladrillo", "Cimento", "Pilar", "Cadena", 
  "Fierro", "Malla", "Madera", "Planchas", "Perfiles", "Tuberia", "Electricidad", "Otro"
];

export default function Boveda({ materiales, setMateriales }: BovedaProps) {
  // ESTADOS
  const [nuevoMat, setNuevoMat] = useState<Partial<MaterialBoveda>>({ categoria: 'General' });
  const [busqueda, setBusqueda] = useState(""); 
  const [editandoId, setEditandoId] = useState<number | null>(null); 
  const [editMat, setEditMat] = useState<Partial<MaterialBoveda>>({}); 

  // --- FUNCIONES ---

  const agregarMaterial = () => {
    if (!nuevoMat.nombre || !nuevoMat.precio) return alert('Faltan datos (Nombre y Precio son obligatorios)');
    
    const m: MaterialBoveda = {
      id: Date.now(),
      nombre: nuevoMat.nombre,
      categoria: (nuevoMat.categoria || 'General') as CategoriaMaterial,
      unidad: nuevoMat.unidad || 'un',
      precio: Number(nuevoMat.precio)
    };

    setMateriales([...materiales, m]);
    // Reseteamos el formulario
    setNuevoMat({ categoria: 'General', nombre: '', precio: 0, unidad: '' });
  };

  const borrarMaterial = (id: number) => {
    if (confirm('¿Eliminar material permanentemente?')) {
      setMateriales(materiales.filter(m => m.id !== id));
    }
  };

  // Lógica de Edición
  const iniciarEdicion = (m: MaterialBoveda) => {
    setEditandoId(m.id);
    setEditMat({...m});
  };

  const guardarEdicion = () => {
    if (!editMat.nombre || !editMat.precio) return;
    setMateriales(materiales.map(m => m.id === editandoId ? { ...m, ...editMat } as MaterialBoveda : m));
    setEditandoId(null);
    setEditMat({});
  };

  // Filtro de búsqueda
  const materialesFiltrados = materiales.filter(m => 
    m.nombre.toLowerCase().includes(busqueda.toLowerCase()) || 
    m.categoria.toLowerCase().includes(busqueda.toLowerCase())
  );

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <h2 className="text-3xl font-bold text-slate-800 mb-6">📦 Bóveda de Materiales</h2>

      {/* FORMULARIO DE CREACIÓN (Con el fix de los Inputs) */}
      <div className="bg-white p-6 rounded-lg shadow-md mb-8 border border-slate-200">
        <h3 className="font-bold text-slate-600 mb-4">Agregar Nuevo Item</h3>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          
          {/* SELECT CATEGORÍA */}
          <select 
            className="p-2 border rounded bg-slate-50"
            value={nuevoMat.categoria} 
            onChange={e => setNuevoMat({ ...nuevoMat, categoria: e.target.value as CategoriaMaterial })}
          >
            {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>

          {/* INPUT NOMBRE */}
          <input 
            placeholder="Nombre (Ej: Cemento Polpaico)" 
            className="p-2 border rounded md:col-span-2"
            value={nuevoMat.nombre || ''} 
            onChange={e => setNuevoMat({ ...nuevoMat, nombre: e.target.value })}
          />

          {/* INPUT UNIDAD */}
          <input 
            placeholder="Unidad (un, m3, kg)" 
            className="p-2 border rounded"
            value={nuevoMat.unidad || ''} 
            onChange={e => setNuevoMat({ ...nuevoMat, unidad: e.target.value })}
          />

          <div className="flex gap-2">
            {/* INPUT PRECIO (ELÁSTICO: Si es 0 se ve vacío) */}
            <input 
              type="number" 
              placeholder="Precio $" 
              className="p-2 border rounded w-full"
              value={nuevoMat.precio === 0 ? '' : nuevoMat.precio} 
              onChange={e => setNuevoMat({ ...nuevoMat, precio: parseFloat(e.target.value) || 0 })}
            />
            <button onClick={agregarMaterial} className="bg-green-600 text-white px-4 rounded hover:bg-green-500 font-bold">+</button>
          </div>
        </div>
      </div>

      {/* BARRA DE BÚSQUEDA */}
      <div className="mb-4">
        <input 
            type="text" 
            placeholder="🔍 Buscar material por nombre o categoría..." 
            className="w-full p-3 rounded-lg border border-slate-300 shadow-sm focus:ring-2 focus:ring-blue-500 outline-none"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      {/* TABLA DE MATERIALES */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-800 text-white">
            <tr>
              <th className="p-3 text-left">Categoría</th>
              <th className="p-3 text-left">Nombre</th>
              <th className="p-3 text-center">Unidad</th>
              <th className="p-3 text-right">Precio</th>
              <th className="p-3 text-center">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {materialesFiltrados.map(m => (
              <tr key={m.id} className="hover:bg-slate-50">
                {editandoId === m.id ? (
                    // --- MODO EDICIÓN ---
                    <>
                        <td className="p-2">
                            <select className="border p-1 w-full" value={editMat.categoria} onChange={e=>setEditMat({...editMat, categoria:e.target.value as CategoriaMaterial})}>
                                {CATEGORIAS.map(c=><option key={c} value={c}>{c}</option>)}
                            </select>
                        </td>
                        <td className="p-2">
                            <input className="border p-1 w-full" value={editMat.nombre} onChange={e=>setEditMat({...editMat, nombre:e.target.value})} />
                        </td>
                        <td className="p-2">
                            <input className="border p-1 w-full text-center" value={editMat.unidad} onChange={e=>setEditMat({...editMat, unidad:e.target.value})} />
                        </td>
                        <td className="p-2">
                            <input type="number" className="border p-1 w-full text-right" value={editMat.precio} onChange={e=>setEditMat({...editMat, precio:Number(e.target.value)})} />
                        </td>
                        <td className="p-2 text-center flex justify-center gap-2">
                            <button onClick={guardarEdicion} className="text-green-600 font-bold hover:bg-green-100 p-1 rounded">💾</button>
                            <button onClick={()=>setEditandoId(null)} className="text-gray-500 hover:bg-gray-100 p-1 rounded">✕</button>
                        </td>
                    </>
                ) : (
                    // --- MODO VISUALIZACIÓN ---
                    <>
                        <td className="p-3 text-sm text-slate-500 font-bold uppercase">{m.categoria}</td>
                        <td className="p-3 font-medium text-slate-800">{m.nombre}</td>
                        <td className="p-3 text-center text-slate-500 text-sm">{m.unidad}</td>
                        <td className="p-3 text-right text-green-600 font-mono">${m.precio.toLocaleString()}</td>
                        <td className="p-3 text-center flex justify-center gap-4">
                            <button onClick={()=>iniciarEdicion(m)} className="text-blue-400 hover:text-blue-600 font-bold">✏️</button>
                            <button onClick={() => borrarMaterial(m.id)} className="text-red-400 hover:text-red-600 font-bold">🗑</button>
                        </td>
                    </>
                )}
              </tr>
            ))}
            {materialesFiltrados.length === 0 && (
                <tr><td colSpan={5} className="p-8 text-center text-gray-400">No se encontraron materiales</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}