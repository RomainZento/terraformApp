import { NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

const execAsync = promisify(exec);

export async function POST() {
  try {
    const tempId = `ssh-${Date.now()}`;
    const keyPath = path.join(os.tmpdir(), tempId);
    
    await execAsync(`ssh-keygen -t rsa -b 4096 -f ${keyPath} -N "" -C "terraform-managed"`);
    
    const privateKey = await fs.readFile(keyPath, 'utf8');
    const publicKey = await fs.readFile(`${keyPath}.pub`, 'utf8');
    
    await fs.unlink(keyPath);
    await fs.unlink(`${keyPath}.pub`);
    
    return NextResponse.json({ privateKey, publicKey: publicKey.trim() });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
