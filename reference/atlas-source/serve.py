"""Loopback-only study library, with byte ranges for the large reference textbook."""
import argparse
import http.client
import re
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"
PORT = 18765
SIGNATURE = b"Morphology Atlas local v1"

class AtlasServer(ThreadingHTTPServer):
    # The browser may request multiple layers of a volume at the same time.
    request_queue_size = 64


class Handler(SimpleHTTPRequestHandler):
    def send_head(self):
        path = urlsplit(self.path).path
        self.byte_count = None
        if path == "/atlas-health":
            from io import BytesIO
            self.send_response(200)
            self.send_header("Content-Length", str(len(SIGNATURE)))
            self.end_headers()
            return BytesIO(SIGNATURE)
        if path == "/library/openstax-ap2e.pdf":
            file = ROOT / "library" / "openstax-ap2e.pdf"
            if not file.is_file():
                self.send_error(404)
                return None
            size = file.stat().st_size
            start, end = 0, size - 1
            partial_content = self.headers.get("Range")
            if partial_content:
                match = re.fullmatch(r"bytes=(\d*)-(\d*)", partial_content)
                if match and any(match.groups()):
                    first, last = match.groups()
                    if first:
                        start = int(first)
                        end = min(int(last), end) if last else end
                    else:
                        start = max(0, size - int(last))
                else:
                    start = size
                if not 0 <= start <= end < size:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.end_headers()
                    return None
            stream = file.open("rb")
            stream.seek(start)
            self.byte_count = end - start + 1
            self.send_response(206 if partial_content else 200)
            self.send_header("Content-Type", "application/pdf")
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(self.byte_count))
            if partial_content:
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.end_headers()
            return stream
        return super().send_head()

    def list_directory(self, path):
        self.send_error(403)
        return None

    def copyfile(self, source, outputfile):
        try:
            if self.byte_count is None:
                return super().copyfile(source, outputfile)
            remaining = self.byte_count
            while remaining:
                chunk = source.read(min(remaining, 256 * 1024))
                if not chunk:
                    break
                outputfile.write(chunk)
                remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    url = f"http://{HOST}:{PORT}/"
    try:
        server = AtlasServer((HOST, PORT), partial(Handler, directory=str(ROOT)))
    except OSError:
        try:
            conn = http.client.HTTPConnection(HOST, PORT, timeout=2)
            conn.request("GET", "/atlas-health")
            existing = conn.getresponse().read() == SIGNATURE
            conn.close()
        except OSError:
            existing = False
        if not existing:
            raise SystemExit(f"Port {PORT} is in use. Close the other program and retry.")
        if not args.no_browser:
            webbrowser.open(url)
        return
    print(f"Anatomy Atlas is ready at {url}\nKeep this window open while studying.", flush=True)
    if not args.no_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
