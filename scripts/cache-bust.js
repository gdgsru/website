// Cache-bust script and CSS asset tags consistently across all HTML pages.
// Usage: node scripts/cache-bust.js [version-tag]
const fs = require('fs');
const path = require('path');

const now = new Date();
const defaultTag = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}-1`;
const VER = process.argv[2] || defaultTag;
const root = path.join(__dirname, '..', 'cloudflare-pages-site');

function findHtml(dir) {
  let results = [];
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, f.name);
    if (f.isDirectory() && !f.name.startsWith('.') && f.name !== 'node_modules' && f.name !== 'assets') {
      results = results.concat(findHtml(full));
    } else if (f.isFile() && f.name.endsWith('.html')) {
      results.push(full);
    }
  }
  return results;
}

const files = findHtml(root);
const assetPattern = /((?:src|href)=(["'])\/(?:assets\/js|assets\/css|assets\/shared|assets\/admin|brand-portal|id-portal)\/[^"'?]+?)(\?[^"']*)?\2/g;

let updated = 0;
for (const file of files) {
  const orig = fs.readFileSync(file, 'utf8');
  const next = orig.replace(assetPattern, `$1?v=${VER}$2`);
  if (next !== orig) {
    fs.writeFileSync(file, next, 'utf8');
    console.log(`Updated: ${path.relative(root, file)}`);
    updated++;
  }
}

console.log(`Cache-busted ${updated} of ${files.length} HTML files with v=${VER}.`);
