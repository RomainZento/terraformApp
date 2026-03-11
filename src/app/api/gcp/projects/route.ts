import { NextRequest, NextResponse } from 'next/server';
import { GoogleAuth } from 'google-auth-library';

export async function POST(req: NextRequest) {
  try {
    const { credentials } = await req.json();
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
    const url = 'https://cloudresourcemanager.googleapis.com/v1/projects';
    const response = await client.request<{ projects: { projectId: string; name: string }[] }>({ url });
    
    return NextResponse.json({ projects: response.data.projects || [] });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Project fetch error:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
