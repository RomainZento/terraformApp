import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();
    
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
      const ipList = webAllowedIps.split(',').map((ip: string) => `"${ip.trim()}"`).join(', ');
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
      const ipList = sshAllowedIps.split(',').map((ip: string) => `"${ip.trim()}"`).join(', ');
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

    const mainTf = `provider "google" {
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

    return NextResponse.json({ files: [{ name: 'main.tf', content: mainTf }] });
  } catch {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
