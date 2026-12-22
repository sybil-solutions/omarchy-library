#!/usr/bin/env python3
"""Materialize the pinned sybil-library-registry release into plugin runtime files."""
import argparse
import hashlib
import json
import os
import shutil
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MARKER = "// ---- Library edition -------------------------------------------------------"
DOC_FILES = ("LICENSES.md", "SOURCE-STATUS.md")


def lock_data():
    return json.loads((ROOT / "registry.lock.json").read_text(encoding="utf-8"))


def fetch(url, timeout=180):
    request = urllib.request.Request(url, headers={"User-Agent": "omarchy-library-registry-sync/1.0"})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return response.read()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def asset(name, lock, release_dir):
    expected = lock["assets"][name]
    data = ((release_dir / name).read_bytes() if release_dir else
            fetch(f"https://github.com/{lock['repository']}/releases/download/{lock['version']}/{name}?sha={expected['sha256'][:12]}"))
    if len(data) != expected["bytes"] or digest(data) != expected["sha256"]:
        raise SystemExit(f"{name}: digest differs from registry.lock.json")
    return data


def sync(release_dir=None):
    lock = lock_data()
    model_tail = asset("model-tail.js", lock, release_dir).decode("utf-8")
    docs = {name: asset(name, lock, release_dir) for name in DOC_FILES}
    manifest = json.loads(asset("manifest.json", lock, release_dir).decode("utf-8"))
    if manifest["archive"]["sha256"] != lock["assets"]["library-content.tar.gz"]["sha256"]:
        raise SystemExit("manifest archive digest disagrees with registry.lock.json")
    with tempfile.TemporaryDirectory(prefix="omarchy-registry-") as raw_temp:
        temp = Path(raw_temp)
        archive = temp / "library-content.tar.gz"
        archive.write_bytes(asset("library-content.tar.gz", lock, release_dir))
        content = temp / "content"
        content.mkdir()
        with tarfile.open(archive, "r:gz") as tar:
            for member in tar.getmembers():
                target = (content / member.name).resolve()
                if not str(target).startswith(str(content.resolve()) + os.sep):
                    raise SystemExit(f"unsafe archive path {member.name}")
            tar.extractall(content, filter="data")
        for entry in manifest["files"]:
            path = content / entry["path"]
            if not path.is_file() or path.stat().st_size != entry["bytes"] or digest(path.read_bytes()) != entry["sha256"]:
                raise SystemExit(f"release content differs from manifest: {entry['path']}")
        shelf = json.loads((content / "data/library.json").read_text(encoding="utf-8"))
        model_path = ROOT / "Model.js"
        original = model_path.read_text(encoding="utf-8")
        prefix = original[:original.index(MARKER)] if MARKER in original else original
        if not model_tail.startswith(MARKER):
            raise SystemExit("model-tail.js lacks library marker")

        stage = Path(tempfile.mkdtemp(dir=ROOT, prefix=".registry-stage-"))
        backup = Path(tempfile.mkdtemp(dir=ROOT, prefix=".registry-backup-"))
        applied = []
        try:
            (stage / "data").mkdir()
            shutil.copyfile(content / "data/library.json", stage / "data/library.json")
            for row in shelf["books"]:
                edition = row["id"]
                source = content / "data" / edition / "all.json"
                if not source.is_file():
                    raise SystemExit(f"release lacks edition {edition}")
                target = stage / "data" / edition
                target.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(source, target / "all.json")
            (stage / "assets").mkdir()
            shutil.copytree(content / "assets/covers", stage / "assets/covers")
            (stage / "Model.js").write_text(prefix + model_tail, encoding="utf-8")
            for name, data in docs.items():
                (stage / name).write_bytes(data)
            targets = [(stage / "data", ROOT / "data"), (stage / "assets/covers", ROOT / "assets/covers"),
                       (stage / "Model.js", ROOT / "Model.js")]
            targets += [(stage / name, ROOT / name) for name in DOC_FILES]
            for staged, target in targets:
                held = None
                if target.exists():
                    held = backup / target.relative_to(ROOT)
                    held.parent.mkdir(parents=True, exist_ok=True)
                    os.replace(target, held)
                target.parent.mkdir(parents=True, exist_ok=True)
                os.replace(staged, target)
                applied.append((target, held))
        except BaseException:
            for target, held in reversed(applied):
                if target.exists():
                    shutil.rmtree(target) if target.is_dir() else target.unlink()
                if held is not None:
                    os.replace(held, target)
            raise
        finally:
            shutil.rmtree(stage, ignore_errors=True)
            shutil.rmtree(backup, ignore_errors=True)
    print(f"synced {lock['version']}: {manifest['books']} books, {manifest['parts']} parts into {ROOT}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--release-dir", type=Path)
    args = parser.parse_args()
    sync(args.release_dir)


if __name__ == "__main__":
    main()
