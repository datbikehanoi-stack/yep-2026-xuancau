import { cpSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
function copyStaticPages() {
    return {
        name: 'copy-static-pages',
        closeBundle: function () {
            var outDir = resolve(process.cwd(), 'dist');
            for (var _i = 0, _a = ['home', 'luckydraw']; _i < _a.length; _i++) {
                var folder = _a[_i];
                var source = resolve(process.cwd(), folder);
                var target = resolve(outDir, folder);
                if (existsSync(source))
                    cpSync(source, target, { recursive: true });
            }
        },
    };
}
export default defineConfig({
    plugins: [react(), copyStaticPages()],
    build: {
        rollupOptions: {
            input: {
                main: resolve(process.cwd(), 'index.html'),
                checkin: resolve(process.cwd(), 'checkin/index.html'),
                stage: resolve(process.cwd(), 'stage/index.html'),
                minigame: resolve(process.cwd(), 'minigame/index.html'),
            },
        },
    },
});
