import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

const sampleScripts = [
  {
    name: '文件统计工具',
    description: '统计指定目录下所有文件的大小信息，以JSON格式输出每个文件的路径和大小。适用于快速了解目录结构和文件分布。',
    category: '文件操作',
    language: 'python',
    code: `import os
import json
import sys

def main():
    directory = sys.argv[1] if len(sys.argv) > 1 else "."
    results = []
    for root, dirs, files in os.walk(directory):
        for f in files:
            filepath = os.path.join(root, f)
            try:
                size = os.path.getsize(filepath)
                results.append({"file": filepath, "size_bytes": size, "size_kb": round(size/1024, 2)})
            except:
                pass
    print(json.dumps(results, ensure_ascii=False, indent=2))

main()`,
    tags: '文件,统计,目录',
    parameters: JSON.stringify([
      { name: 'directory', type: 'text', default: '.', required: true, description: '要统计的目录路径' },
    ]),
  },
  {
    name: 'CSV数据分析',
    description: '读取CSV文件并进行基本统计分析，包括行数统计、列识别，以及对数值列的计算（求和、平均值、最大最小值）或分类列的频率统计。',
    category: '数据处理',
    language: 'python',
    code: `import csv
import json
import sys
from collections import Counter

def main():
    filepath = sys.argv[1] if len(sys.argv) > 1 else "data.csv"
    column = sys.argv[2] if len(sys.argv) > 2 else None

    with open(filepath, 'r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        rows = list(reader)

    if not rows:
        print(json.dumps({"error": "Empty CSV"}))
        return

    result = {"total_rows": len(rows), "columns": list(rows[0].keys())}

    if column and column in rows[0]:
        values = [row[column] for row in rows]
        numeric_values = []
        for v in values:
            try:
                numeric_values.append(float(v))
            except:
                pass
        if numeric_values:
            result["stats"] = {
                "column": column,
                "count": len(numeric_values),
                "sum": round(sum(numeric_values), 2),
                "avg": round(sum(numeric_values)/len(numeric_values), 2),
                "min": min(numeric_values),
                "max": max(numeric_values)
            }
        else:
            counter = Counter(values)
            result["frequency"] = dict(counter.most_common(10))

    print(json.dumps(result, ensure_ascii=False, indent=2))

main()`,
    tags: 'CSV,数据分析,统计',
    parameters: JSON.stringify([
      { name: 'filepath', type: 'text', default: '', required: true, description: 'CSV文件路径' },
      { name: 'column', type: 'text', default: '', required: false, description: '要分析的列名' },
    ]),
  },
  {
    name: '系统信息查看',
    description: '获取当前系统的详细信息，包括操作系统、主机名、CPU架构、Python版本等，无需任何参数即可运行。',
    category: '系统管理',
    language: 'python',
    code: `import platform
import json
import os

info = {
    "system": platform.system(),
    "node": platform.node(),
    "release": platform.release(),
    "version": platform.version(),
    "machine": platform.machine(),
    "processor": platform.processor(),
    "python_version": platform.python_version(),
    "cpu_count": os.cpu_count(),
    "cwd": os.getcwd(),
    "env_keys": list(os.environ.keys())[:20]
}
print(json.dumps(info, ensure_ascii=False, indent=2))`,
    tags: '系统,信息,诊断',
    parameters: JSON.stringify([]),
  },
  {
    name: 'JSON格式化工具',
    description: '格式化和验证JSON字符串，将压缩的JSON转换为美观的缩进格式，并检测JSON语法错误。',
    category: '数据处理',
    language: 'python',
    code: `import json
import sys

def main():
    input_str = sys.argv[1] if len(sys.argv) > 1 else '{}'
    try:
        data = json.loads(input_str)
        print(json.dumps(data, ensure_ascii=False, indent=2))
    except json.JSONDecodeError as e:
        print(json.dumps({"error": f"Invalid JSON: {str(e)}"}))

main()`,
    tags: 'JSON,格式化,验证',
    parameters: JSON.stringify([
      { name: 'json_string', type: 'textarea', default: '{}', required: true, description: '要格式化的JSON字符串' },
    ]),
  },
  {
    name: '端口扫描器',
    description: '扫描指定主机的端口范围，检测开放端口。支持自定义目标主机和端口范围，超时设置为0.5秒。',
    category: '网络工具',
    language: 'python',
    code: `import socket
import json
import sys

def scan_ports(host, start_port, end_port):
    open_ports = []
    for port in range(start_port, end_port + 1):
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(0.5)
        result = sock.connect_ex((host, port))
        if result == 0:
            open_ports.append(port)
        sock.close()
    return open_ports

def main():
    host = sys.argv[1] if len(sys.argv) > 1 else "127.0.0.1"
    start_port = int(sys.argv[2]) if len(sys.argv) > 2 else 80
    end_port = int(sys.argv[3]) if len(sys.argv) > 3 else 100

    open_ports = scan_ports(host, start_port, end_port)
    result = {
        "host": host,
        "range": f"{start_port}-{end_port}",
        "open_ports": open_ports,
        "count": len(open_ports)
    }
    print(json.dumps(result, ensure_ascii=False, indent=2))

main()`,
    tags: '网络,端口,扫描',
    parameters: JSON.stringify([
      { name: 'host', type: 'text', default: '127.0.0.1', required: true, description: '目标主机地址' },
      { name: 'start_port', type: 'number', default: '80', required: true, description: '起始端口' },
      { name: 'end_port', type: 'number', default: '100', required: true, description: '结束端口' },
    ]),
  },
];

export async function GET() {
  try {
    // Check if scripts already exist
    const existingCount = await db.script.count();
    if (existingCount > 0) {
      return NextResponse.json({
        message: 'Database already has scripts. Skipping seed.',
        count: existingCount,
      });
    }

    const created = [];
    for (const scriptData of sampleScripts) {
      const script = await db.script.create({
        data: {
          name: scriptData.name,
          description: scriptData.description,
          category: scriptData.category,
          language: scriptData.language,
          code: scriptData.code,
          filePath: null,
          tags: scriptData.tags,
          parameters: scriptData.parameters,
        },
      });
      created.push(script);
    }

    return NextResponse.json({
      message: 'Sample scripts seeded successfully',
      count: created.length,
      scripts: created.map(s => ({ id: s.id, name: s.name, category: s.category })),
    });
  } catch (error) {
    console.error('Error seeding database:', error);
    return NextResponse.json({ error: 'Failed to seed database' }, { status: 500 });
  }
}
