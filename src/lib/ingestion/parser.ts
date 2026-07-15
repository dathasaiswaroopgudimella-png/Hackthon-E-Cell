import * as XLSX from 'xlsx';
import { OperationalGraph, Resource, Activity } from '../reasoning/engine';

export interface DataLineage {
  sourceFile: string;
  sourceSheet?: string;
  rowNumber: number;
  originalValues: Record<string, any>;
}

export interface IngestedGraph extends OperationalGraph {
  lineage: Record<string, DataLineage>; // ID -> lineage info
}

/**
 * Parses raw file content (binary or text) based on type and builds a graph.
 */
export function parseOperationalData(
  fileName: string,
  fileContent: ArrayBuffer | string,
  fileType: 'csv' | 'xlsx' | 'json'
): IngestedGraph {
  const resources: Record<string, Resource> = {};
  const activities: Record<string, Activity> = {};
  const lineage: Record<string, DataLineage> = {};

  if (fileType === 'json') {
    const textContent = typeof fileContent === 'string' ? fileContent : new TextDecoder().decode(fileContent);
    const parsed = JSON.parse(textContent);
    
    // Map JSON structure to Graph
    if (parsed.resources && typeof parsed.resources === 'object') {
      Object.keys(parsed.resources).forEach((id, index) => {
        const res = parsed.resources[id];
        resources[id] = {
          id: id,
          name: res.name || id,
          type: res.type || 'Generic Resource',
          capacity: Number(res.capacity ?? 1),
          consumed: 0,
          unit: res.unit || 'units',
        };
        lineage[id] = {
          sourceFile: fileName,
          rowNumber: index + 1,
          originalValues: res,
        };
      });
    }

    if (parsed.activities && typeof parsed.activities === 'object') {
      Object.keys(parsed.activities).forEach((id, index) => {
        const act = parsed.activities[id];
        activities[id] = {
          id: id,
          name: act.name || id,
          duration: Number(act.duration ?? 60),
          startOffset: Number(act.startOffset ?? 0),
          dependencies: Array.isArray(act.dependencies) ? act.dependencies : [],
          assignedResources: Array.isArray(act.assignedResources) ? act.assignedResources : [],
          status: act.status || 'pending',
          deadline: act.deadline !== undefined ? Number(act.deadline) : undefined,
          metadata: act.metadata,
        };
        lineage[id] = {
          sourceFile: fileName,
          rowNumber: index + 1,
          originalValues: act,
        };
      });
    }
  } else if (fileType === 'xlsx') {
    // XLSX parsing
    const data = new Uint8Array(fileContent as ArrayBuffer);
    const workbook = XLSX.read(data, { type: 'array' });

    // Look for sheets named Resources / Staff vs Activities / Schedule
    workbook.SheetNames.forEach(sheetName => {
      const worksheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(worksheet) as Record<string, any>[];

      rows.forEach((row, idx) => {
        const rowNum = idx + 2; // 1-indexed, header is row 1
        
        // Resource sheet row matching
        if ('capacity' in row || ('type' in row && !('duration' in row))) {
          const id = String(row.id || row.ID || `RES_${idx}`);
          resources[id] = {
            id,
            name: String(row.name || row.Name || id),
            type: String(row.type || row.Type || 'Resource'),
            capacity: Number(row.capacity || row.Capacity || 1),
            consumed: 0,
            unit: String(row.unit || row.Unit || 'units'),
          };
          lineage[id] = {
            sourceFile: fileName,
            sourceSheet: sheetName,
            rowNumber: rowNum,
            originalValues: row,
          };
        } 
        // Activity sheet row matching
        else if ('duration' in row || 'duration_minutes' in row || 'dependencies' in row) {
          const id = String(row.id || row.ID || `ACT_${idx}`);
          
          let deps: string[] = [];
          if (row.dependencies || row.Dependencies) {
            const depStr = String(row.dependencies || row.Dependencies);
            deps = depStr.split(',').map(s => s.trim()).filter(Boolean);
          }

          let res: string[] = [];
          if (row.assignedResources || row.AssignedResources || row.resources || row.Resources) {
            const resStr = String(row.assignedResources || row.AssignedResources || row.resources || row.Resources);
            res = resStr.split(',').map(s => s.trim()).filter(Boolean);
          }

          activities[id] = {
            id,
            name: String(row.name || row.Name || id),
            duration: Number(row.duration || row.duration_minutes || 60),
            startOffset: Number(row.startOffset || row.start_offset || 0),
            dependencies: deps,
            assignedResources: res,
            status: 'pending',
            deadline: row.deadline || row.Deadline ? Number(row.deadline || row.Deadline) : undefined,
          };
          lineage[id] = {
            sourceFile: fileName,
            sourceSheet: sheetName,
            rowNumber: rowNum,
            originalValues: row,
          };
        }
      });
    });
  } else if (fileType === 'csv') {
    // Parse CSV as string
    const csvText = typeof fileContent === 'string' ? fileContent : new TextDecoder().decode(fileContent);
    const lines = csvText.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length > 1) {
      const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, ''));
      
      const rows = lines.slice(1).map(line => {
        // Simple CSV row parser (handles quotes roughly)
        const parts: string[] = [];
        let current = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const char = line[i];
          if (char === '"') {
            inQuotes = !inQuotes;
          } else if (char === ',' && !inQuotes) {
            parts.push(current.trim());
            current = '';
          } else {
            current += char;
          }
        }
        parts.push(current.trim());
        
        const row: Record<string, any> = {};
        headers.forEach((h, idx) => {
          row[h] = parts[idx]?.replace(/^["']|["']$/g, '') || '';
        });
        return row;
      });

      rows.forEach((row, idx) => {
        const rowNum = idx + 2;
        // Check if resource file vs activity file based on headers
        const isResource = headers.includes('capacity') || headers.includes('Capacity');
        
        if (isResource) {
          const id = String(row.id || row.ID || `RES_${idx}`);
          resources[id] = {
            id,
            name: String(row.name || row.Name || id),
            type: String(row.type || row.Type || 'Resource'),
            capacity: Number(row.capacity || row.Capacity || 1),
            consumed: 0,
            unit: String(row.unit || row.Unit || 'units'),
          };
          lineage[id] = {
            sourceFile: fileName,
            rowNumber: rowNum,
            originalValues: row,
          };
        } else {
          const id = String(row.id || row.ID || `ACT_${idx}`);
          
          let deps: string[] = [];
          if (row.dependencies || row.Dependencies) {
            deps = String(row.dependencies || row.Dependencies).split(';').map(s => s.trim()).filter(Boolean);
          }

          let res: string[] = [];
          if (row.assignedResources || row.AssignedResources || row.resources || row.Resources) {
            res = String(row.assignedResources || row.AssignedResources || row.resources || row.Resources).split(';').map(s => s.trim()).filter(Boolean);
          }

          activities[id] = {
            id,
            name: String(row.name || row.Name || id),
            duration: Number(row.duration || 60),
            startOffset: Number(row.startOffset || row.start_offset || 0),
            dependencies: deps,
            assignedResources: res,
            status: 'pending',
            deadline: row.deadline || row.Deadline ? Number(row.deadline || row.Deadline) : undefined,
          };
          lineage[id] = {
            sourceFile: fileName,
            rowNumber: rowNum,
            originalValues: row,
          };
        }
      });
    }
  }

  return {
    activities,
    resources,
    lineage,
  };
}
