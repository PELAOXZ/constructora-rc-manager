import type { Obra, Finanza, MaterialBoveda } from '../types';
import { generarReporteMateriales } from '../calculations';

interface ResumenProps {
  obras: Obra[];
  finanzas: Finanza[];
  boveda: MaterialBoveda[];
}

export default function Resumen({ obras, finanzas, boveda }: ResumenProps) {

  // --- 1. CÁLCULO DE INGRESOS REALES (Lo que el cliente ya pagó) ---
  const ingresosReales = finanzas.filter(f => f.tipo === 'Ingreso').reduce((acc, f) => acc + f.monto, 0);

  // --- 2. CÁLCULO DE GASTOS REALES (Lo que ya salió de la caja: Materiales comprados, Sueldos pagados, Bencina, Asados) ---
  const gastosReales = finanzas.filter(f => f.tipo === 'Gasto').reduce((acc, f) => acc + f.monto, 0);

  // --- 3. UTILIDAD NETA (Bolsillo real de tu tío hoy) ---
  const utilidadNeta = ingresosReales - gastosReales;

  // --- 4. ANÁLISIS POR OBRA (Para ver cuál deja plata y cuál no) ---
  const reporteObras = obras.map(obra => {
    // A. Costo Materiales (Teórico según plano)
    const reporte = generarReporteMateriales(obra, boveda);
    const costoMaterialesTeorico = reporte.reduce((sum, item) => sum + item.costo, 0);

    // B. Mano de Obra Cobrada (Lo que se le cobró al cliente por trabajar)
    const presupuestoManoObra = (obra.manoDeObra || []).reduce((sum, mo) => sum + mo.total, 0);

    // C. Movimientos Reales de esta obra
    const movs = finanzas.filter(f => f.proyectoId === obra.id);
    const cobrado = movs.filter(f => f.tipo === 'Ingreso').reduce((acc, f) => acc + f.monto, 0);
    const gastado = movs.filter(f => f.tipo === 'Gasto').reduce((acc, f) => acc + f.monto, 0);

    // D. "Caja Chica" de la Obra (Cobrado - Gastado)
    // Si esto es positivo, la obra se está pagando sola y dejando ganancia.
    const saldoObra = cobrado - gastado;

    return {
      id: obra.id,
      nombre: obra.nombre,
      presupuestoTotal: costoMaterialesTeorico + presupuestoManoObra, // Lo que debería costar
      fondoManoObra: presupuestoManoObra, // La plata destinada a sueldos/ganancia
      cobrado,
      gastado,
      saldo: saldoObra
    };
  });

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pb-20">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold text-slate-800">📊 Estado del Negocio</h2>
        <div className={`px-6 py-3 rounded-xl font-bold text-white shadow-lg text-xl ${utilidadNeta >= 0 ? 'bg-gradient-to-r from-green-600 to-green-500' : 'bg-gradient-to-r from-red-600 to-red-500'}`}>
            💰 En Bolsillo: ${utilidadNeta.toLocaleString()}
        </div>
      </div>

      {/* TARJETAS PRINCIPALES */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* TARJETA 1: ENTRADAS */}
        <div className="bg-white p-6 rounded-xl shadow border-l-4 border-green-500 relative overflow-hidden">
          <div className="absolute right-4 top-4 text-green-100 text-6xl opacity-20">📥</div>
          <h3 className="text-slate-500 text-xs font-bold uppercase tracking-wider">Total Cobrado (Clientes)</h3>
          <p className="text-3xl font-bold text-slate-800 mt-2 text-green-700">+${ingresosReales.toLocaleString()}</p>
          <p className="text-xs text-slate-400 mt-2">Pagos recibidos y anticipos.</p>
        </div>

        {/* TARJETA 2: SALIDAS */}
        <div className="bg-white p-6 rounded-xl shadow border-l-4 border-red-500 relative overflow-hidden">
          <div className="absolute right-4 top-4 text-red-100 text-6xl opacity-20">📤</div>
          <h3 className="text-slate-500 text-xs font-bold uppercase tracking-wider">Total Gastado (Empresa)</h3>
          <p className="text-3xl font-bold text-slate-800 mt-2 text-red-600">-${gastosReales.toLocaleString()}</p>
          <p className="text-xs text-slate-400 mt-2">Materiales, Sueldos, Bencina, Asados.</p>
        </div>

        {/* TARJETA 3: SALUD */}
        <div className="bg-slate-900 p-6 rounded-xl shadow text-white relative overflow-hidden">
           <div className="absolute right-4 top-4 text-yellow-500 text-6xl opacity-20">📈</div>
           <h3 className="text-slate-400 text-xs font-bold uppercase tracking-wider">Utilidad Real</h3>
           <p className={`text-4xl font-bold mt-2 ${utilidadNeta >= 0 ? 'text-green-400' : 'text-red-400'}`}>
             ${utilidadNeta.toLocaleString()}
           </p>
           <p className="text-xs text-slate-400 mt-2 border-t border-slate-700 pt-2">
             Esto es lo que queda "limpio" después de pagar todo.
           </p>
        </div>
      </div>

      {/* DETALLE POR OBRA */}
      <h3 className="text-xl font-bold text-slate-700 mt-8 flex items-center gap-2">
        🏗️ Rendimiento por Proyecto
        <span className="text-xs font-normal text-slate-500 bg-slate-200 px-2 py-1 rounded-full">¿Dónde se va la plata?</span>
      </h3>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {reporteObras.map(obra => (
            <div key={obra.id} className="bg-white rounded-xl shadow border border-slate-100 p-5 hover:shadow-md transition">
                <div className="flex justify-between items-start mb-4">
                    <div>
                        <h4 className="font-bold text-lg text-slate-800">{obra.nombre}</h4>
                        <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded">Presupuesto: ${obra.presupuestoTotal.toLocaleString()}</span>
                    </div>
                    <div className={`text-right ${obra.saldo >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        <p className="text-xs font-bold uppercase opacity-60">Saldo Actual</p>
                        <p className="text-xl font-bold">${obra.saldo.toLocaleString()}</p>
                    </div>
                </div>

                {/* BARRA DE PROGRESO DE GASTO */}
                <div className="space-y-3">
                    <div>
                        <div className="flex justify-between text-xs mb-1">
                            <span className="text-slate-500">Cobrado: <span className="text-green-600 font-bold">${obra.cobrado.toLocaleString()}</span></span>
                            <span className="text-slate-500">Gastado: <span className="text-red-500 font-bold">${obra.gastado.toLocaleString()}</span></span>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
                            {/* Barra Verde (Ingresos) */}
                            <div className="h-full bg-green-500" style={{ width: '100%' }}></div> 
                            {/* Barra Roja (Gastos sobrepuesta) - Simulada visualmente */}
                        </div>
                         {/* Visualización simple: Barra de % de gasto respecto a lo cobrado */}
                        <div className="mt-2 text-xs text-slate-400">
                           {obra.cobrado > 0 
                             ? `Has gastado el ${((obra.gastado / obra.cobrado) * 100).toFixed(1)}% de lo que has cobrado en esta obra.` 
                             : "No has registrado cobros aún."}
                        </div>
                    </div>

                    <div className="bg-slate-50 p-3 rounded text-xs text-slate-600 border border-slate-100">
                        <div className="flex justify-between">
                            <span>🛠️ Fondo Mano de Obra (Est.):</span>
                            <span className="font-bold">${obra.fondoManoObra.toLocaleString()}</span>
                        </div>
                        <p className="text-[10px] mt-1 text-slate-400 italic">
                            (De aquí deberían salir los sueldos y la ganancia de esta obra)
                        </p>
                    </div>
                </div>
            </div>
        ))}
      </div>
    </div>
  );
}