import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import browserslist from 'browserslist'
import { browserslistToTargets } from 'lightningcss'
import { marked } from 'marked'

const TEMPLATE = resolve(import.meta.dirname, 'src/_resume.html')
const MARKDOWN = resolve(import.meta.dirname, 'src/resume.md')

/**
 * Dev only -- serve the resume at `/` from the same template + markdown
 * that `build.js` uses, but link the stylesheet instead of inlining it,
 * so vite can process it with lightningcss and hot reload it.
 */
function resumePage ():Plugin {
    return {
        name: 'resume-page',
        apply: 'serve',
        configureServer (server) {
            server.watcher.add([TEMPLATE, MARKDOWN])
            server.watcher.on('change', file => {
                if (file === TEMPLATE || file === MARKDOWN) {
                    server.ws.send({ type: 'full-reload' })
                }
            })

            server.middlewares.use(async (req, res, next) => {
                const path = (req.url ?? '').split('?')[0]
                if (path !== '/' && path !== '/index.html') return next()

                try {
                    const [template, md] = await Promise.all([
                        readFile(TEMPLATE, 'utf8'),
                        readFile(MARKDOWN, 'utf8')
                    ])
                    const body = await marked.parse(md)
                    const html = template
                        .replace(
                            '<style></style>',
                            '<link rel="stylesheet" href="/src/style.css">'
                        )
                        .replace('</body>', body + '</body>')

                    res.setHeader('Content-Type', 'text/html')
                    res.end(await server.transformIndexHtml(req.url!, html))
                } catch (err) {
                    next(err)
                }
            })
        }
    }
}

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [resumePage()],
    // `public/` is the build output, not static assets
    publicDir: false,
    css: {
        transformer: 'lightningcss',
        lightningcss: {
            targets: browserslistToTargets(browserslist('>= 0.25%')),
        },
    },
    server: {
        port: 8888,
        host: true,
        open: true,
    },
})
