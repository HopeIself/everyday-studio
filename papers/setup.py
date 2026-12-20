"""Install the pinned PDF.js distribution and its notices into the local build."""
from pathlib import Path
import io, hashlib, tarfile, base64, urllib.request

VERSION = "6.5.438"
DIGEST = "vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA=="
out = Path(__file__).parent / "web/vendor"
with urllib.request.urlopen(f"https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-{VERSION}.tgz", timeout=90) as res:
    data = res.read()
if hashlib.sha512(data).digest() != base64.b64decode(DIGEST):
    raise ValueError("Unexpected PDF.js digest")
with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tar:
    for member in tar:
        if not member.isfile():
            continue
        rel = Path(member.name).relative_to("package")
        if rel.as_posix() in ("build/pdf.min.mjs","build/pdf.worker.min.mjs"):
            rel = Path(rel.name)
        elif rel.parts[0] not in ("cmaps","standard_fonts","wasm","iccs","LICENSE"):
            continue
        dest = (out / rel).resolve()
        dest.relative_to(out.resolve())
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(tar.extractfile(member).read())
print("PDF.js", VERSION, "ready")
