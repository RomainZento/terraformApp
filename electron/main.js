/* eslint-disable @typescript-eslint/no-require-imports */
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const fs = require('fs/promises');
const os = require('os');

const execAsync = promisify(exec);

let mainWindow;

function createWindow() {
    const isDev = !app.isPackaged;

    mainWindow = new BrowserWindow({
        width: 1200,
        height: 900,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        },
        titleBarStyle: 'hiddenInset',
        backgroundColor: '#0a0a0a',
        title: 'VentiForge VM Installer'
    });

    const url = isDev
        ? 'http://localhost:3000'
        : `file://${path.join(__dirname, '../out/index.html')}`;

    mainWindow.loadURL(url);

    if (isDev) {
        mainWindow.webContents.openDevTools();
    }
}

// --- IPC HANDLERS ---

ipcMain.handle('terraform:generate', async (event, data) => {
    const {
        projectId, region, zone, vmName: rawVmName, machineType, imageFamily, imageProject,
        sshUser, sshPublicKey, ipName: rawIpName, diskSize, diskType, allowHttp, allowHttps,
        serviceAccount, enableOsLogin, webAllowedIps, sshAllowedIps
    } = data;

    // Sanitize names for GCP (lowercase, no special chars)
    const vmName = (rawVmName || 'default').replace(/[^a-z0-9-]/gi, '-').toLowerCase().replace(/^-+|-+$/g, '');
    const ipName = (rawIpName || 'static-ip').replace(/[^a-z0-9-]/gi, '-').toLowerCase().replace(/^-+|-+$/g, '');

    const tags = [];
    const firewallRules = [];

    if (webAllowedIps && webAllowedIps.trim() !== '') {
        tags.push('web-whitelist-access');
        const ipList = webAllowedIps.split(',').map(ip => `"${ip.trim()}"`).join(', ');
        const ports = [];
        if (allowHttp) ports.push('"80"');
        if (allowHttps) ports.push('"443"');
        if (ports.length > 0) {
            firewallRules.push(`
resource "google_compute_firewall" "web_whitelist" {
  name    = "web-whitelist-${vmName}"
  network = "default"
  allow {
    protocol = "tcp"
    ports    = [${ports.join(', ')}]
  }
  target_tags = ["web-whitelist-access"]
  source_ranges = [${ipList}]
}`);
        }
    } else {
        if (allowHttp) tags.push('http-server');
        if (allowHttps) tags.push('https-server');
    }

    if (sshAllowedIps && sshAllowedIps.trim() !== '') {
        tags.push('ssh-whitelist-access');
        const ipList = sshAllowedIps.split(',').map(ip => `"${ip.trim()}"`).join(', ');
        firewallRules.push(`
resource "google_compute_firewall" "ssh_whitelist" {
  name    = "ssh-whitelist-${vmName}"
  network = "default"
  allow {
    protocol = "tcp"
    ports    = ["22"]
  }
  target_tags = ["ssh-whitelist-access"]
  source_ranges = [${ipList}]
}`);
    } else {
        tags.push('ssh-server');
    }

    let saBlock = '';
    if (serviceAccount && serviceAccount.toLowerCase() !== 'none') {
        const saEmail = serviceAccount === 'default' ? null : serviceAccount;
        saBlock = `
  service_account {
    email  = ${saEmail ? `"${saEmail}"` : "null"}
    scopes = ["cloud-platform"]
  }`;
    }

    const content = `provider "google" {
  project = "${projectId}"
  region  = "${region}"
  zone    = "${zone}"
}
resource "google_compute_address" "static_ip" {
  name = "${ipName}"
}
resource "google_compute_instance" "vm_instance" {
  name         = "${vmName}"
  machine_type = "${machineType}"
  zone         = "${zone}"
  tags         = ${JSON.stringify(tags)}
  boot_disk {
    initialize_params {
      image = "${imageProject}/${imageFamily}"
      size  = ${diskSize}
      type  = "${diskType}"
    }
  }
  network_interface {
    network = "default"
    access_config {
      nat_ip = google_compute_address.static_ip.address
    }
  }
  metadata = {
    ssh-keys = <<EOT\n${sshUser}:${sshPublicKey}\nEOT
    enable-oslogin = "${enableOsLogin ? 'TRUE' : 'FALSE'}"
  }
${saBlock}
}
${firewallRules.join('\n')}
output "instance_ip" {
  value = google_compute_address.static_ip.address
}
`;
    return { files: [{ name: 'main.tf', content }] };
});

ipcMain.handle('ssh:generate', async () => {
    const tempId = `ssh-${Date.now()}`;
    const keyPath = path.join(os.tmpdir(), tempId);
    await execAsync(`ssh-keygen -t rsa -b 4096 -f ${keyPath} -N "" -C "terraform-managed"`);
    const privateKey = await fs.readFile(keyPath, 'utf8');
    const publicKey = await fs.readFile(`${keyPath}.pub`, 'utf8');
    await fs.unlink(keyPath);
    await fs.unlink(`${keyPath}.pub`);
    return { privateKey, publicKey: publicKey.trim() };
});

ipcMain.handle('terraform:execute', async (event, { action, tfConfig, credentials, vmName }) => {
    const safeVmName = (vmName || 'default').replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const workDir = path.join(os.tmpdir(), 'terraform-app-state', safeVmName);
    await fs.mkdir(workDir, { recursive: true });
    await fs.writeFile(path.join(workDir, 'main.tf'), tfConfig);
    const env = { ...process.env };
    if (credentials && credentials !== 'local') {
        const credPath = path.join(workDir, 'credentials.json');
        await fs.writeFile(credPath, typeof credentials === 'string' ? credentials : JSON.stringify(credentials));
        env.GOOGLE_APPLICATION_CREDENTIALS = credPath;
    }
    const commandMap = {
        init: 'terraform init -no-color',
        plan: 'terraform init -no-color && terraform plan -no-color',
        apply: 'terraform init -no-color && terraform apply -auto-approve -no-color',
        destroy: 'terraform init -no-color && terraform destroy -auto-approve -no-color'
    };
    try {
        const { stdout, stderr } = await execAsync(commandMap[action], { cwd: workDir, env, maxBuffer: 1024 * 1024 * 10 });
        return { stdout, stderr };
    } catch (error) {
        return { error: error.message, stdout: error.stdout, stderr: error.stderr };
    }
});

ipcMain.handle('gcp:check-auth', async () => {
    try {
        await execAsync('gcloud --version');
        const adcPath = path.join(os.homedir(), '.config/gcloud/application_default_credentials.json');
        let hasADC = false;
        try { await fs.access(adcPath); hasADC = true; } catch { }
        return { gcloudInstalled: true, hasADC };
    } catch { return { gcloudInstalled: false, hasADC: false }; }
});

app.on('ready', createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (mainWindow === null) createWindow(); });
