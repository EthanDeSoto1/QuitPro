import { readFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import { extname, join } from 'node:path'

const contentTypes: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
}

export class AppServer {
  private server: Server
  private sockets = new Set<Socket>()
  private deployNumber = 1

  constructor() {
    this.server = createServer(async (request, response) => {
      const path = new URL(request.url ?? '/', 'http://localhost').pathname
      const file = extname(path) ? path : '/index.html'
      try {
        let body = await readFile(join('dist', file))
        if (file === '/sw.js') {
          body = Buffer.concat([body, Buffer.from(`\nself.deployNumber=${this.deployNumber}`)])
        }
        response.setHeader('Content-Type', contentTypes[extname(file)] ?? 'text/plain')
        response.setHeader('Cache-Control', 'no-cache')
        response.end(body)
      } catch {
        response.statusCode = 404
        response.end()
      }
    })
    this.server.on('connection', (socket) => {
      this.sockets.add(socket)
      socket.on('close', () => this.sockets.delete(socket))
    })
  }

  async start(): Promise<string> {
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve))
    return `http://localhost:${(this.server.address() as AddressInfo).port}`
  }

  deployNewVersion() {
    this.deployNumber += 1
  }

  async stop() {
    if (!this.server.listening) return
    const closed = new Promise((resolve) => this.server.close(resolve))
    this.sockets.forEach((socket) => socket.destroy())
    await closed
  }
}
