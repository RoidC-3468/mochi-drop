import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';

const rootDir = path.resolve(import.meta.dirname, '..');

async function loadEsbuild() {
  const candidates = [
    path.join(rootDir, 'node_modules', 'esbuild', 'lib', 'main.js'),
    path.join(os.tmpdir(), 'mochi-drop-tools', 'node_modules', 'esbuild', 'lib', 'main.js'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return await import(pathToFileURL(candidate).href);
    }
  }
  return null;
}

function bundleWithoutEsbuild(entryFile) {
  const modules = new Map();

  function toModuleId(absPath) {
    return path.relative(rootDir, absPath).split(path.sep).join('/');
  }

  function resolveImport(fromFile, specifier) {
    const baseDir = path.dirname(fromFile);
    let resolved = path.resolve(baseDir, specifier);
    if (!fs.existsSync(resolved) && fs.existsSync(`${resolved}.js`)) {
      resolved = `${resolved}.js`;
    }
    return resolved;
  }

  function transformModule(absFile) {
    const id = toModuleId(absFile);
    if (modules.has(id)) return;
    modules.set(id, '');

    let code = fs.readFileSync(absFile, 'utf8');
    const exportsList = [];

    // 1. Named imports (single or multi-line)
    code = code.replace(
      /^[ \t]*import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]\s*;?/gm,
      (_, specifiers, relPath) => {
        const targetAbs = resolveImport(absFile, relPath);
        transformModule(targetAbs);
        const targetId = toModuleId(targetAbs);
        const mapped = specifiers
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => s.replace(/\s+as\s+/, ': '))
          .join(', ');
        return `const { ${mapped} } = __require(${JSON.stringify(targetId)});`;
      }
    );

    // 2. Namespace imports
    code = code.replace(
      /^[ \t]*import\s*\*\s*as\s+(\w+)\s+from\s*['"]([^'"]+)['"]\s*;?/gm,
      (_, localName, relPath) => {
        const targetAbs = resolveImport(absFile, relPath);
        transformModule(targetAbs);
        const targetId = toModuleId(targetAbs);
        return `const ${localName} = __require(${JSON.stringify(targetId)});`;
      }
    );

    // 3. Side-effect imports
    code = code.replace(
      /^[ \t]*import\s*['"]([^'"]+)['"]\s*;?/gm,
      (_, relPath) => {
        const targetAbs = resolveImport(absFile, relPath);
        transformModule(targetAbs);
        const targetId = toModuleId(targetAbs);
        return `__require(${JSON.stringify(targetId)});`;
      }
    );

    // 4. Exports: const / let / var / function / class
    code = code.replace(
      /^[ \t]*export\s+(const|let|var|class)\s+(\w+)/gm,
      (_, kw, name) => {
        exportsList.push(`${name}: ${name}`);
        return `${kw} ${name}`;
      }
    );

    code = code.replace(
      /^[ \t]*export\s+(async\s+)?function\s+(\w+)/gm,
      (_, asyncKw, name) => {
        exportsList.push(`${name}: ${name}`);
        return `${asyncKw || ''}function ${name}`;
      }
    );

    code = code.replace(/^[ \t]*export\s*\{([^}]+)\}\s*;?/gm, (_, names) => {
      for (const item of names.split(',')) {
        const trimmed = item.trim();
        if (!trimmed) continue;
        const parts = trimmed.split(/\s+as\s+/);
        if (parts.length === 2) {
          exportsList.push(`${parts[1].trim()}: ${parts[0].trim()}`);
        } else {
          exportsList.push(`${trimmed}: ${trimmed}`);
        }
      }
      return '';
    });

    const footer = exportsList.length
      ? `\nObject.assign(__exports, { ${exportsList.join(', ')} });`
      : '';

    modules.set(id, `${code}${footer}`);
  }

  transformModule(entryFile);
  const entryId = toModuleId(entryFile);

  const entries = [];
  for (const [id, body] of modules.entries()) {
    entries.push(`${JSON.stringify(id)}: (__require, __exports) => {\n${body}\n}`);
  }

  return `(() => {\n  const __modules = {\n${entries.join(',\n')}\n  };\n  const __cache = {};\n  function __require(id) {\n    if (__cache[id]) return __cache[id].exports;\n    const mod = { exports: {} };\n    __cache[id] = mod;\n    __modules[id](__require, mod.exports);\n    return mod.exports;\n  }\n  __require(${JSON.stringify(entryId)});\n})();`;
}

const distDir = path.join(rootDir, 'dist');
fs.mkdirSync(distDir, { recursive: true });

const entryPoint = path.join(rootDir, 'src', 'main.js');
const esbuild = await loadEsbuild();
let bundledAppJs;

if (esbuild) {
  const result = await esbuild.build({
    entryPoints: [entryPoint],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    write: false,
  });
  bundledAppJs = result.outputFiles[0].text;
  console.log('Bundled with esbuild');
} else {
  bundledAppJs = bundleWithoutEsbuild(entryPoint);
  console.log('Bundled with built-in zero-dependency ESM bundler');
}

// 生成されたアプリ JS の構文を事前検証
new vm.Script(bundledAppJs, { filename: 'dist-app.js' });

const matterJs = fs.readFileSync(path.join(rootDir, 'vendor', 'matter.min.js'), 'utf8');
const cssText = fs.readFileSync(path.join(rootDir, 'src', 'styles', 'main.css'), 'utf8');
const faviconSvg = fs.readFileSync(path.join(rootDir, 'public', 'favicon.svg'), 'utf8');
const faviconDataUri = `data:image/svg+xml;base64,${Buffer.from(faviconSvg, 'utf8').toString('base64')}`;

const templateHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');

// 外部参照をインライン化して単体HTMLを生成
const outHtml = templateHtml
  .replace(
    /<link\s+rel="icon"[^>]*href="[^"]*"[^>]*>/i,
    `<link rel="icon" type="image/svg+xml" href="${faviconDataUri}">`
  )
  .replace(
    /<link\s+rel="stylesheet"\s+href="\.\/src\/styles\/main\.css"\s*\/?>/i,
    () => `<style>\n${cssText}\n</style>`
  )
  .replace(
    /<script\s+src="\.\/vendor\/matter\.min\.js"\s*><\/script>/i,
    () => `<script>\n${matterJs}\n</script>`
  )
  .replace(
    /<script\s+type="module"\s+src="\.\/src\/main\.js"\s*><\/script>/i,
    () => `<script>\n${bundledAppJs}\n</script>`
  );

const outFile = path.join(distDir, 'index.html');
fs.writeFileSync(outFile, outHtml, 'utf8');

const sizeKB = (Buffer.byteLength(outHtml, 'utf8') / 1024).toFixed(1);
console.log(`Built standalone HTML: ${outFile} (${sizeKB} KB)`);
