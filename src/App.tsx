import { useState } from 'react';
import Dashboard from './components/Dashboard';
import Login from './components/Login';

function App() {
  // Estado para guardar quién entró. Si es null, mostramos Login.
  const [usuario, setUsuario] = useState<string | null>(null);

  // Si NO hay usuario, mostramos la pantalla de Login
  if (!usuario) {
    return (
      <Login 
        onLogin={(nombreUsuario) => {
          // Esta función se ejecuta cuando el Login valida correctamente
          console.log("¡Login Exitoso! Entrando como:", nombreUsuario);
          setUsuario(nombreUsuario); 
        }} 
      />
    );
  }

  // Si HAY usuario, mostramos el Dashboard
  return (
    <Dashboard onLogout={() => setUsuario(null)} />
  );
}

export default App;