const { app, BrowserWindow } = require('electron')
const { spawn } = require('child_process')
const path = require('path')

let mainWindow
let nextServer

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  })

  // Inicia o servidor Next.js
  nextServer = spawn('npm', ['run', 'dev'], {
    cwd: path.join(__dirname, '..'),
    shell: true
  })

  // Aguarda o servidor iniciar e carrega a página
  setTimeout(() => {
    mainWindow.loadURL('http://localhost:3000')
  }, 3000)
}

app.whenReady().then(createWindow)

app.on('before-quit', () => {
  if (nextServer) {
    nextServer.kill()
  }
})