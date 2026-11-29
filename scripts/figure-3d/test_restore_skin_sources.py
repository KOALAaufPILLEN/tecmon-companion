import hashlib
import json
from pathlib import Path
import tempfile
import unittest
import restore_skin_sources as restore


class SourceArchiveTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.art = Path(self.temp.name)
        self.old_art = restore.ART
        restore.ART = self.art
        self.addCleanup(setattr, restore, 'ART', self.old_art)
        self.addCleanup(self.temp.cleanup)
        self.archive = self.art / 'source-archive'
        self.archive.mkdir()
        self.data = b'\x89PNG\r\n\x1a\nunchanged original bytes\0\xff'
        self.part = self.archive / 'test-v2.000.part'
        self.part.write_bytes(self.data)
        self.item = {'path': 'sources/test-v2.png', 'size': len(self.data),
                     'sha256': hashlib.sha256(self.data).hexdigest(),
                     'parts': [{'file': self.part.name, 'sha256': hashlib.sha256(self.data).hexdigest()}]}
        self.write_manifest()

    def write_manifest(self):
        (self.archive / 'manifest.json').write_text(json.dumps({'version': 1, 'images': [self.item]}))

    def test_restore_is_byte_exact_and_repeatable(self):
        self.assertEqual(restore.restore_sources(), 1)
        target = self.art / self.item['path']
        self.assertEqual(target.read_bytes(), self.data)
        before = target.stat().st_mtime_ns
        restore.restore_sources()
        self.assertEqual(target.stat().st_mtime_ns, before)

    def test_corrupt_part_creates_no_original(self):
        self.part.write_bytes(b'corrupt')
        with self.assertRaises(ValueError):
            restore.restore_sources()
        self.assertFalse((self.art / self.item['path']).exists())

    def test_changed_original_is_preserved(self):
        restore.restore_sources()
        target = self.art / self.item['path']
        target.write_bytes(b'user original')
        with self.assertRaises(ValueError):
            restore.restore_sources()
        self.assertEqual(target.read_bytes(), b'user original')

    def test_paths_cannot_leave_archive(self):
        for name in ('../outside.png', '/outside.png', 'sources/../../outside.png'):
            self.item['path'] = name
            self.write_manifest()
            with self.assertRaises(ValueError):
                restore.restore_sources()


if __name__ == '__main__':
    unittest.main()
