'use client';

import { useState, useEffect } from 'react';
import {
  Download,
  Key,
  Server,
  Shield,
  Search,
  CheckCircle,
  RefreshCw,
  Terminal,
  FileJson,
  ClipboardList,
  Zap,
  Trash2,
  Sun,
  Moon
} from 'lucide-react';

interface ElectronBridge {
  invoke(channel: string, data?: unknown): Promise<unknown>;
}

declare global {
  interface Window {
    electron: ElectronBridge;
  }
}

interface LocalStatus {
  gcloudInstalled: boolean;
  hasADC: boolean;
}

interface SSHKeys {
  privateKey: string;
  publicKey: string;
}

interface TFLogs {
  stdout: string;
  stderr: string;
  currentAction: string;
}

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [projects, setProjects] = useState<{ projectId: string; name: string }[]>([]);
  const [credentials, setCredentials] = useState('');
  const [sshKeys, setSshKeys] = useState<{ privateKey?: string; publicKey: string } | null>(null);
  const [sshMode, setSshMode] = useState<'generate' | 'paste'>('generate');
  const [pastedPublicKey, setPastedPublicKey] = useState('');
  const [activeStep, setActiveStep] = useState(1);
  const [authMode, setAuthMode] = useState<'json' | 'local'>('local');
  const [localStatus, setLocalStatus] = useState<LocalStatus | null>(null);
  const [tfLogs, setTfLogs] = useState<TFLogs | null>(null);
  const [zones, setZones] = useState<{ name: string; region: string }[]>([]);
  const [machineTypes, setMachineTypes] = useState<{ name: string; description: string; vCpus: number; memoryGb: number }[]>([]);
  const [fetchingOptions, setFetchingOptions] = useState(false);

  useEffect(() => {
    if (theme === 'light') {
      document.body.classList.add('light-theme');
    } else {
      document.body.classList.remove('light-theme');
    }
  }, [theme]);

  // Detect if running in Electron
  const isElectron = typeof window !== 'undefined' && !!window.electron;

  // We wrap this to avoid issues with useEffect dependencies
  const checkLocalAuth = async () => {
    try {
      if (isElectron) {
        const data = await window.electron.invoke('gcp:check-auth');
        setLocalStatus(data as LocalStatus);
      } else {
        const resp = await fetch('/api/gcp/local-auth');
        const data = await resp.json();
        setLocalStatus(data);
      }
    } catch (error) {
      console.error('Failed to check local auth:', error);
    }
  };

  useEffect(() => {
    checkLocalAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isElectron]);

  const [formData, setFormData] = useState({
    projectId: '',
    region: 'europe-west1',
    zone: 'europe-west1-b',
    vmName: 'my-nebula-vm',
    machineType: 'e2-medium',
    imageFamily: 'debian-12',
    imageProject: 'debian-cloud',
    sshUser: 'admin',
    ipName: 'static-ip-vm',
    diskSize: '20',
    diskType: 'pd-balanced',
    allowHttp: true,
    allowHttps: true,
    serviceAccount: 'default',
    enableOsLogin: true,
    webAllowedIps: '',
    sshAllowedIps: ''
  });

  const templates = [
    { name: 'Standard Dev', machineType: 'e2-medium', diskSize: '20', imageFamily: 'debian-12' },
    { name: 'Fast SSD', machineType: 'e2-standard-2', diskSize: '50', imageFamily: 'ubuntu-2204-lts' },
    { name: 'Large Storage', machineType: 'e2-medium', diskSize: '200', imageFamily: 'debian-12' },
  ];

  type Template = typeof templates[0];

  const applyTemplate = (t: Template) => {
    setFormData({ ...formData, ...t });
  };

  const fetchZones = async (projId: string) => {
    setFetchingOptions(true);
    setZones([]); // On vide la liste précédente
    try {
      const resp = await fetch('/api/gcp/zones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: projId,
          credentials: authMode === 'local' ? 'local' : credentials
        })
      });
      const data = await resp.json();
      if (resp.ok && data.zones) {
        setZones(data.zones);
        // Si la zone actuelle n'est pas dans la nouvelle liste, on prend la première par défaut
        if (data.zones.length > 0 && !data.zones.find((z: { name: string }) => z.name === formData.zone)) {
            setFormData(prev => ({ ...prev, zone: data.zones[0].name, region: data.zones[0].region }));
        }
      } else {
        const errorMsg = data.error || 'Impossible de récupérer les zones. Vérifiez que l\'API Compute Engine est activée.';
        console.error('Error fetching zones:', errorMsg);
        alert(errorMsg);
      }
    } catch (error) {
      console.error('Error fetching zones:', error);
      alert('Erreur réseau lors de la récupération des zones.');
    } finally {
      setFetchingOptions(false);
    }
  };

  const fetchMachineTypes = async (projId: string, zone: string) => {
    setFetchingOptions(true);
    setMachineTypes([]); // On vide la liste précédente
    try {
      const resp = await fetch('/api/gcp/machine-types', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: projId,
          zone,
          credentials: authMode === 'local' ? 'local' : credentials
        })
      });
      const data = await resp.json();
      if (resp.ok && data.machineTypes) {
        setMachineTypes(data.machineTypes);
      } else {
        console.error('Error fetching machine types:', data.error);
        // On ne bloque pas avec une alerte ici car il y a des valeurs par défaut
      }
    } catch (error) {
      console.error('Error fetching machine types:', error);
    } finally {
      setFetchingOptions(false);
    }
  };

  useEffect(() => {
    if (formData.projectId) {
      fetchZones(formData.projectId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.projectId]);

  useEffect(() => {
    if (formData.projectId && formData.zone) {
      fetchMachineTypes(formData.projectId, formData.zone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.projectId, formData.zone]);

  const triggerLocalAuth = async () => {
    setLoading(true);
    try {
      if (isElectron) {
        alert('Please run "gcloud auth application-default login" in your terminal.');
      } else {
        const resp = await fetch('/api/gcp/local-auth', { method: 'POST' });
        const data = await resp.json();
        if (resp.ok) {
          alert('GCloud Auth triggered! Please complete the flow in your terminal/browser and then click "Refresh Status".');
        } else {
          alert(data.error || 'Failed to trigger auth flow');
        }
      }
    } catch (error) {
      alert('Failed to trigger auth flow');
      console.error('Error triggering local auth:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchProjects = async () => {
    if (authMode === 'json' && !credentials) return;
    setLoading(true);
    try {
      const resp = await fetch('/api/gcp/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          credentials: authMode === 'local' ? 'local' : credentials
        })
      });
      const data = await resp.json();
      if (data.projects && data.projects.length > 0) {
        setProjects(data.projects);
        setActiveStep(2);
      } else if (data.projects) {
        setProjects([]);
        setActiveStep(2);
      } else {
        alert(data.error || 'Failed to fetch projects');
      }
    } catch {
      alert('Error fetching projects. Make sure the local server is running or you are online.');
    } finally {
      setLoading(false);
    }
  };

  const generateSSH = async () => {
    setLoading(true);
    try {
      if (isElectron) {
        const data = await window.electron.invoke('ssh:generate');
        setSshKeys(data as SSHKeys);
      } else {
        const resp = await fetch('/api/ssh/generate', { method: 'POST' });
        const data = await resp.json();
        setSshKeys(data);
      }
    } catch {
      alert('Error generating SSH key');
    } finally {
      setLoading(false);
    }
  };

  const downloadPrivateKey = () => {
    if (!sshKeys || !sshKeys.privateKey) return;
    const element = document.createElement('a');
    const file = new Blob([sshKeys.privateKey], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = `${formData.vmName}_id_rsa`;
    document.body.appendChild(element);
    element.click();
  };

  const handlePasteKey = () => {
    if (!pastedPublicKey.trim()) {
      alert('Veuillez coller une clé publique valide');
      return;
    }
    setSshKeys({ publicKey: pastedPublicKey.trim() });
  };

  const generateTerraform = async () => {
    if (!formData.projectId) {
      alert('Please select a Project ID first');
      return;
    }
    if (!sshKeys) {
      alert('Please generate an SSH key first');
      return;
    }
    setLoading(true);
    try {
      let data;
      if (isElectron) {
        data = await window.electron.invoke('terraform:generate', {
          ...formData,
          sshPublicKey: sshKeys.publicKey
        }) as { files: { content: string }[] };
      } else {
        const resp = await fetch('/api/terraform/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...formData,
            sshPublicKey: sshKeys.publicKey
          })
        });
        data = await resp.json();
      }

      // Download main.tf
      const element = document.createElement('a');
      const file = new Blob([data.files[0].content], { type: 'text/plain' });
      element.href = URL.createObjectURL(file);
      element.download = 'main.tf';
      document.body.appendChild(element);
      element.click();

      alert('Terraform file generated and downloaded!');
    } catch {
      alert('Error generating Terraform');
    } finally {
      setLoading(false);
    }
  };

  const runTerraform = async (action: 'init' | 'plan' | 'apply' | 'destroy', skipClear = false): Promise<boolean> => {
    if (!formData.projectId) {
      alert('Please select a Project ID first');
      return false;
    }
    if (!sshKeys) {
      alert('Please generate an SSH key first');
      return false;
    }
    if ((action === 'apply' || action === 'destroy') && !skipClear) {
      const confirmMsg = action === 'apply' 
        ? `Êtes-vous sûr de vouloir DÉPLOYER sur le projet : ${formData.projectId} ?`
        : `ÊTES-VOUS SÛR de vouloir DÉTRUIRE les ressources sur le projet : ${formData.projectId} ?`;
      
      if (!window.confirm(confirmMsg)) {
        return false;
      }
    }

    setLoading(true);
    if (!skipClear) {
        setTfLogs({ stdout: '', stderr: '', currentAction: action });
    } else {
        setTfLogs(prev => prev ? ({ ...prev, currentAction: action, stdout: prev.stdout + `\n--- Starting ${action} ---\n` }) : { stdout: `--- Starting ${action} ---\n`, stderr: '', currentAction: action });
    }

    try {
      // 1. Generate the config string first
      let tfConfig: string;
      if (isElectron) {
        const genData = await window.electron.invoke('terraform:generate', {
          ...formData,
          sshPublicKey: sshKeys.publicKey
        }) as { files: { content: string }[] };
        tfConfig = genData.files[0].content;
      } else {
        const genResp = await fetch('/api/terraform/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...formData,
            sshPublicKey: sshKeys.publicKey
          })
        });
        const genData = await genResp.json();
        tfConfig = genData.files[0].content;
      }

      // 2. Execute
      if (isElectron) {
        const data = await window.electron.invoke('terraform:execute', {
          action,
          tfConfig,
          vmName: formData.vmName,
          projectId: formData.projectId,
          credentials: authMode === 'local' ? 'local' : credentials
        }) as { stdout?: string; stderr?: string; error?: string };
        
        setTfLogs(prev => ({
          stdout: skipClear ? (prev?.stdout || '') + (data.stdout || '') : (data.stdout || ''),
          stderr: skipClear ? (prev?.stderr || '') + (data.stderr || '') : (data.stderr || ''),
          currentAction: action
        }));

        if (data.error) {
          alert(`Terraform ${action} failed. Check logs.`);
          return false;
        }
        return true;
      } else {
        const execResp = await fetch('/api/terraform/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action,
            tfConfig,
            vmName: formData.vmName,
            projectId: formData.projectId,
            credentials: authMode === 'local' ? 'local' : credentials
          })
        });

        const data = await execResp.json();
        setTfLogs(prev => ({
          stdout: skipClear ? (prev?.stdout || '') + (data.stdout || '') : (data.stdout || ''),
          stderr: skipClear ? (prev?.stderr || '') + (data.stderr || '') : (data.stderr || ''),
          currentAction: action
        }));

        if (!execResp.ok) {
          alert(`Terraform ${action} failed. Check logs.`);
          return false;
        }
        return true;
      }
    } catch (err: unknown) {
      alert('Error executing Terraform');
      const msg = err instanceof Error ? err.message : 'Unknown error';
      setTfLogs(prev => prev ? ({ ...prev, stderr: prev.stderr + '\nExecution Error: ' + msg }) : { stdout: '', stderr: 'Execution Error: ' + msg, currentAction: action });
      return false;
    } finally {
      if (!skipClear || action === 'apply' || action === 'destroy') {
        setLoading(false);
      }
    }
  };

  const deployAll = async () => {
    if (!formData.projectId) {
        alert('Please select a Project ID first');
        return;
    }
    if (!window.confirm(`Lancer le processus complet (Init -> Plan -> Apply) sur le projet : ${formData.projectId} ?`)) {
        return;
    }

    const initOk = await runTerraform('init');
    if (!initOk) return;
    
    const planOk = await runTerraform('plan', true);
    if (!planOk) return;

    const applyOk = await runTerraform('apply', true);
    if (applyOk) {
        alert('Déploiement réussi !');
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (name === 'zone') {
        const selectedZone = zones.find(z => z.name === value);
        if (selectedZone) {
            setFormData(prev => ({ ...prev, zone: value, region: selectedZone.region }));
            return;
        }
    }
    setFormData({ ...formData, [name]: value });
  };

  return (
    <div className="animate-fade-in" style={{ minHeight: '100vh', paddingBottom: '5rem', background: 'var(--body-gradient)' }}>
      <header style={{ marginBottom: '3rem', textAlign: 'center', position: 'relative' }}>
        <div style={{ position: 'absolute', right: '1rem', top: '0' }}>
          <button 
            className="secondary" 
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            style={{ padding: '0.5rem', borderRadius: '50%', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>
        <h1 style={{ fontSize: '2.5rem', marginBottom: '0.5rem', color: 'var(--header-title)' }}>Terraform VM Forge</h1>
        <p style={{ color: 'var(--muted)' }}>Streamlined infrastructure provisioning for Google Cloud Platform</p>
      </header>

      <div style={{ maxWidth: '800px', margin: '0 auto' }}>

        {/* Step 1: Authentication */}
        <section className={`glass-card ${activeStep === 1 ? '' : 'inactive'}`} style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
            <Shield size={24} color="var(--primary)" />
            <h2 style={{ fontSize: '1.25rem' }}>1. GCP Authentication</h2>
          </div>

          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '1rem' }}>
            <button
              className={authMode === 'local' ? 'primary' : 'secondary'}
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
              onClick={() => setAuthMode('local')}
            >
              <Terminal size={18} /> Local CLI
            </button>
            <button
              className={authMode === 'json' ? 'primary' : 'secondary'}
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
              onClick={() => setAuthMode('json')}
            >
              <FileJson size={18} /> JSON Key
            </button>
          </div>

          {authMode === 'local' ? (
            <div style={{ marginBottom: '1.5rem' }}>
              {!localStatus?.gcloudInstalled ? (
                <div style={{ 
                  background: 'var(--status-error-bg)', 
                  border: '1px solid var(--status-error-border)', 
                  padding: '1rem', 
                  borderRadius: '8px', 
                  color: 'var(--status-error-text)', 
                  marginBottom: '1rem' 
                }}>
                  <strong>Google Cloud CLI not found.</strong> Please install it to use this mode.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center', 
                    background: 'var(--card-secondary)', 
                    padding: '1rem', 
                    borderRadius: '8px', 
                    border: '1px solid var(--border)' 
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {localStatus.hasADC ? (
                        <CheckCircle size={18} color="var(--status-success)" />
                      ) : (
                        <Shield size={18} color="var(--muted)" />
                      )}
                      <span style={{ fontSize: '0.875rem', color: 'var(--foreground)' }}>
                        {localStatus.hasADC ? 'Credentials found locally' : 'No credentials found locally'}
                      </span>
                    </div>
                    <button className="secondary" onClick={checkLocalAuth} title="Refresh Status" style={{ padding: '0.5rem' }}>
                      <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                    </button>
                  </div>

                  {!localStatus.hasADC && (
                    <button className="secondary" onClick={triggerLocalAuth} style={{ width: '100%' }}>
                      Run &quot;gcloud auth login&quot;
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="input-group">
              <label>Service Account Key (JSON)</label>
              <textarea
                rows={5}
                placeholder='{ "type": "service_account", ... }'
                value={credentials}
                onChange={(e) => setCredentials(e.target.value)}
                style={{ width: '100%', resize: 'none' }}
              />
            </div>
          )}

          <button
            className="primary"
            onClick={fetchProjects}
            disabled={loading || (authMode === 'json' && !credentials) || (authMode === 'local' && !localStatus?.hasADC)}
            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
          >
            {loading ? 'Verifying...' : (
              <>
                <Search size={18} /> {authMode === 'local' ? 'Fetch Projects via CLI' : 'Connect to Google Cloud'}
              </>
            )}
          </button>
        </section>

        {/* Step 2: Configuration */}
        {activeStep >= 2 && (
          <section className="glass-card animate-fade-in" style={{ marginBottom: '2rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
              <Server size={24} color="var(--primary)" />
              <h2 style={{ fontSize: '1.25rem' }}>2. VM Configuration</h2>
            </div>

            <div className="input-group" style={{ marginBottom: '2rem' }}>
              <label>Choose a Template</label>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                {templates.map(t => (
                  <button
                    key={t.name}
                    className="secondary"
                    onClick={() => applyTemplate(t)}
                    style={{ fontSize: '0.875rem', padding: '0.5rem 1rem' }}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid">
              <div className="input-group">
                <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Project ID <span style={{ color: '#ef4444' }}>*</span></span>
                  {!formData.projectId && <span style={{ fontSize: '0.75rem', color: '#ef4444' }}>Sélection requise</span>}
                </label>
                <select 
                  name="projectId" 
                  value={formData.projectId} 
                  onChange={handleChange}
                  style={{ 
                    borderColor: !formData.projectId ? 'var(--status-error)' : 'var(--border)',
                    boxShadow: !formData.projectId ? '0 0 0 1px var(--status-error-border)' : 'none'
                  }}
                >
                  <option value="">Sélectionnez un projet</option>
                  {projects.map(p => (
                    <option key={p.projectId} value={p.projectId}>{p.name} ({p.projectId})</option>
                  ))}
                </select>
              </div>

              <div className="input-group">
                <label style={{ color: 'var(--muted)' }}>VM Name</label>
                <input name="vmName" value={formData.vmName} onChange={handleChange} />
              </div>
            </div>

            <div className="grid">
              <div className="input-group">
                <label>Region</label>
                <input name="region" value={formData.region} readOnly style={{ opacity: 0.6, cursor: 'not-allowed' }} />
              </div>
              <div className="input-group">
                <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Zone</span>
                  {fetchingOptions && <RefreshCw size={14} className="animate-spin" />}
                </label>
                <select name="zone" value={formData.zone} onChange={handleChange}>
                  <option value="">Select a zone</option>
                  {zones.map(z => (
                    <option key={z.name} value={z.name}>{z.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid">
              <div className="input-group">
                <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Machine Type</span>
                  {fetchingOptions && <RefreshCw size={14} className="animate-spin" />}
                </label>
                <select name="machineType" value={formData.machineType} onChange={handleChange}>
                  {machineTypes.length > 0 ? (
                    machineTypes.map(mt => (
                      <option key={mt.name} value={mt.name}>
                        {mt.name} ({mt.vCpus} vCPUs, {mt.memoryGb} GB) - {mt.description}
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="e2-micro">e2-micro (2 vCPU, 1 GB)</option>
                      <option value="e2-small">e2-small (2 vCPU, 2 GB)</option>
                      <option value="e2-medium">e2-medium (2 vCPU, 4 GB)</option>
                      <option value="n2-standard-2">n2-standard-2 (2 vCPU, 8 GB)</option>
                    </>
                  )}
                </select>
              </div>
              <div className="input-group">
                <label>IP Name</label>
                <input name="ipName" value={formData.ipName} onChange={handleChange} />
              </div>
            </div>

            <h3 style={{ fontSize: '1rem', color: 'var(--muted)', marginTop: '1rem', marginBottom: '1rem' }}>OS & Storage</h3>
            <div className="grid">
              <div className="input-group">
                <label>Image Family</label>
                <input name="imageFamily" value={formData.imageFamily} onChange={handleChange} />
              </div>
              <div className="input-group">
                <label>Image Project</label>
                <input name="imageProject" value={formData.imageProject} onChange={handleChange} />
              </div>
            </div>

            <div className="grid">
              <div className="input-group">
                <label>Disk Size (GB)</label>
                <input type="number" name="diskSize" value={formData.diskSize} onChange={handleChange} />
              </div>
              <div className="input-group">
                <label>Disk Type</label>
                <select name="diskType" value={formData.diskType} onChange={handleChange}>
                  <option value="pd-standard">Standard HDD</option>
                  <option value="pd-balanced">Balanced SSD</option>
                  <option value="pd-ssd">Performance SSD</option>
                </select>
              </div>
            </div>

            <h3 style={{ fontSize: '1rem', color: 'var(--muted)', marginTop: '1rem', marginBottom: '1rem' }}>Networking & Security</h3>
            <div style={{ display: 'flex', gap: '2rem', marginBottom: '1rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', color: 'var(--foreground)' }}>
                <input
                  type="checkbox"
                  name="allowHttp"
                  checked={formData.allowHttp}
                  onChange={(e) => setFormData({ ...formData, allowHttp: e.target.checked })}
                  style={{ width: 'auto' }}
                />
                Allow HTTP (80)
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', color: 'var(--foreground)' }}>
                <input
                  type="checkbox"
                  name="allowHttps"
                  checked={formData.allowHttps}
                  onChange={(e) => setFormData({ ...formData, allowHttps: e.target.checked })}
                  style={{ width: 'auto' }}
                />
                Allow HTTPS (443)
              </label>
            </div>
            <div className="grid">
              <div className="input-group">
                <label>Web Whitelist (80, 443)</label>
                <input
                  name="webAllowedIps"
                  value={formData.webAllowedIps}
                  onChange={handleChange}
                  placeholder="e.g. 1.2.3.4/32 (Leave empty for public)"
                />
              </div>
              <div className="input-group">
                <label>SSH Whitelist (22)</label>
                <input
                  name="sshAllowedIps"
                  value={formData.sshAllowedIps}
                  onChange={handleChange}
                  placeholder="e.g. 1.2.3.4/32 (Leave empty for public)"
                />
              </div>
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '-1rem', display: 'block', marginBottom: '1rem' }}>
              Format: CIDR (e.g. 1.2.3.4/32), separate with commas.
            </span>

            <h3 style={{ fontSize: '1rem', color: 'var(--muted)', marginTop: '1.5rem', marginBottom: '1rem' }}>IAM & Service Account</h3>
            <div className="grid">
              <div className="input-group">
                <label>Service Account Email</label>
                <input
                  name="serviceAccount"
                  value={formData.serviceAccount}
                  onChange={handleChange}
                  placeholder="default, email@..., or none"
                />
                <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Type &quot;none&quot; to skip service account (fixes IAM permission errors)</span>
              </div>
              <div className="input-group" style={{ justifyContent: 'center' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', color: 'var(--foreground)', marginTop: '1.5rem' }}>
                  <input
                    type="checkbox"
                    name="enableOsLogin"
                    checked={formData.enableOsLogin}
                    onChange={(e) => setFormData({ ...formData, enableOsLogin: e.target.checked })}
                    style={{ width: 'auto' }}
                  />
                  Enable OS Login (IAM-based SSH)
                </label>
              </div>
            </div>
          </section>
        )}

        {/* Step 3: Access & Security */}
        {activeStep >= 2 && (
          <section className="glass-card animate-fade-in" style={{ marginBottom: '2rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
              <Key size={24} color="var(--primary)" />
              <h2 style={{ fontSize: '1.25rem' }}>3. Access Control</h2>
            </div>

            <div className="input-group">
              <label>SSH Username</label>
              <input name="sshUser" value={formData.sshUser} onChange={handleChange} />
            </div>

            <div style={{
              background: 'var(--card-secondary)',
              padding: '1.5rem',
              borderRadius: '8px',
              border: '1px dashed var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem'
            }}>
              <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '1rem' }}>
                <button
                  className={sshMode === 'generate' ? 'primary' : 'secondary'}
                  style={{ flex: 1, fontSize: '0.875rem' }}
                  onClick={() => setSshMode('generate')}
                >
                  Générer une clé
                </button>
                <button
                  className={sshMode === 'paste' ? 'primary' : 'secondary'}
                  style={{ flex: 1, fontSize: '0.875rem' }}
                  onClick={() => setSshMode('paste')}
                >
                  Coller ma clé publique
                </button>
              </div>

              {sshMode === 'generate' ? (
                !sshKeys ? (
                  <div style={{ textAlign: 'center' }}>
                    <p style={{ fontSize: '0.875rem', color: 'var(--muted)', marginBottom: '1rem' }}>
                      Générez une nouvelle paire de clés SSH pour un accès sécurisé.
                    </p>
                    <button className="secondary" onClick={generateSSH} disabled={loading}>
                      Générer les clés SSH
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <CheckCircle size={18} color="var(--status-success)" />
                      <span style={{ fontSize: '0.875rem', color: 'var(--foreground)' }}>Clé SSH prête</span>
                    </div>
                    {sshKeys.privateKey && (
                      <button className="secondary" onClick={downloadPrivateKey} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', padding: '0.4rem 0.8rem' }}>
                        <Download size={14} /> Télécharger la clé privée
                      </button>
                    )}
                  </div>
                )
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <textarea
                    rows={3}
                    placeholder="ssh-rsa AAAAB3NzaC1yc..."
                    value={pastedPublicKey}
                    onChange={(e) => setPastedPublicKey(e.target.value)}
                    style={{ width: '100%', fontSize: '0.875rem', fontFamily: 'monospace' }}
                  />
                  {!sshKeys || sshKeys.privateKey ? (
                    <button className="secondary" onClick={handlePasteKey}>
                      Utiliser cette clé
                    </button>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <CheckCircle size={18} color="var(--status-success)" />
                      <span style={{ fontSize: '0.875rem', color: 'var(--foreground)' }}>Clé publique importée</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Actions & Terminal */}
        {activeStep >= 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <button
                className="primary"
                style={{ 
                  padding: '1.5rem', 
                  fontSize: '1.125rem', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  gap: '0.75rem',
                  background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
                  border: 'none',
                  boxShadow: '0 4px 15px rgba(0, 242, 254, 0.3)'
                }}
                onClick={deployAll}
                disabled={loading || !sshKeys || !formData.projectId}
              >
                <Zap size={24} /> Lancer le Déploiement Complet (Init + Plan + Apply)
              </button>

              <details style={{ marginTop: '1rem' }}>
                <summary style={{ cursor: 'pointer', fontSize: '0.875rem', color: 'var(--muted)', marginBottom: '1rem' }}>
                  Options Avancées (Actions individuelles)
                </summary>
                <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                  <button
                    className="secondary"
                    style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
                    onClick={() => runTerraform('init')}
                    disabled={loading || !sshKeys}
                  >
                    <ClipboardList size={18} /> Init
                  </button>
                  <button
                    className="secondary"
                    style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
                    onClick={() => runTerraform('plan')}
                    disabled={loading || !sshKeys}
                  >
                    <Search size={18} /> Plan
                  </button>
                  <button
                    className="secondary"
                    style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
                    onClick={() => runTerraform('apply')}
                    disabled={loading || !sshKeys}
                  >
                    <Zap size={18} /> Apply
                  </button>
                  <button
                    className="secondary"
                    style={{ flex: 0.5, color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
                    onClick={() => runTerraform('destroy')}
                    disabled={loading || !sshKeys}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </details>
            </div>

            {/* Terminal Output */}
            {tfLogs && (
              <div className="glass-card animate-fade-in" style={{ padding: '1rem', background: '#000', border: '1px solid #333' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 'bold', textTransform: 'uppercase' }}>
                    Terraform {tfLogs.currentAction} Logs
                  </span>
                  {loading && <RefreshCw size={14} className="animate-spin" />}
                </div>
                <pre style={{
                  fontSize: '0.8125rem',
                  color: '#0f0',
                  whiteSpace: 'pre-wrap',
                  maxHeight: '400px',
                  overflowY: 'auto',
                  fontFamily: 'monospace'
                }}>
                  {tfLogs.stdout}
                  {tfLogs.stderr && <span style={{ color: '#f87171' }}>{tfLogs.stderr}</span>}
                  {loading && '\nExecuting...'}
                </pre>
              </div>
            )}

            <button
              className="secondary"
              style={{ fontSize: '0.75rem', opacity: 0.6 }}
              onClick={generateTerraform}
              disabled={loading || !sshKeys}
            >
              <Download size={14} /> Download main.tf only
            </button>
          </div>
        )}

      </div>

      <style jsx>{`
        .inactive {
          opacity: 0.5;
          pointer-events: none;
          filter: grayscale(1);
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin {
          animation: spin 2s linear infinite;
        }
      `}</style>
    </div>
  );
}
