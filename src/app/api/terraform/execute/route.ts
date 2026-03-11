import { NextRequest, NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

const execAsync = promisify(exec);

export async function POST(req: NextRequest) {
  try {
    const { action, tfConfig, vmName, credentials } = await req.json();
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

    const actionKey = action as keyof typeof commandMap;
    const { stdout, stderr } = await execAsync(commandMap[actionKey], { 
      cwd: workDir, 
      env,
      maxBuffer: 1024 * 1024 * 10
    });
    
    return NextResponse.json({ stdout, stderr });
  } catch (error: unknown) {
    if (error && typeof error === 'object' && 'stdout' in error && 'stderr' in error && 'message' in error) {
      return NextResponse.json({ 
        error: String(error.message), 
        stdout: String(error.stdout), 
        stderr: String(error.stderr) 
      }, { status: 500 });
    }
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
