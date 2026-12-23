import fs from 'node:fs';
import path from 'node:path';

const targetDir = path.resolve(process.argv[2] || '.');
const IGNORE_DIRS = new Set(['node_modules', '.next', 'dist', '.turbo', 'coverage', '.git']);
const CODE_EXT = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs']);
const JSON_EXT = new Set(['.json']);

const issues = [];

function walk(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
      continue;
    }

    const ext = path.extname(entry.name);
    const rel = path.relative(targetDir, fullPath).replace(/\\/g, '/');

    if (JSON_EXT.has(ext) && entry.name !== 'tsconfig.json') {
      try {
        JSON.parse(fs.readFileSync(fullPath, 'utf8'));
      } catch (err) {
        issues.push(`${rel}: JSON invalido (${err.message})`);
      }
      continue;
    }

    if (!CODE_EXT.has(ext)) continue;
    if (rel.endsWith('.spec.ts') || rel.includes('/tests/') || rel.startsWith('tests/')) {
      continue;
    }

    const content = fs.readFileSync(fullPath, 'utf8');
    const lines = content.split(/\r?\n/);

    lines.forEach((line, index) => {
      const lineNo = index + 1;

      if (/\bTODO\b|\bFIXME\b/.test(line) && /^\s*(\/\/|\/\*|\*)/.test(line)) {
        issues.push(`${rel}:${lineNo}: placeholder TODO/FIXME encontrado`);
      }

      if (/\beval\s*\(/.test(line) || /\bnew\s+Function\s*\(/.test(line)) {
        issues.push(`${rel}:${lineNo}: uso prohibido de eval/new Function`);
      }

      if (/dangerouslySetInnerHTML/.test(line) && !line.includes('JSON.stringify')) {
        issues.push(`${rel}:${lineNo}: dangerouslySetInnerHTML sin JSON.stringify`);
      }

      if (/(AKIA[0-9A-Z]{16}|-----BEGIN (RSA |EC )?PRIVATE KEY-----)/.test(line)) {
        issues.push(`${rel}:${lineNo}: posible secreto hardcodeado`);
      }
    });
  }
}

walk(targetDir);

if (issues.length > 0) {
  console.error(`Lint fallo en ${targetDir} (${issues.length} hallazgos):`);
  for (const issue of issues) {
    console.error(`  - ${issue}`);
  }
  process.exit(1);
}

console.log(`Lint OK: ${path.basename(targetDir)} (0 problemas)`);
