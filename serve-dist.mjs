import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDir = dirname(fileURLToPath(import.meta.url));
const distDir = resolve(projectDir, 'dist');
const host = '127.0.0.1';
const port = Number.parseInt(process.env.PRINCEN_PORT ?? '3000', 10);

const contentTypes = new Map([
	['.css', 'text/css; charset=utf-8'],
	['.html', 'text/html; charset=utf-8'],
	['.ico', 'image/x-icon'],
	['.jpeg', 'image/jpeg'],
	['.jpg', 'image/jpeg'],
	['.js', 'text/javascript; charset=utf-8'],
	['.json', 'application/json; charset=utf-8'],
	['.png', 'image/png'],
	['.svg', 'image/svg+xml; charset=utf-8'],
	['.webp', 'image/webp'],
]);

if (!existsSync(resolve(distDir, 'index.html'))) {
	throw new Error('Mapa dist ne vsebuje index.html. Najprej zaženi npm run build.');
}

function sendFile(response, filePath) {
	response.writeHead(200, {
		'Cache-Control': 'no-cache',
		'Content-Type': contentTypes.get(extname(filePath).toLowerCase()) ?? 'application/octet-stream',
	});
	createReadStream(filePath).pipe(response);
}

const server = createServer((request, response) => {
	if (request.url === '/__princen_health') {
		response.writeHead(200, {
			'Cache-Control': 'no-store',
			'Content-Type': 'application/json; charset=utf-8',
		});
		response.end(JSON.stringify({ app: 'parallelogram-shear-solver', status: 'ok' }));
		return;
	}

	let pathname;
	try {
		pathname = decodeURIComponent(new URL(request.url ?? '/', `http://${host}:${port}`).pathname);
	} catch {
		response.writeHead(400);
		response.end('Neveljaven naslov.');
		return;
	}

	const requestedPath = pathname === '/' ? '/index.html' : pathname;
	let filePath = resolve(distDir, `.${requestedPath}`);
	if (filePath !== distDir && !filePath.startsWith(`${distDir}${sep}`)) {
		response.writeHead(403);
		response.end('Dostop zavrnjen.');
		return;
	}

	if (existsSync(filePath) && statSync(filePath).isDirectory()) {
		filePath = resolve(filePath, 'index.html');
	}
	if (!existsSync(filePath) || !statSync(filePath).isFile()) {
		filePath = resolve(distDir, 'index.html');
	}
	sendFile(response, filePath);
});

server.listen(port, host, () => {
	process.stdout.write(`Princenov model: http://${host}:${port}/\n`);
});

