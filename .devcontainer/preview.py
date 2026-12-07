"""Serve the public demo from the repository root on the Codespaces loopback."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
import argparse
import functools

ROOT = Path(__file__).resolve().parent.parent


class PreviewHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        segments = unquote(urlsplit(self.path).path).split("/")
        if any(segment.startswith(".") for segment in segments if segment):
            self.send_error(404)
            return None
        try:
            target = Path(self.translate_path(self.path)).resolve()
            if not target.is_relative_to(ROOT):
                self.send_error(404)
                return None
        except (OSError, ValueError):
            self.send_error(404)
            return None
        if target.is_dir() and not (target / "index.html").is_file():
            self.send_error(404)
            return None
        return super().send_head()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    handler = functools.partial(PreviewHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print(f"Morphology Atlas preview: http://127.0.0.1:{server.server_port}", flush=True)
        server.serve_forever()
