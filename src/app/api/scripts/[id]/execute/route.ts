import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';

const execAsync = promisify(exec);

const TEMP_DIR = '/home/z/my-project/uploads';
const OUTPUT_DIR = '/home/z/my-project/download';

// Ensure directories exist
if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });
if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

function getCommand(
  language: string,
  code: string,
  filePath: string | null,
  args: string[]
): { command: string; tempFile?: string } {
  switch (language) {
    case 'python': {
      if (filePath) return { command: `python3 ${filePath} ${args.join(' ')}` };
      const tempFile = path.join(TEMP_DIR, `script_${Date.now()}.py`);
      fs.writeFileSync(tempFile, code);
      return { command: `python3 ${tempFile} ${args.join(' ')}`, tempFile };
    }
    case 'shell': {
      if (filePath) return { command: `bash ${filePath} ${args.join(' ')}` };
      const shellTemp = path.join(TEMP_DIR, `script_${Date.now()}.sh`);
      fs.writeFileSync(shellTemp, code);
      return { command: `bash ${shellTemp} ${args.join(' ')}`, tempFile: shellTemp };
    }
    case 'nodejs': {
      if (filePath) return { command: `node ${filePath} ${args.join(' ')}` };
      const nodeTemp = path.join(TEMP_DIR, `script_${Date.now()}.js`);
      fs.writeFileSync(nodeTemp, code);
      return { command: `node ${nodeTemp} ${args.join(' ')}`, tempFile: nodeTemp };
    }
    default: {
      if (filePath) return { command: `${filePath} ${args.join(' ')}` };
      throw new Error(`Unsupported language: ${language}`);
    }
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let executionId: string | null = null;
  let tempFilePath: string | undefined;

  try {
    const script = await db.script.findUnique({ where: { id } });
    if (!script) {
      return NextResponse.json({ error: 'Script not found' }, { status: 404 });
    }

    const body = await request.json();
    const { parameters = {}, inputFile: inputFileBase64 } = body;

    // Handle file upload if provided
    let inputFilePath: string | null = null;
    if (inputFileBase64) {
      const buffer = Buffer.from(inputFileBase64, 'base64');
      inputFilePath = path.join(TEMP_DIR, `input_${Date.now()}.dat`);
      fs.writeFileSync(inputFilePath, buffer);
    }

    // Create execution record
    const execution = await db.execution.create({
      data: {
        scriptId: id,
        parameters: JSON.stringify(parameters),
        status: 'running',
        output: '',
        inputFile: inputFilePath,
      },
    });
    executionId = execution.id;

    // Build command args from parameters
    const scriptParams = JSON.parse(script.parameters || '[]') as Array<{
      name: string;
      type: string;
      required?: boolean;
    }>;
    const args: string[] = [];
    for (const param of scriptParams) {
      const value = parameters[param.name];
      if (value !== undefined && value !== '') {
        args.push(String(value));
      } else if (param.required) {
        // Use empty string for missing required params
        args.push('');
      }
    }

    const { command, tempFile } = getCommand(script.language, script.code, script.filePath, args);
    tempFilePath = tempFile;

    const startTime = Date.now();

    // Execute with timeout
    let stdout = '';
    let stderr = '';
    let exitCode = 0;

    try {
      const result = await execAsync(command, {
        timeout: 30000,
        maxBuffer: 1024 * 1024 * 10, // 10MB buffer
        cwd: TEMP_DIR,
      });
      stdout = result.stdout;
      stderr = result.stderr;
      exitCode = 0;
    } catch (err: unknown) {
      const execError = err as { stdout?: string; stderr?: string; code?: number; killed?: boolean };
      stdout = execError.stdout || '';
      stderr = execError.stderr || '';
      exitCode = execError.killed ? -1 : (execError.code || 1);

      if (execError.killed) {
        stderr = 'Script execution timed out (30s limit)';
      }
    }

    const duration = Date.now() - startTime;

    // Save output to file if there's substantial output
    let outputFilePath: string | null = null;
    if (stdout && stdout.length > 0) {
      outputFilePath = path.join(OUTPUT_DIR, `output_${execution.id}.txt`);
      fs.writeFileSync(outputFilePath, stdout);
    }

    // Update execution record
    await db.execution.update({
      where: { id: execution.id },
      data: {
        status: exitCode === 0 ? 'success' : 'error',
        output: stdout,
        error: stderr || null,
        exitCode,
        duration,
        outputFile: outputFilePath,
      },
    });

    // Clean up temp file
    if (tempFilePath && fs.existsSync(tempFilePath)) {
      try {
        fs.unlinkSync(tempFilePath);
      } catch {
        // Ignore cleanup errors
      }
    }

    return NextResponse.json({
      executionId: execution.id,
      status: exitCode === 0 ? 'success' : 'error',
      output: stdout,
      error: stderr || null,
      exitCode,
      duration,
      outputFile: outputFilePath ? `/api/files/download?path=${encodeURIComponent(outputFilePath)}` : null,
    });
  } catch (error) {
    console.error('Error executing script:', error);

    // Update execution record with error
    if (executionId) {
      try {
        await db.execution.update({
          where: { id: executionId },
          data: {
            status: 'error',
            output: '',
            error: error instanceof Error ? error.message : 'Unknown error',
            exitCode: -1,
          },
        });
      } catch {
        // Ignore update errors
      }
    }

    // Clean up temp file
    if (tempFilePath) {
      try {
        if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
      } catch {
        // Ignore cleanup errors
      }
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to execute script' },
      { status: 500 }
    );
  }
}
