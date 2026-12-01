const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const nodeModulesDir = path.join(rootDir, 'node_modules');
const vendorDir = path.join(rootDir, 'public', 'vendor');

const fileCopies = [
  [
    path.join(nodeModulesDir, 'matter-js', 'build', 'matter.min.js'),
    path.join(vendorDir, 'matter', 'matter.min.js')
  ],
  [
    path.join(nodeModulesDir, 'three', 'build', 'three.module.js'),
    path.join(vendorDir, 'three', 'build', 'three.module.js')
  ],
  [
    path.join(nodeModulesDir, 'three', 'build', 'three.core.js'),
    path.join(vendorDir, 'three', 'build', 'three.core.js')
  ]
];

const dirCopies = [
  [
    path.join(nodeModulesDir, 'three', 'examples', 'jsm', 'postprocessing'),
    path.join(vendorDir, 'three', 'examples', 'jsm', 'postprocessing')
  ],
  [
    path.join(nodeModulesDir, 'three', 'examples', 'jsm', 'shaders'),
    path.join(vendorDir, 'three', 'examples', 'jsm', 'shaders')
  ]
];

for (const [src, dest] of fileCopies) {
  if (!fs.existsSync(src)) {
    console.error(`Missing vendor file: ${src}`);
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

for (const [src, dest] of dirCopies) {
  if (!fs.existsSync(src)) {
    console.error(`Missing vendor directory: ${src}`);
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(src, dest, { recursive: true, force: true });
}

console.log('Copied Three.js and Matter.js assets to public/vendor/');
