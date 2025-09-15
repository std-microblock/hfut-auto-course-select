const esbuild = require('esbuild');
const fs = require('fs');

const rebuild = () => esbuild.build({
    entryPoints: ['src/index.ts'],
    bundle: true,
    minify: true,
    sourcemap: true,
    outfile: 'dist/bundle.js',
    loader: {
        '.css': 'text',
    },
    banner: {
        js:
            `
// ==UserScript==
// @name         自动抢课
// @version      1
// @author       mb
// @match        https://jxglstu.hfut.edu.cn/eams5-student/**
// @icon         https://www.google.com/s2/favicons?sz=64&domain=hfut.edu.cn
// @grant        none
// ==/UserScript==
`
    }
}).catch(() => process.exit(1));
const watch = process.argv.includes('--watch');
if (watch) {
    fs.watch('src', { recursive: true }, (eventType, filename) => {
        console.log(`${filename} changed, rebuilding...`);
        rebuild().then(() => console.log('Rebuild complete'));
    })
} else {
    rebuild();
}

