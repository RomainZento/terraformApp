import { NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';

const execAsync = promisify(exec);

export async function GET() {
  try {
    await execAsync('gcloud --version');
    const adcPath = path.join(os.homedir(), '.config/gcloud/application_default_credentials.json');
    let hasADC = false;
    try {
      await fs.access(adcPath);
      hasADC = true;
    } catch {
      // Ignore
    }
    return NextResponse.json({ gcloudInstalled: true, hasADC });
  } catch {
    return NextResponse.json({ gcloudInstalled: false, hasADC: false });
  }
}

export async function POST() {
  try {
    exec('gcloud auth application-default login');
    return NextResponse.json({ message: 'Auth flow started in terminal' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
