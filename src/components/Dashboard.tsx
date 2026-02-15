import { useState, useEffect, useRef } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import Boveda from './Boveda';
import Finanzas from './Finanzas';
import Resumen from './Resumen'; 
import { generarReporteMateriales } from '../calculations';

const logoEmpresa = "logo.png"; 

import type { 
  Punto, MaterialBoveda, ElementoLineal, Habitacion, 
  ItemAdicional, Finanza, Obra, ConfigPiso, ItemManoObra 
} from '../types';

interface DashboardProps { onLogout: () => void; }

const ESCALA = 30; 
const MARGEN = 40;

const ROLES_TRABAJO = [
    "Mano de Obra General", "Maestro 1era", "Maestro 2da", "Albañil", "Ayudante", 
    "Soldador", "Eléctrico", "Gasfiter", "Supervisor", "Jornal"
];

const COLOR_TUBERIA: Record<string, string> = {
    'Electrica': '#06b6d4', 'Agua': '#f97316', 'Alcantarillado': '#22c55e', 
    'Gas': '#eab308', 'Termofusion': '#ef4444' 
};

export default function Dashboard({ onLogout }: DashboardProps) {
  const [activeView, setActiveView] = useState('obras');
  const [activeProject, setActiveProject] = useState<Obra | null>(null);
  
  // DATOS
  const [obras, setObras] = useState<Obra[]>(() => JSON.parse(localStorage.getItem('serc_obras_v54') || '[]'));
  const [finanzas, setFinanzas] = useState<Finanza[]>(() => JSON.parse(localStorage.getItem('serc_finanzas_v54') || '[]'));
  const [boveda, setBoveda] = useState<MaterialBoveda[]>(() => JSON.parse(localStorage.getItem('serc_boveda_v54') || '[]'));

  useEffect(() => { localStorage.setItem('serc_obras_v54', JSON.stringify(obras)); }, [obras]);
  useEffect(() => { localStorage.setItem('serc_finanzas_v54', JSON.stringify(finanzas)); }, [finanzas]);
  useEffect(() => { localStorage.setItem('serc_boveda_v54', JSON.stringify(boveda)); }, [boveda]);

  // ESTADOS PARA MODALES
  const [modalOpen, setModalOpen] = useState<'crear' | 'editar' | 'borrar' | 'pdf' | null>(null);
  const [tempInput, setTempInput] = useState("");
  const [tempId, setTempId] = useState<number | null>(null);

  // EDITOR
  const [herramienta, setHerramienta] = useState<string>('Cursor');
  const [modoOrtogonal, setModoOrtogonal] = useState(true); 
  const [puntoTemp, setPuntoTemp] = useState<Punto | null>(null);
  const [mousePos, setMousePos] = useState<Punto | null>(null);
  const [seleccion, setSeleccion] = useState<{tipo:string, id:number} | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [mostrarDesglose, setMostrarDesglose] = useState(false);

  useEffect(() => { setPuntoTemp(null); setSeleccion(null); }, [herramienta]);

  // CONFIGS
  const [selBloqueId, setSelBloqueId] = useState<number>(0);
  const [muroAltura, setMuroAltura] = useState(2.4);
  const [selPilarId, setSelPilarId] = useState<number>(0);
  const [nombrePilar, setNombrePilar] = useState('Pilar 20x20');
  const [selCadenaId, setSelCadenaId] = useState<number>(0);
  const [cadenaAltura, setCadenaAltura] = useState(20);
  const [nombreCadena, setNombreCadena] = useState('Cadena 15x20');
  const [tuboTipo, setTuboTipo] = useState<string>('Electrica');
  const [tuboLargo, setTuboLargo] = useState<number>(3); 
  const [tuboId, setTuboId] = useState<number>(0);
  const [tipoPisoUI, setTipoPisoUI] = useState<'Hormigon' | 'Estructural'>('Hormigon');
  const [pisoConfig, setPisoConfig] = useState<ConfigPiso>({
    tipoSoporte: 'Suelo', tipoSuperficie: 'Hormigon', espesor: 10, formatoArido: 'Granel',
    tipoRefuerzo: 'Malla', separacionFierro: 20, extraFierro: 15, cantidadMallas: 0
  });
  const [wallConfig, setWallConfig] = useState<Partial<ElementoLineal>>({});
  const [extraNombre, setExtraNombre] = useState(""); 
  const [extraPrecio, setExtraPrecio] = useState(0);
  const [extraCantidad, setExtraCantidad] = useState(1);
  const [modoManoObra, setModoManoObra] = useState<'Global' | 'Desglosada'>('Global');
  const [moGlobalMonto, setMoGlobalMonto] = useState(0);
  const [moRol, setMoRol] = useState("Mano de Obra General");
  const [moPrecioUnitario, setMoPrecioUnitario] = useState(0);
  const [moHoras, setMoHoras] = useState(1);

  // --- NUEVAS FUNCIONES DE GESTIÓN ---
  const abrirModalCrear = () => { setTempInput("Nuevo Proyecto"); setModalOpen('crear'); };
  const confirmarCrear = () => {
    const n: Obra = { id: Date.now(), nombre: tempInput || "Proyecto Sin Nombre", cliente: '', estado: 'Activo', elementos: [], pilares: [], habitaciones: [], itemsAdicionales: [], manoDeObra: [], presupuestoExtra: 0 };
    setObras([...obras, n]); setActiveProject(n); setModalOpen(null);
  };
  const abrirModalEditar = (e: React.MouseEvent, obra: Obra) => { e.stopPropagation(); setTempId(obra.id); setTempInput(obra.nombre); setModalOpen('editar'); };
  const confirmarEditar = () => {
    if (tempId) { setObras(obras.map(o => o.id === tempId ? { ...o, nombre: tempInput } as Obra : o)); }
    setModalOpen(null); setTempId(null);
  };
  const abrirModalBorrar = (id?: number) => {
     const idBorrar = id || (activeProject ? activeProject.id : null);
     if (idBorrar) { setTempId(idBorrar); setModalOpen('borrar'); }
  };
  const confirmarBorrar = () => {
      if (tempId) { setObras(obras.filter(o => o.id !== tempId)); if (activeProject && activeProject.id === tempId) { setActiveProject(null); } }
      setModalOpen(null); setTempId(null);
  };

  // --- LOGICA PDF ---
  const agruparMateriales = (items: any[]) => {
    const agrupados: Record<string, any> = {};
    items.forEach(item => {
        const key = `${item.nombre}-${item.precio}`;
        if (!agrupados[key]) { agrupados[key] = { ...item }; } 
        else { agrupados[key].cantidad += item.cantidad; agrupados[key].costo += item.costo; }
    });
    return Object.values(agrupados);
  };

  const generarPDF = (tipo: 'cliente' | 'interno') => {
      if (!activeProject) return;
      const doc = new jsPDF();
      try { doc.addImage(logoEmpresa, 'PNG', 14, 10, 25, 25); } catch (e) { console.warn("Logo error"); }
      
      doc.setFontSize(22); doc.setFont("helvetica", "bold"); doc.setTextColor(44, 62, 80); doc.text("COTIZACIÓN DE OBRA", 105, 20, { align: 'center' });
      doc.setFontSize(10); doc.setFont("helvetica", "normal"); doc.setTextColor(100); doc.text("Constructora RC", 105, 26, { align: 'center' });
      doc.setFontSize(11); doc.setTextColor(0); doc.text(`Proyecto: ${activeProject.nombre}`, 195, 20, { align: 'right' }); doc.text(`Fecha: ${new Date().toLocaleDateString()}`, 195, 26, { align: 'right' });
      doc.setDrawColor(200); doc.line(14, 40, 196, 40);

      const listaRaw = generarReporteMateriales(activeProject, boveda);
      const materialesSoloRaw = listaRaw.filter(m => m.categoria !== 'Mano de Obra');
      const materialesAgrupados = agruparMateriales(materialesSoloRaw);
      const manoDeObraLista = activeProject.manoDeObra || [];
      
      const tableData = materialesAgrupados.map(m => [ m.categoria || 'General', m.nombre, `${m.cantidad.toLocaleString()} ${m.unidad}`, `$${m.costo.toLocaleString()}` ]);
      autoTable(doc, { startY: 45, head: [['Categoría', 'Ítem', 'Total Cantidad', 'Costo Total']], body: tableData, theme: 'striped', headStyles: { fillColor: [41, 128, 185] } });

      let finalY = (doc as any).lastAutoTable.finalY + 10;
      let totalMO = 0;
      let moData = [];
      let usarTipo = tipo;
      if (tipo === 'interno' && !manoDeObraLista.some(m => m.tipoPago === 'Hora')) { usarTipo = 'cliente'; }

      if (usarTipo === 'interno') {
          doc.text("Detalle Mano de Obra", 14, finalY);
          moData = manoDeObraLista.map(m => { totalMO += m.total; return [m.rol, m.tipoPago === 'Hora' ? `${m.cantidad} hrs` : 'Global', `$${m.total.toLocaleString()}`]; });
          autoTable(doc, { startY: finalY + 5, head: [['Personal', 'Dedicación', 'Pago']], body: moData, theme: 'grid', headStyles: { fillColor: [211, 84, 0] } });
      } else {
          doc.text("Mano de Obra", 14, finalY);
          totalMO = manoDeObraLista.reduce((acc, m) => acc + m.total, 0);
          autoTable(doc, { startY: finalY + 5, head: [['Descripción', 'Total']], body: [['Servicios de Construcción', `$${totalMO.toLocaleString()}`]], theme: 'plain' });
      }
      const totalMat = materialesAgrupados.reduce((acc: number, m: any) => acc + m.costo, 0);
      const granTotal = totalMat + totalMO;
      finalY = (doc as any).lastAutoTable.finalY + 15;
      
      doc.setFontSize(14); doc.setFont("helvetica", "bold");
      doc.text(`TOTAL MATERIALES: $${totalMat.toLocaleString()}`, 14, finalY); doc.text(`TOTAL MANO DE OBRA: $${totalMO.toLocaleString()}`, 14, finalY + 8);
      doc.setTextColor(0, 150, 0); doc.text(`TOTAL PROYECTO: $${granTotal.toLocaleString()}`, 14, finalY + 20);
      doc.setFontSize(8); doc.setTextColor(150); doc.text("Sistema SERC", 105, 285, { align: 'center' });
      doc.save(`Cotizacion_${activeProject.nombre}.pdf`); setModalOpen(null);
  };

  // --- LÓGICA DIBUJO ---
  const getCoords = (e: React.MouseEvent) => {
    const rawX = e.nativeEvent.offsetX - MARGEN; const rawY = e.nativeEvent.offsetY - MARGEN;
    const SNAP = 10;
    let x = Math.round(rawX / SNAP) * SNAP; let y = Math.round(rawY / SNAP) * SNAP;
    if (x < 0) x = 0; if (y < 0) y = 0;
    return { x, y };
  };

  const calcularPuntoFinal = (inicio: Punto, actual: Punto) => {
    if (!modoOrtogonal || herramienta === 'Habitacion') return actual;
    const dx = Math.abs(actual.x - inicio.x); const dy = Math.abs(actual.y - inicio.y);
    return dx > dy ? { x: actual.x, y: inicio.y } : { x: inicio.x, y: actual.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => { if(activeProject) setMousePos(getCoords(e)); };
  const handleClickCanvas = (e: React.MouseEvent) => {
    if (!activeProject) return;
    if (herramienta === 'Cursor') { if (e.target === svgRef.current) setSeleccion(null); return; }
    
    const clickPos = getCoords(e);
    if (herramienta === 'Pilar') {
      setActiveProject({...activeProject, pilares: [...activeProject.pilares, { id:Date.now(), tipo:'Pilar', nombre:nombrePilar, configId:selPilarId, p:clickPos, ancho:20, largo:20, precioAplicado:0 }]});
    } else {
      if (!puntoTemp) { setPuntoTemp(clickPos); } 
      else {
        const pFinal = calcularPuntoFinal(puntoTemp, clickPos);
        const dist = Math.hypot(pFinal.x-puntoTemp.x, pFinal.y-puntoTemp.y);
        if (dist > 5) {
          const longitudMetros = parseFloat((dist/ESCALA).toFixed(2));
          if(herramienta==='Habitacion') {
            const area = parseFloat(((Math.abs(pFinal.x-puntoTemp.x)/ESCALA)*(Math.abs(pFinal.y-puntoTemp.y)/ESCALA)).toFixed(2));
            const configFinal = { ...pisoConfig };
            if (tipoPisoUI === 'Estructural') { configFinal.tipoSuperficie = 'Planchas'; if (!configFinal.tipoSoporte.includes('Vigas')) configFinal.tipoSoporte = 'Vigas Fierro'; } 
            else { configFinal.tipoSuperficie = 'Hormigon'; }
            setActiveProject({...activeProject, habitaciones:[...activeProject.habitaciones, { id: Date.now(), nombre: `Losa ${activeProject.habitaciones.length+1}`, p1:{x:Math.min(puntoTemp.x,pFinal.x),y:Math.min(puntoTemp.y,pFinal.y)}, p2:{x:Math.max(puntoTemp.x,pFinal.x),y:Math.max(puntoTemp.y,pFinal.y)}, area, config: configFinal }]});
          } else if (herramienta==='Cadena') {
             setActiveProject({...activeProject, elementos:[...activeProject.elementos, {id:Date.now(), tipo:'Cadena', configId:selCadenaId, subtipo:nombreCadena, p1:puntoTemp, p2:pFinal, longitud:longitudMetros, precioAplicado:0, altura: cadenaAltura }]});
          } else if (herramienta==='Muro') {
             const bloqueInfo = boveda.find(m => m.id === selBloqueId);
             const precioBloque = bloqueInfo ? bloqueInfo.precio : 0;
             setActiveProject({...activeProject, elementos:[...activeProject.elementos, {id:Date.now(), tipo:'Muro', configId:selBloqueId, p1:puntoTemp, p2:pFinal, longitud:longitudMetros, precioAplicado: precioBloque, altura:muroAltura, tieneEstuco:false }]});
          } else if (herramienta==='Tubería') {
             setActiveProject({...activeProject, elementos:[...activeProject.elementos, {id:Date.now(), tipo:'Tubería', subtipo:tuboTipo, configId:tuboId, largoTira:tuboLargo, p1:puntoTemp, p2:pFinal, longitud:longitudMetros, precioAplicado: 0 }]});
          }
        }
        setPuntoTemp(null); 
      }
    }
  };

  const borrarElemento = (e: React.MouseEvent, tipo: string, id: number) => {
    e.preventDefault(); e.stopPropagation();
    if(!activeProject) return;
    if(confirm('¿Borrar elemento?')) { 
        if(tipo==='pilar') setActiveProject({...activeProject, pilares: activeProject.pilares.filter(x=>x.id!==id)});
        if(tipo==='linea') setActiveProject({...activeProject, elementos: activeProject.elementos.filter(x=>x.id!==id)});
        if(tipo==='habitacion') setActiveProject({...activeProject, habitaciones: activeProject.habitaciones.filter(x=>x.id!==id)});
        if(tipo==='extra') setActiveProject({...activeProject, itemsAdicionales: activeProject.itemsAdicionales.filter(x=>x.id!==id)});
        if(tipo==='mo') setActiveProject({...activeProject, manoDeObra: (activeProject.manoDeObra || []).filter(x=>x.id!==id)});
        setSeleccion(null);
    }
  };

  const selectElement = (e: React.MouseEvent, tipo: string, id: number) => {
    if (herramienta !== 'Cursor') return;
    e.stopPropagation(); setSeleccion({tipo, id});
    if(tipo==='linea' && activeProject) {
        const el = activeProject.elementos.find(e=>e.id===id);
        if(el && el.tipo==='Muro') setWallConfig({...el});
    } else if (tipo==='habitacion' && activeProject) {
        const hab = activeProject.habitaciones.find(h=>h.id===id);
        if(hab) { setPisoConfig(hab.config); setTipoPisoUI(hab.config.tipoSuperficie === 'Hormigon' ? 'Hormigon' : 'Estructural'); }
    }
  };

  const updateMuro = () => {
    if(!activeProject || !seleccion || seleccion.tipo!=='linea') return;
    const nuevosElem = activeProject.elementos.map(e => e.id === seleccion.id ? { ...e, ...wallConfig } as ElementoLineal : e);
    setActiveProject({...activeProject, elementos: nuevosElem});
  };

  const agregarItemExtra = () => {
      if(!activeProject || !extraNombre || extraPrecio <= 0) return;
      const nuevo: ItemAdicional = { id: Date.now(), nombre: extraNombre, cantidad: extraCantidad, precioUnitario: extraPrecio, total: extraPrecio * extraCantidad };
      setActiveProject({...activeProject, itemsAdicionales: [...activeProject.itemsAdicionales, nuevo]});
      setExtraNombre(""); setExtraPrecio(0); setExtraCantidad(1);
  };

  const agregarManoObra = () => {
      if(!activeProject) return;
      let nuevaMO: ItemManoObra;
      if (modoManoObra === 'Global') {
          if (moGlobalMonto <= 0) return;
          nuevaMO = { id: Date.now(), rol: "Mano de Obra Global", tipoPago: 'Global', precio: moGlobalMonto, cantidad: 1, total: moGlobalMonto };
          setMoGlobalMonto(0); 
      } else {
          if (moPrecioUnitario <= 0) return;
          nuevaMO = { id: Date.now(), rol: moRol, tipoPago: 'Hora', precio: moPrecioUnitario, cantidad: moHoras, total: moPrecioUnitario * moHoras };
      }
      const listaActual = activeProject.manoDeObra || [];
      setActiveProject({...activeProject, manoDeObra: [...listaActual, nuevaMO]});
  };

  const reporte = generarReporteMateriales(activeProject || {id:0, nombre:'', cliente:'', estado:'', elementos:[], pilares:[], habitaciones:[], itemsAdicionales:[], manoDeObra:[], presupuestoExtra:0}, boveda);
  const reporteAgrupado = agruparMateriales(reporte);
  // SUMA CORREGIDA DE MANO DE OBRA PARA EL DASHBOARD
  const totalManoObra = (activeProject?.manoDeObra || []).reduce((acc, m) => acc + m.total, 0);
  const totalPresupuesto = reporteAgrupado.reduce((acc: number, item: any) => acc + item.costo, 0) + totalManoObra;

  const renderRulers = () => {
    const ticks = [];
    for (let i=0; i<=50; i++) { 
      ticks.push(<g key={'x'+i} transform={`translate(${i*ESCALA + MARGEN}, ${MARGEN})`}><line y2="-5" stroke="#64748b" strokeWidth="1"/><text y="-8" fontSize="10" textAnchor="middle" fill="#475569">{i}m</text></g>);
      ticks.push(<g key={'y'+i} transform={`translate(${MARGEN}, ${i*ESCALA + MARGEN})`}><line x2="-5" stroke="#64748b" strokeWidth="1"/><text x="-8" y="4" fontSize="10" textAnchor="end" fill="#475569">{i}m</text></g>);
    }
    return <g>{ticks}</g>; 
  };
  const renderGhostLine = () => { if (!puntoTemp || !mousePos) return null; const finalPos = calcularPuntoFinal(puntoTemp, mousePos); const dist = Math.hypot(finalPos.x - puntoTemp.x, finalPos.y - puntoTemp.y); return (<g pointerEvents="none"><circle cx={puntoTemp.x} cy={puntoTemp.y} r="4" fill="blue" /><line x1={puntoTemp.x} y1={puntoTemp.y} x2={finalPos.x} y2={finalPos.y} stroke="red" strokeDasharray="4" strokeWidth="2" /><text x={finalPos.x + 10} y={finalPos.y - 10} fill="red" fontSize="12" fontWeight="bold">{(dist/ESCALA).toFixed(2)}m</text></g>); };

  return (
    <div className="flex h-screen text-gray-800 bg-gray-100 font-sans">
      {modalOpen && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-lg shadow-2xl w-full max-w-md overflow-hidden animate-fade-in">
                  {(modalOpen === 'crear' || modalOpen === 'editar') && (
                      <div className="p-6">
                          <h3 className="text-xl font-bold mb-4 text-slate-800">{modalOpen === 'crear' ? '🚀 Nuevo Proyecto' : '✏️ Editar Nombre'}</h3>
                          <label className="block text-sm text-slate-500 mb-2">Nombre del Proyecto:</label>
                          {/* FIX: INPUT SIN AUTOFOCUS Y SIN TRABAS */}
                          <input type="text" className="w-full border p-3 rounded-lg mb-6 text-lg" value={tempInput} onChange={e => setTempInput(e.target.value)} placeholder="Escribe el nombre..." />
                          <div className="flex justify-end gap-3"><button onClick={() => setModalOpen(null)} className="px-4 py-2 text-slate-500 hover:bg-slate-100 rounded">Cancelar</button><button onClick={modalOpen === 'crear' ? confirmarCrear : confirmarEditar} className="px-6 py-2 bg-blue-600 text-white font-bold rounded hover:bg-blue-500">Guardar</button></div>
                      </div>
                  )}
                  {modalOpen === 'borrar' && (
                      <div className="p-6 text-center">
                          <div className="text-5xl mb-4">🗑️</div><h3 className="text-xl font-bold mb-2 text-red-600">¿Eliminar Proyecto?</h3><p className="text-slate-500 mb-6">Esta acción borrará todos los planos y cálculos. No se puede deshacer.</p>
                          <div className="flex justify-center gap-4"><button onClick={() => setModalOpen(null)} className="px-4 py-2 border rounded hover:bg-gray-50">Cancelar</button><button onClick={confirmarBorrar} className="px-6 py-2 bg-red-600 text-white font-bold rounded hover:bg-red-500">Sí, Borrar</button></div>
                      </div>
                  )}
                   {modalOpen === 'pdf' && (
                       <div className="p-6 text-center">
                           <h3 className="text-xl font-bold mb-4 text-slate-800">Exportar Cotización PDF</h3><p className="text-sm text-slate-500 mb-6">Selecciona el formato:</p>
                           <div className="space-y-3"><button onClick={()=>generarPDF('cliente')} className="w-full bg-blue-600 text-white py-3 rounded font-bold hover:bg-blue-500 shadow">👤 Formato Cliente (Solo Total)</button><button onClick={()=>generarPDF('interno')} className="w-full bg-orange-600 text-white py-3 rounded font-bold hover:bg-orange-500 shadow">👷 Formato Interno (Detallado)</button></div>
                           <button onClick={()=>setModalOpen(null)} className="mt-6 text-slate-400 text-sm hover:text-slate-600">Cancelar</button>
                       </div>
                   )}
              </div>
          </div>
      )}

      <aside className="w-80 bg-slate-900 text-white p-4 flex flex-col gap-4 shadow-xl z-10 overflow-y-auto">
        <h2 className="text-xl font-bold text-center">C-RC <span className="text-blue-400">V1.3</span></h2>
        {!activeProject ? (
            <div className="space-y-2">
                <button onClick={()=>setActiveView('obras')} className={`w-full text-left px-4 py-2 rounded ${activeView==='obras'?'bg-blue-600':''}`}>📂 Mis Obras</button>
                <button onClick={()=>setActiveView('bodega')} className={`w-full text-left px-4 py-2 rounded ${activeView==='bodega'?'bg-blue-600':''}`}>📦 Bóveda</button>
                <button onClick={()=>setActiveView('finanzas')} className={`w-full text-left px-4 py-2 rounded ${activeView==='finanzas'?'bg-blue-600':''}`}>💰 Finanzas</button>
                <button onClick={()=>setActiveView('resumen')} className={`w-full text-left px-4 py-2 rounded ${activeView==='resumen'?'bg-blue-600':''}`}>📊 Resumen</button>
                <button onClick={onLogout} className="text-red-400 text-sm mt-8 block hover:text-red-300">Cerrar Sesión</button>
            </div>
        ) : (
            <div className="space-y-4 flex-1">
                <div className="flex justify-between items-center"><button onClick={()=>setActiveProject(null)} className="text-sm text-blue-300 hover:text-blue-200">← Volver</button><button onClick={() => abrirModalBorrar()} className="text-[10px] bg-red-900 text-red-200 px-2 py-1 rounded hover:bg-red-800">Borrar</button></div>
                <div className="bg-slate-800 p-3 rounded border border-slate-700">
                    <label className="flex items-center justify-between text-sm mb-3 text-slate-300 font-medium"><span>🧲 Modo Recto</span><input type="checkbox" className="accent-blue-500 w-4 h-4" checked={modoOrtogonal} onChange={e=>setModoOrtogonal(e.target.checked)} /></label>
                    <div className="grid grid-cols-2 gap-2">
                        <button onClick={()=>setHerramienta('Cursor')} className={`p-2 text-xs font-bold rounded ${herramienta==='Cursor'?'bg-yellow-500 text-black':'bg-slate-700'}`}>👆 Editar</button>
                        <button onClick={()=>setHerramienta('Muro')} className={`p-2 text-xs font-bold rounded ${herramienta==='Muro'?'bg-blue-600':'bg-slate-700'}`}>🧱 Muro</button>
                        <button onClick={()=>setHerramienta('Pilar')} className={`p-2 text-xs font-bold rounded ${herramienta==='Pilar'?'bg-blue-600':'bg-slate-700'}`}>🏛️ Pilar</button>
                        <button onClick={()=>setHerramienta('Cadena')} className={`p-2 text-xs font-bold rounded ${herramienta==='Cadena'?'bg-blue-600':'bg-slate-700'}`}>🔗 Cadena</button>
                        <button onClick={()=>setHerramienta('Habitacion')} className={`p-2 text-xs font-bold rounded ${herramienta==='Habitacion'?'bg-blue-600':'bg-slate-700'}`}>🏠 Piso</button>
                        <button onClick={()=>setHerramienta('Tubería')} className={`p-2 text-xs font-bold rounded ${herramienta==='Tubería'?'bg-cyan-500 text-white':'bg-slate-700'}`}>🔧 Tubería</button>
                    </div>
                </div>

                {/* --- INPUTS BLINDADOS: SIN CERO INVISIBLE Y CON AUTO-SELECCIÓN --- */}
                {herramienta==='Muro' && (<div className="bg-slate-800 p-3 rounded text-sm space-y-2 border border-slate-700"><label className="text-slate-400 text-xs block">Bloque</label><select className="w-full bg-slate-900 p-1 rounded" value={selBloqueId} onChange={e=>setSelBloqueId(Number(e.target.value))}><option value={0}>Seleccionar...</option>{boveda.filter(m=>m.categoria==='Bloque').map(m=><option key={m.id} value={m.id}>{m.nombre}</option>)}</select><label className="text-slate-400 text-xs block">Altura (m)</label><input type="number" className="w-full bg-slate-900 p-1 rounded" value={muroAltura} onChange={e=>setMuroAltura(Number(e.target.value))} onFocus={e=>e.target.select()} step="0.1" /></div>)}
                {herramienta==='Pilar' && (<div className="bg-slate-800 p-3 rounded text-sm space-y-2 border border-slate-700"><label className="text-slate-400 text-xs block">Nombre</label><input className="w-full bg-slate-900 p-1 rounded" value={nombrePilar} onChange={e=>setNombrePilar(e.target.value)} /><label className="text-slate-400 text-xs block">Armadura</label><select className="w-full bg-slate-900 p-1 rounded" value={selPilarId} onChange={e=>setSelPilarId(Number(e.target.value))}><option value={0}>Seleccionar...</option>{boveda.filter(m=>m.categoria==='Pilar'||m.categoria==='Fierro').map(m=><option key={m.id} value={m.id}>{m.nombre}</option>)}</select></div>)}
                {herramienta==='Cadena' && (<div className="bg-slate-800 p-3 rounded text-sm space-y-2 border border-slate-700"><label className="text-slate-400 text-xs block">Nombre</label><input className="w-full bg-slate-900 p-1 rounded" value={nombreCadena} onChange={e=>setNombreCadena(e.target.value)} /><label className="text-slate-400 text-xs block">Armadura</label><select className="w-full bg-slate-900 p-1 rounded" value={selCadenaId} onChange={e=>setSelCadenaId(Number(e.target.value))}><option value={0}>Seleccionar...</option>{boveda.filter(m=>m.categoria==='Cadena'||m.categoria==='Fierro').map(m=><option key={m.id} value={m.id}>{m.nombre}</option>)}</select><label className="text-slate-400 text-xs block">Alto (cm)</label><input type="number" className="w-full bg-slate-900 p-1 rounded" value={cadenaAltura} onChange={e=>setCadenaAltura(Number(e.target.value))} onFocus={e=>e.target.select()} /></div>)}
                {herramienta === 'Habitacion' && ( <div className="bg-green-900/20 p-3 rounded border border-green-700 space-y-3 text-xs"><h3 className="font-bold text-green-300">Configuración Piso</h3><div className="flex gap-1 border-b border-green-700 pb-2"><button onClick={()=>setTipoPisoUI('Hormigon')} className={`flex-1 py-1 rounded ${tipoPisoUI==='Hormigon'?'bg-green-600 text-white':'text-green-300'}`}>Hormigón</button><button onClick={()=>setTipoPisoUI('Estructural')} className={`flex-1 py-1 rounded ${tipoPisoUI==='Estructural'?'bg-yellow-600 text-white':'text-yellow-500'}`}>Liviano</button></div>{tipoPisoUI === 'Hormigon' && (<div className="space-y-2"><label className="text-slate-400 block">Formato Árido</label><div className="flex gap-1 mb-2"><button onClick={()=>setPisoConfig({...pisoConfig, formatoArido:'Granel'})} className={`flex-1 py-1 rounded border ${pisoConfig.formatoArido==='Granel'?'bg-green-700 border-green-500':'bg-slate-800 border-slate-600'}`}>Granel</button><button onClick={()=>setPisoConfig({...pisoConfig, formatoArido:'Saco'})} className={`flex-1 py-1 rounded border ${pisoConfig.formatoArido==='Saco'?'bg-green-700 border-green-500':'bg-slate-800 border-slate-600'}`}>Sacos</button></div><label className="text-slate-400 block">Refuerzo</label><div className="flex gap-1 mb-1"><button onClick={()=>setPisoConfig({...pisoConfig, tipoRefuerzo:'Malla'})} className={`flex-1 py-1 rounded border ${pisoConfig.tipoRefuerzo==='Malla'?'bg-blue-600 border-blue-400':'bg-slate-800'}`}>Malla</button><button onClick={()=>setPisoConfig({...pisoConfig, tipoRefuerzo:'Fierro'})} className={`flex-1 py-1 rounded border ${pisoConfig.tipoRefuerzo==='Fierro'?'bg-blue-600 border-blue-400':'bg-slate-800'}`}>Fierro</button></div><select className="w-full bg-slate-900 p-1 mb-1" value={pisoConfig.idRefuerzo || 0} onChange={e=>setPisoConfig({...pisoConfig, idRefuerzo:Number(e.target.value)})}>{boveda.filter(m=>(pisoConfig.tipoRefuerzo==='Malla' ? (m.categoria==='Malla'||m.nombre.toLowerCase().includes('malla')) : (m.categoria==='Fierro' && !m.nombre.toLowerCase().includes('malla')))).map(m=><option key={m.id} value={m.id}>{m.nombre}</option>)}</select>{pisoConfig.tipoRefuerzo === 'Malla' && (<div><label className="text-[10px] text-blue-300 block mt-1 font-bold">Cantidad a Comprar (Un)</label><input type="number" placeholder="Ej: 5" className="w-full bg-slate-900 p-1 border border-blue-600 rounded" value={pisoConfig.cantidadMallas || 0} onChange={e=>setPisoConfig({...pisoConfig, cantidadMallas:Number(e.target.value)})} onFocus={e=>e.target.select()} /></div>)}{pisoConfig.tipoRefuerzo === 'Fierro' && (<div className="flex gap-1"><div><label>Sep.(cm)</label><input type="number" className="w-full bg-slate-900 p-1" value={pisoConfig.separacionFierro} onChange={e=>setPisoConfig({...pisoConfig, separacionFierro:Number(e.target.value)})} onFocus={e=>e.target.select()} /></div><div><label>Arcos(%)</label><input type="number" className="w-full bg-slate-900 p-1" value={pisoConfig.extraFierro} onChange={e=>setPisoConfig({...pisoConfig, extraFierro:Number(e.target.value)})} onFocus={e=>e.target.select()} /></div></div>)}</div>)}{tipoPisoUI === 'Estructural' && (<div className="space-y-2"><label className="text-[10px] text-yellow-500 block">Estructura</label><select className="w-full bg-slate-900 text-xs p-1" value={pisoConfig.materialSoporteId} onChange={e=>setPisoConfig({...pisoConfig, materialSoporteId:Number(e.target.value), tipoSoporte:'Vigas Fierro'})}><option value={0}>Seleccionar Perfil/Viga...</option>{boveda.filter(m => m.categoria==='Perfiles' || m.categoria==='Fierro' || m.categoria==='Madera').map(m=><option key={m.id} value={m.id}>{m.nombre}</option>)}</select><label className="text-[10px] text-yellow-500 block">Cubierta</label><select className="w-full bg-slate-900 text-xs p-1" value={pisoConfig.materialSuperficieId} onChange={e=>setPisoConfig({...pisoConfig, materialSuperficieId:Number(e.target.value), tipoSuperficie:'Planchas'})}><option value={0}>Seleccionar Plancha...</option>{boveda.filter(m => m.categoria==='Planchas' || m.categoria==='Madera').map(m=><option key={m.id} value={m.id}>{m.nombre}</option>)}</select></div>)}</div>)}
                {herramienta === 'Tubería' && (
                    <div className="bg-cyan-900/30 p-3 rounded border border-cyan-500 space-y-3 text-xs">
                        <h3 className="font-bold text-cyan-300">Configuración Tubería</h3>
                        <label className="text-slate-400 block">Tipo Instalación</label>
                        <select className="w-full bg-slate-900 p-1 rounded" value={tuboTipo} onChange={e=>setTuboTipo(e.target.value)}><option value="Electrica">Eléctrica (PVC)</option><option value="Agua">Agua (Cobre)</option><option value="Alcantarillado">Alcantarillado</option><option value="Gas">Gas</option><option value="Termofusion">Termofusión (PPR)</option></select>
                        <label className="text-slate-400 block">Largo Tira</label>
                        <div className="flex gap-1"><button onClick={()=>setTuboLargo(3)} className={`flex-1 py-1 rounded border ${tuboLargo===3?'bg-cyan-700 border-cyan-500':'bg-slate-800 border-slate-600'}`}>3 Metros</button><button onClick={()=>setTuboLargo(6)} className={`flex-1 py-1 rounded border ${tuboLargo===6?'bg-cyan-700 border-cyan-500':'bg-slate-800 border-slate-600'}`}>6 Metros</button></div>
                        <label className="text-slate-400 block">Material Específico</label>
                        <select className="w-full bg-slate-900 p-1 rounded" value={tuboId} onChange={e=>setTuboId(Number(e.target.value))}><option value={0}>Seleccionar del Inventario...</option>{boveda.filter(m => m.categoria === 'Tuberia' || m.categoria === 'Otro').map(m => (<option key={m.id} value={m.id}>{m.nombre} (${m.precio})</option>))}</select>
                    </div>
                )}
                {seleccion?.tipo === 'linea' && wallConfig.tipo === 'Muro' && ( <div className="bg-blue-900/30 p-2 rounded border border-blue-500"><h3 className="text-xs font-bold text-blue-200 uppercase mb-2">Acabados</h3><div className="space-y-1"><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={wallConfig.tieneEstuco||false} onChange={e=>setWallConfig({...wallConfig, tieneEstuco:e.target.checked})} />Estuco</label><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={wallConfig.tienePintura||false} onChange={e=>setWallConfig({...wallConfig, tienePintura:e.target.checked})} />Pintura</label></div><button onClick={updateMuro} className="w-full bg-blue-600 text-xs mt-2 py-1 rounded hover:bg-blue-500">Aplicar</button><button onClick={(e)=>borrarElemento(e,'linea',seleccion.id)} className="w-full bg-red-600 text-xs mt-1 py-1 rounded hover:bg-red-500">Borrar</button></div>)}
                <div className="border-t border-slate-700 pt-2"><details className="group"><summary className="text-xs font-bold text-yellow-400 cursor-pointer list-none flex justify-between"><span>📦 Extras / Medida</span><span className="group-open:rotate-90 transition">▶</span></summary><div className="mt-2 space-y-2 bg-slate-800 p-2 rounded"><input placeholder="Ej: Ventana Aluminio" className="w-full bg-slate-900 text-xs p-1 rounded" value={extraNombre} onChange={e=>setExtraNombre(e.target.value)} /><div className="flex gap-1"><input type="number" placeholder="$ Precio" className="w-1/2 bg-slate-900 text-xs p-1 rounded" value={extraPrecio} onChange={e=>setExtraPrecio(Number(e.target.value))} onFocus={e=>e.target.select()} /><input type="number" placeholder="Cant." className="w-1/4 bg-slate-900 text-xs p-1 rounded" value={extraCantidad} onChange={e=>setExtraCantidad(Number(e.target.value))} onFocus={e=>e.target.select()} /><button onClick={agregarItemExtra} className="w-1/4 bg-yellow-600 text-xs font-bold rounded">+</button></div><div className="max-h-20 overflow-y-auto">{activeProject.itemsAdicionales.map(i => (<div key={i.id} className="flex justify-between text-[10px] border-b border-slate-700 py-1"><span>{i.cantidad}x {i.nombre}</span><div className="flex gap-1"><span>${i.total.toLocaleString()}</span><button onClick={(e)=>borrarElemento(e,'extra',i.id)} className="text-red-400 font-bold">x</button></div></div>))}</div></div></details></div>
                <div className="border-t border-slate-700 pt-2"><details className="group"><summary className="text-xs font-bold text-orange-400 cursor-pointer list-none flex justify-between"><span>👷 Mano de Obra</span><span className="group-open:rotate-90 transition">▶</span></summary><div className="mt-2 space-y-2 bg-slate-800 p-2 rounded"><div className="flex gap-1 border-b border-orange-700 pb-2 mb-2"><button onClick={()=>setModoManoObra('Global')} className={`flex-1 text-[10px] py-1 rounded ${modoManoObra==='Global'?'bg-orange-600 text-white font-bold':'text-orange-400 bg-slate-700'}`}>💰 Global</button><button onClick={()=>setModoManoObra('Desglosada')} className={`flex-1 text-[10px] py-1 rounded ${modoManoObra==='Desglosada'?'bg-orange-600 text-white font-bold':'text-orange-400 bg-slate-700'}`}>👷 x Persona</button></div>{modoManoObra === 'Global' && (<div className="flex gap-1"><input type="number" placeholder="$ Total Mano de Obra" className="w-3/4 bg-slate-900 text-xs p-1 rounded" value={moGlobalMonto} onChange={e=>setMoGlobalMonto(Number(e.target.value))} onFocus={e=>e.target.select()} /><button onClick={agregarManoObra} className="w-1/4 bg-orange-600 text-xs font-bold rounded">Add</button></div>)}{modoManoObra === 'Desglosada' && (<div className="space-y-1"><input list="roles-list" className="w-full bg-slate-900 text-xs p-1 rounded" placeholder="Rol / Nombre" value={moRol} onChange={e=>setMoRol(e.target.value)} /><datalist id="roles-list">{ROLES_TRABAJO.map(r=><option key={r} value={r} />)}</datalist><div className="flex gap-1"><input type="number" placeholder="$ Valor" className="w-1/2 bg-slate-900 text-xs p-1 rounded" value={moPrecioUnitario} onChange={e=>setMoPrecioUnitario(Number(e.target.value))} onFocus={e=>e.target.select()} /><input type="number" placeholder="Cant." className="w-1/4 bg-slate-900 text-xs p-1 rounded" value={moHoras} onChange={e=>setMoHoras(Number(e.target.value))} onFocus={e=>e.target.select()} /><button onClick={agregarManoObra} className="w-1/4 bg-orange-600 text-xs font-bold rounded">+</button></div></div>)}<div className="max-h-20 overflow-y-auto mt-2">{(activeProject.manoDeObra || []).map(m => (<div key={m.id} className="flex justify-between text-[10px] border-b border-slate-700 py-1"><span>{m.rol} {m.tipoPago==='Hora' ? `(${m.cantidad})` : ''}</span><div className="flex gap-1"><span>${m.total.toLocaleString()}</span><button onClick={(e)=>borrarElemento(e,'mo',m.id)} className="text-red-400 font-bold">x</button></div></div>))}</div></div></details></div>
                
                {/* TOTAL CON SUMA DE MANO DE OBRA INCLUIDA */}
                <div className="mt-4 bg-slate-900 p-3 rounded border border-slate-600"><div className="flex justify-between font-bold text-green-400 text-sm"><span>TOTAL:</span><span>${totalPresupuesto.toLocaleString()}</span></div><button onClick={()=>setMostrarDesglose(true)} className="w-full bg-slate-700 text-xs mt-2 py-1.5 rounded hover:bg-slate-600">📋 Ver Materiales</button><button onClick={()=>setModalOpen('pdf')} className="w-full bg-red-600 text-xs mt-2 py-1.5 rounded hover:bg-red-500 font-bold text-white">🖨️ Exportar PDF</button></div>
                <button onClick={()=>{setObras(obras.map(o => o.id === activeProject.id ? activeProject : o)); alert('Guardado')}} className="w-full bg-blue-600 py-2 rounded font-bold hover:bg-blue-500 mt-2">Guardar Proyecto</button>
            </div>
        )}
      </aside>

      <main className="flex-1 relative overflow-auto bg-gray-200" onMouseMove={handleMouseMove}>
        {!activeProject && activeView === 'bodega' && <Boveda materiales={boveda} setMateriales={setBoveda} />}
        {!activeProject && activeView === 'finanzas' && <Finanzas finanzas={finanzas} setFinanzas={setFinanzas} obras={obras} boveda={boveda} />}
        {!activeProject && activeView === 'resumen' && <Resumen obras={obras} finanzas={finanzas} boveda={boveda} />}
        {!activeProject && activeView === 'obras' && (
            <div className="p-10">
                <h1 className="text-3xl font-bold mb-6 text-slate-800">Mis Proyectos</h1>
                <button onClick={abrirModalCrear} className="bg-blue-600 text-white px-6 py-3 rounded-lg shadow hover:bg-blue-500 font-bold mb-8">+ Crear Nuevo</button>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{obras.map(o=>(<div key={o.id} onClick={()=>setActiveProject(o)} className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md cursor-pointer border border-slate-200 hover:border-blue-400 transition flex justify-between items-center group"><div><h3 className="font-bold text-lg text-slate-700">{o.nombre}</h3><p className="text-slate-400 text-sm">Estado: {o.estado}</p></div><div className="flex gap-2 opacity-0 group-hover:opacity-100 transition"><button onClick={(e)=>abrirModalEditar(e, o)} className="text-slate-400 hover:text-blue-500 p-2">✏️</button><button onClick={(e)=>{ e.stopPropagation(); abrirModalBorrar(o.id); }} className="text-red-300 hover:text-red-500 p-2 font-bold">🗑</button></div></div>))}</div>
            </div>
        )}
        {activeProject && (
          <svg ref={svgRef} onClick={handleClickCanvas} width="3000" height="3000" className={`cursor-crosshair block`} style={{ backgroundColor: '#f8fafc', backgroundImage: 'radial-gradient(#94a3b8 1.5px, transparent 1.5px)', backgroundSize: `${ESCALA}px ${ESCALA}px`, backgroundPosition: `${MARGEN}px ${MARGEN}px` }}>
            <g transform={`translate(${MARGEN},${MARGEN})`}>
              {renderRulers()}
              {activeProject.habitaciones.map(h => (<g key={h.id} onClick={(e)=>{if(herramienta==='Cursor'){e.stopPropagation();setSeleccion({tipo:'habitacion',id:h.id});}}} onContextMenu={(e)=>borrarElemento(e,'habitacion',h.id)} style={{pointerEvents: herramienta === 'Cursor' ? 'auto' : 'none'}}><rect x={h.p1.x} y={h.p1.y} width={Math.abs(h.p2.x-h.p1.x)} height={Math.abs(h.p2.y-h.p1.y)} fill={seleccion?.id===h.id?'#bbf7d0':'#e2e8f0'} stroke="#22c55e" strokeWidth="2" opacity="0.6"/><text x={h.p1.x+5} y={h.p1.y+20} fontSize="12" fontWeight="bold" fill="#166534">{h.nombre}</text></g>))}
              {activeProject.elementos.map(el=>(<g key={el.id} onClick={(e)=>{if(herramienta==='Cursor'){e.stopPropagation(); setSeleccion({tipo:'linea',id:el.id})}}} onContextMenu={(e)=>borrarElemento(e,'linea',el.id)} style={{pointerEvents: herramienta === 'Cursor' ? 'auto' : 'none'}}><line x1={el.p1.x} y1={el.p1.y} x2={el.p2.x} y2={el.p2.y} stroke={seleccion?.id===el.id ? 'red' : (el.tipo==='Cadena'?'orange':(el.tipo==='Tubería' ? COLOR_TUBERIA[el.subtipo || 'Electrica'] || '#000' : '#334155'))} strokeWidth={el.tipo==='Cadena'? 8 : (el.tipo==='Tubería' ? 3 : 6)} strokeLinecap="round" /></g>))}
              {activeProject.pilares.map(p=>(<rect key={p.id} x={p.p.x-10} y={p.p.y-10} width="20" height="20" fill={seleccion?.id===p.id?'red':'#0f172a'} onClick={(e)=>{if(herramienta==='Cursor'){e.stopPropagation(); setSeleccion({tipo:'pilar',id:p.id})}}} onContextMenu={(e)=>borrarElemento(e,'pilar',p.id)} style={{pointerEvents: herramienta === 'Cursor' ? 'auto' : 'none'}}/>))}
              {renderGhostLine()}
            </g>
          </svg>
        )}
        {mostrarDesglose && (<div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"><div className="bg-white rounded-lg shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in"><div className="bg-slate-900 p-4 flex justify-between items-center text-white"><h3 className="font-bold">Desglose de Materiales</h3><button onClick={()=>setMostrarDesglose(false)} className="text-gray-300 hover:text-white">✕</button></div><div className="p-6 max-h-[70vh] overflow-y-auto"><table className="w-full text-sm"><thead className="bg-slate-100 text-slate-600 font-bold uppercase text-xs"><tr><th className="p-3 text-left">Categoría</th><th className="p-3 text-left">Item</th><th className="p-3 text-center">Cant.</th><th className="p-3 text-right">Costo</th></tr></thead><tbody className="divide-y divide-gray-100">{reporteAgrupado.map((item: any, i: number) => (<tr key={i} className="hover:bg-slate-50"><td className="p-3 text-xs font-bold text-slate-400 uppercase">{item.categoria || 'Gral'}</td><td className="p-3 font-medium text-slate-700">{item.nombre}</td><td className="p-3 text-center text-slate-500">{item.cantidad.toLocaleString()} {item.unidad}</td><td className="p-3 text-right text-green-600 font-mono">${item.costo.toLocaleString()}</td></tr>))}</tbody><tfoot className="bg-slate-50 font-bold text-lg border-t-2 border-slate-200"><tr><td colSpan={3} className="p-4 text-right text-slate-600">TOTAL PROYECTO:</td><td className="p-4 text-right text-green-600">${totalPresupuesto.toLocaleString()}</td></tr></tfoot></table></div></div></div>)}
      </main>
    </div>
  );
}