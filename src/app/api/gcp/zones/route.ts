import { NextRequest, NextResponse } from 'next/server';
import { GoogleAuth } from 'google-auth-library';

export async function POST(req: NextRequest) {
  try {
    const { projectId, credentials } = await req.json();
    if (!projectId) return NextResponse.json({ error: 'Project ID is required' }, { status: 400 });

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
    const url = `https://compute.googleapis.com/compute/v1/projects/${projectId}/zones`;
    const response = await client.request<{ items: { name: string; region: string; status: string }[] }>({ url });
    
    // Extract region from the selfLink or the URL if needed, but the API returns region URL
    const zones = (response.data.items || [])
      .filter(z => z.status === 'UP')
      .map(z => ({
        name: z.name,
        region: z.region.split('/').pop() || ''
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json({ zones });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Zones fetch error:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
