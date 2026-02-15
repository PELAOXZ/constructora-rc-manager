import { useState } from 'react';

// Definimos que el componente recibe una función para avisar que entró
interface LoginProps {
  onLogin: (usuario: string) => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // 1. Leemos las claves secretas del archivo .env
    const adminUser = import.meta.env.VITE_ADMIN_USER;
    const adminEmail = import.meta.env.VITE_ADMIN_EMAIL;
    const adminPass = import.meta.env.VITE_ADMIN_PASS;

    const clientUser = import.meta.env.VITE_CLIENT_USER;
    const clientPass = import.meta.env.VITE_CLIENT_PASS;

    // 2. Validamos
    // Caso Admin: Puede entrar con su usuario "pelaoxz" O su correo
    const isAdmin = (usuario === adminUser || usuario === adminEmail) && password === adminPass;
    
    // Caso Cliente: Solo entra con "Sergio"
    const isClient = (usuario === clientUser) && password === clientPass;

    if (isAdmin) {
        onLogin('Josedev Admin'); // Avisamos a App.tsx que entró el jefe
    } else if (isClient) {
        onLogin('Sergio'); // Avisamos a App.tsx que entró el tío
    } else {
        setError('Usuario o contraseña incorrectos');
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-900">
      <div className="w-full max-w-md p-8 space-y-6 bg-white rounded-lg shadow-2xl border border-gray-200">
        
        {/* Encabezado con LOGO */}
        <div className="text-center">
          <img 
            src="logo.png" 
            alt="Logo SERC" 
            className="w-24 h-24 mx-auto mb-4 object-contain" 
          />
          <h1 className="text-3xl font-bold text-slate-800">Constructora-RC Manager</h1>
          <p className="mt-2 text-sm text-gray-500">Sistema de Estimación y Recursos</p>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-gray-700">Usuario o Correo</label>
            <input
              type="text" 
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              required
              className="w-full px-3 py-3 mt-1 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50"
              placeholder="Ej: Sergio"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700">Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full px-3 py-3 mt-1 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50"
              placeholder="••••••••"
            />
          </div>

          {error && (
              <div className="text-red-500 text-sm font-bold text-center bg-red-100 p-2 rounded animate-pulse">
                  {error}
              </div>
          )}

          <button
            type="submit"
            className="w-full px-4 py-3 font-bold text-white bg-slate-800 rounded-lg hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500 transition-colors shadow-lg"
          >
            Ingresar
          </button>
        </form>
        
        <div className="text-center text-xs text-gray-400 mt-4">
          © 2026 Josedev Systems v56
        </div>
      </div>
    </div>
  );
}