import { app, BrowserWindow } from 'electron';
import path from 'path';

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  // LÓGICA INTELIGENTE PARA EL ICONO
  // Si está empaquetado (.exe), busca en ../dist/logo.png
  // Si es desarrollo, busca en ../public/logo.png
  const iconPath = app.isPackaged 
    ? path.join(__dirname, '../dist/logo.png') 
    : path.join(__dirname, '../public/logo.png');

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    title: "Constructora RC Manager",
    icon: iconPath, // <--- Aquí usamos la ruta calculada
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  // Si estamos en modo desarrollo (npm run dev)
  if (!app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173');
  } 
  // Si es el .exe instalado
  else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});