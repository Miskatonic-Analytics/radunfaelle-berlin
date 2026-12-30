"""Zeigt die Seite lokal: python3 starten.py -> http://127.0.0.1:8140/
Nur auf diesem Rechner erreichbar. Lange Warteschlange, weil die Seite viele kleine Dateien zugleich laedt."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class Seite(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, *_):
        pass


class Server(ThreadingHTTPServer):
    request_queue_size = 128


if __name__ == '__main__':
    ordner = str(Path(__file__).resolve().parent / 'seite')
    with Server(('127.0.0.1', 8140), partial(Seite, directory=ordner)) as s:
        print('http://127.0.0.1:8140/')
        try:
            s.serve_forever()
        except KeyboardInterrupt:
            pass
