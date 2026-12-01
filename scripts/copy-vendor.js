const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const nodeModulesDir = path.join(rootDir, 'node_modules');
const vendorDir = path.join(rootDir, 'public', 'vendor');

const filesToCopy = [
  ['matter-js/build/matter.min.js', 'matter/matter.min.js'],
  ['three/build/three.module.js', 'three/build/three.module.js'],
  ['three/build/three.core.js', 'three/build/three.core.js'],
  ['three/examples/jsm/postprocessing/EffectComposer.js', 'three/examples/jsm/postprocessing/EffectComposer.js'],
  ['three/examples/jsm/postprocessing/RenderPass.js', 'three/examples/jsm/postprocessing/RenderPass.js'],
  ['three/examples/jsm/postprocessing/UnrealBloomPass.js', 'three/examples/jsm/postprocessing/UnrealBloomPass.js'],
  ['three/examples/jsm/postprocessing/OutputPass.js', 'three/examples/jsm/postprocessing/OutputPass.js'],
  ['three/examples/jsm/postprocessing/Pass.js', 'three/examples/jsm/postprocessing/Pass.js'],
  ['three/examples/jsm/postprocessing/ShaderPass.js', 'three/examples/jsm/postprocessing/ShaderPass.js'],
  ['three/examples/jsm/postprocessing/MaskPass.js', 'three/examples/jsm/postprocessing/MaskPass.js'],
  ['three/examples/jsm/shaders/CopyShader.js', 'three/examples/jsm/shaders/CopyShader.js'],
  ['three/examples/jsm/shaders/LuminosityHighPassShader.js', 'three/examples/jsm/shaders/LuminosityHighPassShader.js'],
  ['three/examples/jsm/shaders/OutputShader.js', 'three/examples/jsm/shaders/OutputShader.js']
];

fs.rmSync(vendorDir, { recursive: true, force: true });

for (const [srcRel, destRel] of filesToCopy) {
  const src = path.join(nodeModulesDir, ...srcRel.split('/'));
  const dest = path.join(vendorDir, ...destRel.split('/'));
  if (!fs.existsSync(src)) {
    console.error(`Missing vendor file: ${src}`);
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

console.log(`Copied ${filesToCopy.length} browser vendor files to public/vendor/`);
