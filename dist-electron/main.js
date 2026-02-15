"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const path_1 = __importDefault(require("path"));
let mainWindow = null;
function createWindow() {
    // LÓGICA INTELIGENTE PARA EL ICONO
    // Si está empaquetado (.exe), busca en ../dist/logo.png
    // Si es desarrollo, busca en ../public/logo.png
    const iconPath = electron_1.app.isPackaged
        ? path_1.default.join(__dirname, '../dist/logo.png')
        : path_1.default.join(__dirname, '../public/logo.png');
    mainWindow = new electron_1.BrowserWindow({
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
    if (!electron_1.app.isPackaged) {
        mainWindow.loadURL('http://localhost:5173');
    }
    // Si es el .exe instalado
    else {
        mainWindow.loadFile(path_1.default.join(__dirname, '../dist/index.html'));
    }
    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}
electron_1.app.whenReady().then(() => {
    createWindow();
    electron_1.app.on('activate', () => {
        if (electron_1.BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});
electron_1.app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        electron_1.app.quit();
    }
});
