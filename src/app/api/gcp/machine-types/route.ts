import { NextRequest, NextResponse } from 'next/server';
import { GoogleAuth } from 'google-auth-library';

export async function POST(req: NextRequest) {
  try {
    const { projectId, zone, credentials } = await req.json();
    if (!projectId || !zone) {
      return NextResponse.json({ error: 'Project ID and Zone are required' }, { status: 400 });
    }

    let auth;
    if (credentials === 'local') {
      auth = new GoogleAuth({
        scopes: ['https://www.googleapis.com/auth/cloud-platform']
      });
    } else {
      const keys = JSON.parse(credentials);
      auth = new GoogleAuth({
        credentials: keys,
        scopes: ['https://www.googleapis.com/auth/cloud-platform']
      });
    }

    const client = await auth.getClient();
    const url = `https://compute.googleapis.com/compute/v1/projects/${projectId}/zones/${zone}/machineTypes`;
    const response = await client.request<{ items: { name: string; description: string; guestCpus: number; memoryMb: number }[] }>({ url });
    
    const machineTypes = (response.data.items || [])
      .map(mt => ({
        name: mt.name,
        description: mt.description,
        vCpus: mt.guestCpus,
        memoryGb: Math.round(mt.memoryMb / 1024 * 10) / 10
      }))
      .sort((a, b) => {
          // Sort by series (prefix) then by number of vCPUs
          const aPrefix = a.name.split('-')[0];
          const bPrefix = b.name.split('-')[0];
          if (aPrefix !== bPrefix) return aPrefix.localeCompare(bPrefix);
          return a.vCpus - b.vCpus;
      });

    return NextResponse.json({ machineTypes });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Machine types fetch error:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
