import { useState } from 'react';
import type { Finanza, Obra, MaterialBoveda } from '../types';
import { generarReporteMateriales } from '../calculations';

interface FinanzasProps {
  finanzas: Finanza[];
  setFinanzas: (f: Finanza[]) => void;
  obras: Obra[];
  boveda: MaterialBoveda[];
}

export default function Finanzas({ finanzas, setFinanzas, obras, boveda }: FinanzasProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [nueva, setNueva] = useState<Partial<Finanza>>({ tipo: 'Ingreso', fecha: new Date().toISOString().split('T')[0] });

  const guardarFinanza = () => {
    if (!nueva.descripcion || !nueva.monto || !nueva.proyectoId) return alert("Faltan datos");
    const f: Finanza = {
      id: Date.now(),
      fecha: nueva.fecha!,
      descripcion: nueva.descripcion!,
      monto: Number(nueva.monto),
      tipo: nueva.tipo as 'Ingreso'|'Gasto',
      proyectoId: Number(nueva.proyectoId)
    };
    setFinanzas([...finanzas, f]);
    setIsModalOpen(false);
    setNueva({ tipo: 'Ingreso', fecha: new Date().toISOString().split('T')[0], descripcion: '', monto: 0 });
  };

  const borrarFinanza = (id: number) => {
      if(confirm('¿Borrar movimiento?')) setFinanzas(finanzas.filter(f => f.id !== id));
  };

  // FUNCIÓN HELPER: Calcular saldo y cotizado de UN proyecto
  const calcularDatosProyecto = (pid: number) => {
    // 1. Calcular lo COTIZADO (Materiales + Mano de Obra)
    const obra = obras.find(o => o.id === pid);
    let totalCotizado = 0;
    if (obra) {
        const mat = generarReporteMateriales(obra, boveda).reduce((sum, i) => sum + i.costo, 0);
        const mo = (obra.manoDeObra || []).reduce((sum, i) => sum + i.total, 0);
        totalCotizado = mat + mo;
    }

    // 2. Calcular lo REAL (Finanzas)
    const movs = finanzas.filter(f => (f.proyectoId || 0) === pid);
    const ingresos = movs.filter(f => f.tipo === 'Ingreso').reduce((acc, f) => acc + f.monto, 0);
    const gastos = movs.filter(f => f.tipo === 'Gasto').reduce((acc, f) => acc + f.monto, 0);
    
    return { ingresos, gastos, saldo: ingresos - gastos, totalCotizado };
  };

  const saldoGlobal = finanzas.reduce((acc, f) => acc + (f.tipo==='Ingreso'?f.monto:-f.monto), 0);

  return (
    <div className="p-8 h-full flex flex-col bg-gray-100 overflow-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-slate-800">💰 Control Financiero</h1>
        <button onClick={()=>setIsModalOpen(true)} className="bg-green-600 text-white px-4 py-2 rounded shadow font-bold hover:bg-green-500">+ Registrar Movimiento</button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {/* TARJETA SALDO GLOBAL */}
        <div className="bg-slate-800 text-white p-6 rounded-lg shadow-lg">
           <h3 className="text-slate-400 text-xs font-bold uppercase">Saldo Global Caja</h3>
           <p className={`text-4xl font-bold mt-2 ${saldoGlobal >= 0 ? 'text-green-400' : 'text-red-400'}`}>${saldoGlobal.toLocaleString()}</p>
        </div>

        {/* TARJETAS POR PROYECTO */}
        {obras.map(obra => {
            const { ingresos, gastos, saldo, totalCotizado } = calcularDatosProyecto(obra.id);
            return (
                <div key={obra.id} className="bg-white p-6 rounded-lg shadow border border-slate-200">
                    <h3 className="font-bold text-lg text-slate-800">{obra.nombre}</h3>
                    <p className="text-xs font-bold text-blue-600 mb-4">Cotizado (Mat+MO): ${totalCotizado.toLocaleString()}</p>
                    
                    <div className="space-y-1 text-sm">
                        <div className="flex justify-between text-green-700"><span>Cobrado:</span> <span>${ingresos.toLocaleString()}</span></div>
                        <div className="flex justify-between text-red-600"><span>Gastado:</span> <span>${gastos.toLocaleString()}</span></div>
                        <div className="border-t pt-2 mt-2 flex justify-between font-bold text-lg text-slate-800">
                            <span>Saldo Real:</span>
                            <span className={saldo >= 0 ? 'text-green-600' : 'text-red-600'}>${saldo.toLocaleString()}</span>
                        </div>
                    </div>
                </div>
            );
        })}
      </div>

      {/* HISTORIAL */}
      <div className="bg-white rounded-lg shadow overflow-hidden flex-1">
          <div className="bg-slate-50 p-4 border-b font-bold text-slate-700">Historial</div>
          <table className="w-full text-sm">
              <thead className="bg-slate-100 text-slate-500">
                  <tr><th className="p-3 text-left">Fecha</th><th className="p-3 text-left">Proyecto</th><th className="p-3 text-left">Descripción</th><th className="p-3 text-right">Monto</th><th className="p-3">x</th></tr>
              </thead>
              <tbody>
                  {finanzas.map(f => {
                      const obraNombre = obras.find(o => o.id === f.proyectoId)?.nombre || 'General';
                      return (
                        <tr key={f.id} className="border-b hover:bg-slate-50">
                            <td className="p-3 text-slate-500">{f.fecha}</td>
                            <td className="p-3 font-bold text-slate-700">{obraNombre}</td>
                            <td className="p-3">{f.descripcion}</td>
                            <td className={`p-3 text-right font-bold ${f.tipo==='Ingreso'?'text-green-600':'text-red-600'}`}>
                                {f.tipo==='Ingreso'?'+':'-'} ${f.monto.toLocaleString()}
                            </td>
                            <td className="p-3 text-center"><button onClick={()=>borrarFinanza(f.id)} className="text-red-300 hover:text-red-500">×</button></td>
                        </tr>
                      );
                  })}
              </tbody>
          </table>
      </div>

      {/* MODAL NUEVO MOVIMIENTO */}
      {isModalOpen && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="bg-white p-6 rounded shadow-xl w-96">
                  <h3 className="font-bold text-lg mb-4">Registrar Movimiento</h3>
                  <div className="space-y-3">
                      <select className="w-full border p-2 rounded" value={nueva.tipo} onChange={e=>setNueva({...nueva, tipo:e.target.value as any})}>
                          <option value="Ingreso">Ingreso (+)</option><option value="Gasto">Gasto (-)</option>
                      </select>
                      <select className="w-full border p-2 rounded" value={nueva.proyectoId || 0} onChange={e=>setNueva({...nueva, proyectoId:Number(e.target.value)})}>
                          <option value={0}>General / Empresa</option>
                          {obras.map(o=><option key={o.id} value={o.id}>{o.nombre}</option>)}
                      </select>
                      <input type="date" className="w-full border p-2 rounded" value={nueva.fecha} onChange={e=>setNueva({...nueva, fecha:e.target.value})} />
                      <input placeholder="Descripción (Ej: Anticipo, Materiales)" className="w-full border p-2 rounded" value={nueva.descripcion || ''} onChange={e=>setNueva({...nueva, descripcion:e.target.value})} />
                      <input type="number" placeholder="Monto $" className="w-full border p-2 rounded" value={nueva.monto || ''} onChange={e=>setNueva({...nueva, monto:Number(e.target.value)})} />
                      <button onClick={guardarFinanza} className="w-full bg-blue-600 text-white py-2 rounded font-bold mt-2">Guardar</button>
                      <button onClick={()=>setIsModalOpen(false)} className="w-full text-slate-400 text-sm mt-2">Cancelar</button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
}