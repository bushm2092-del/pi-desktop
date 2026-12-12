import argparse
from contextlib import ExitStack
import fcntl
import hashlib
import io
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile


def bundle_name(html):
    bundles = re.findall(rb'src="\./(assets/index-[A-Za-z0-9_-]+\.js)"', html)
    if len(bundles) != 1:
        raise ValueError("Expected one Web entry bundle in index.html")
    return bundles[0].decode()


def fetch(path=""):
    return subprocess.check_output(
        ["curl", "-fsS", "--max-time", "12", "--resolve", "learn-codex.tech:443:127.0.0.1",
         "https://learn-codex.tech/pi/" + path]
    )


def retain_assets(previous, stage):
    assets = previous / "assets"
    for source in assets.rglob("*"):
        destination = stage / "assets" / source.relative_to(assets)
        if source.is_file() and not source.is_symlink():
            destination.parent.mkdir(parents=True, exist_ok=True)
            try:
                destination.hardlink_to(source)
            except FileExistsError:
                pass
            except PermissionError:
                shutil.copyfile(source, destination)


def switch(current, release):
    with tempfile.TemporaryDirectory(dir=current.parent, prefix=".switch-") as work:
        link = Path(work) / "current"
        link.symlink_to(release)
        os.replace(link, current)


def deploy(root, digest, archive, check, read_public=fetch):
    if not re.fullmatch(r"[a-f0-9]{64}", digest) or hashlib.sha256(archive).hexdigest() != digest:
        raise ValueError("Web archive checksum does not match")
    releases = root / "releases"
    current = root / "current"
    target = releases / digest
    with ExitStack() as lock:
        descriptor = os.open(root, os.O_RDONLY)
        lock.callback(os.close, descriptor)
        fcntl.flock(descriptor, fcntl.LOCK_EX)
        previous = current.resolve(strict=True)
        if previous.parent != releases.resolve():
            raise ValueError("current must point to a directory under releases")
        previous_index = bundle_name((previous / "index.html").read_bytes())
        previous_bundle = (previous / previous_index).read_bytes()
        with tempfile.TemporaryDirectory(dir=releases, prefix=".incoming-") as work:
            stage = Path(work) / "web"
            stage.mkdir(mode=0o755)
            with tarfile.open(fileobj=io.BytesIO(archive), mode="r:gz") as source:
                source.extractall(stage, filter="data")
            index = bundle_name((stage / "index.html").read_bytes())
            bundle = (stage / index).read_bytes()
            if not bundle or bundle_name(read_public()) != previous_index:
                raise ValueError("Could not verify the staged bundle or the current HTTPS route")
            if check:
                print(f"Verified staging for {index}. Current release {previous.name}.")
                return
            if target != previous:
                if not target.exists():
                    retain_assets(previous, stage)
                    stage.rename(target)
                switch(current, target)
        try:
            if bundle_name(read_public()) != index or read_public(index) != bundle:
                raise RuntimeError("HTTPS is not serving the activated Web release")
            if read_public(previous_index) != previous_bundle:
                raise RuntimeError("The previous Web bundle is no longer available")
        except BaseException:
            if current.resolve() == target and target != previous:
                switch(current, previous)
                print(f"Restored Web release {previous.name}", file=sys.stderr)
            raise
    print(f"Web release {digest} is live at https://learn-codex.tech/pi/")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("digest")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    deploy(Path("/srv/pi-desktop-web"), args.digest, sys.stdin.buffer.read(), args.check)
