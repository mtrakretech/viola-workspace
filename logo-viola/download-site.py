"""Read-only SSH backup; never prints application secrets."""
import pathlib
import subprocess
import tarfile
import sqlite3
import shutil

root = pathlib.Path(__file__).resolve().parent
backup = root / 'backups'
backup.mkdir(exist_ok=True)
ssh = ['ssh', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', 'viola']
archive = backup / 'logo.violakrd.com-full.tar.gz'
with archive.open('wb') as out:
    subprocess.run(ssh + ['tar -czf - -C /home/u621208804/domains/logo.violakrd.com .'], stdout=out, check=True)
print(f'Full site archive downloaded: {archive.stat().st_size:,} bytes')
# The live database uses WAL: use SQLite online backup, not a raw file copy.
remote = """import sqlite3,tempfile,os,sys
fd,p=tempfile.mkstemp(suffix='.sqlite');os.close(fd)
try:
 s=sqlite3.connect('file:/home/u621208804/domains/logo.violakrd.com/private-data/logo-questionnaire.sqlite?mode=ro',uri=True)
 d=sqlite3.connect(p);s.backup(d);d.close();s.close()
 with open(p,'rb') as f: shutil_copy = sys.stdout.buffer.write(f.read())
finally: os.unlink(p)
"""
import shlex
db = backup / 'logo-questionnaire.sqlite'
with db.open('wb') as out:
    subprocess.run(ssh + ['python3 -c ' + shlex.quote(remote)], stdout=out, check=True)
con = sqlite3.connect(db)
assert con.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
with (backup / 'logo-questionnaire.sql').open('w', encoding='utf-8', newline='\n') as out:
    for line in con.iterdump():
        out.write(line + '\n')
tables = con.execute("SELECT count(*) FROM sqlite_master WHERE type='table'").fetchone()[0]
con.close()
# Extract only original app source into the workspace; full deployed files stay archived.
with tarfile.open(archive, 'r:gz') as tar:
    prefix = './hbuilds/last-source/'
    for member in tar.getmembers():
        if member.isfile() and member.name.startswith(prefix):
            relative = pathlib.PurePosixPath(member.name[len(prefix):])
            if '..' in relative.parts:
                raise ValueError('Unsafe archive path')
            target = root.joinpath(*relative.parts)
            if target.exists():
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            with tar.extractfile(member) as src, target.open('wb') as dst:
                shutil.copyfileobj(src, dst)
print(f'Source extracted. Consistent SQLite snapshot verified; SQL exported ({tables} tables).')
