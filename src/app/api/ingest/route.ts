import { NextRequest, NextResponse } from 'next/server';
import { parseOperationalData } from '@/lib/ingestion/parser';
import { WORKFLOW_PROFILES } from '@/lib/reasoning/workflow-adapters';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const profileId = formData.get('profileId') as string || 'healthcare';

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    // Limit maximum file upload size to 10MB (prevent heap allocation exhaustion)
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: 'File size exceeds maximum limit of 10MB' }, { status: 413 });
    }

    const name = file.name;
    const extension = name.split('.').pop()?.toLowerCase();
    
    if (extension !== 'csv' && extension !== 'xlsx' && extension !== 'json') {
      return NextResponse.json({ error: 'Unsupported file format. Please upload CSV, XLSX, or JSON.' }, { status: 400 });
    }

    // Read file buffer
    const arrayBuffer = await file.arrayBuffer();
    
    // Parse graph from uploaded file
    const parsedGraph = parseOperationalData(
      name,
      extension === 'xlsx' ? arrayBuffer : new TextDecoder().decode(arrayBuffer),
      extension as 'csv' | 'xlsx' | 'json'
    );

    // Merge parsed items onto the profile's template structures if there are gaps
    // (This guarantees the graph holds required metadata and default constraints)
    const profile = WORKFLOW_PROFILES[profileId];
    if (!profile) {
      return NextResponse.json({ error: 'Selected workflow profile not found' }, { status: 404 });
    }

    // Build unified graph by combining parsed details with profile template
    const mergedGraph = {
      resources: { ...profile.initialGraph.resources, ...parsedGraph.resources },
      activities: { ...profile.initialGraph.activities, ...parsedGraph.activities },
      lineage: parsedGraph.lineage
    };

    return NextResponse.json({
      success: true,
      fileName: name,
      graph: mergedGraph,
      constraintsCount: profile.constraints.length
    });
  } catch (err: any) {
    console.error('Ingestion API Error:', err);
    return NextResponse.json({ error: err.message || 'Error processing uploaded file' }, { status: 500 });
  }
}
