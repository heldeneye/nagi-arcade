// One portable file. All maps, shaders and game art also work with a file:// URL.
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync } from 'node:fs'

const notices=['LICENSE','THIRD_PARTY_NOTICES.txt']
  .map(file=>readFileSync(new URL(file,import.meta.url),'utf8'))
  .join('\n')

export default defineConfig({
  base: './',
  plugins: [viteSingleFile(),{
    name:'standalone-licenses',
    apply:'build',
    transformIndexHtml(html) {
      return html.replace('</html>','<!--\n'+notices+'\n-->\n</html>')
    },
  }],
  server: { port: 4177, strictPort: true },
  build: {
    target: 'es2020',
    modulePreload:false,
    assetsInlineLimit: 30 * 1024 * 1024,
    cssCodeSplit: false,
    reportCompressedSize: false,
  },
})
