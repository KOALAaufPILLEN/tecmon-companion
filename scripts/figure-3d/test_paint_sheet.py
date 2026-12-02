"""Projection regressions: distinct view artwork must not mix or cross parts."""
import unittest
from unittest.mock import patch
import numpy as np
import paint_sheet as sheet
import fit_designs as fit


class ProjectionTest(unittest.TestCase):
    def setUp(self):
        self.settings = patch.multiple(sheet, VW=4, VH=4, HEAD=0, SHEET=(12, 8))
        self.settings.start()
        self.addCleanup(self.settings.stop)
        self.art = np.zeros((8, 12, 3), np.uint8)
        self.art[:4, :4] = (240, 0, 0)
        self.art[:4, 4:8] = (0, 0, 240)
        uv = np.full((4, 4, 2), 0.375)
        self.m = dict(part=np.full((4, 4), 2), P=np.zeros((4, 4, 3)),
                      N=np.tile([0.8, 0, 0.6], (4, 4, 1)),
                      diffuse=np.full((4, 4, 3), 37, np.uint8), centre=np.zeros(3), scale=1,
                      views=[('front', np.array([0, 0, -1.]), np.array([0, 1., 0]), np.array([1., 0, 0])),
                             ('side', np.array([-1., 0, 0]), np.array([0, 1., 0]), np.array([0, 0, -1.]))],
                      rendered=[(uv.copy(), np.zeros((4, 4))), (uv.copy(), np.zeros((4, 4)))])

    def test_one_visible_view_without_ghosting(self):
        atlas, coverage = sheet.to_atlas(self.m, self.art)
        np.testing.assert_array_equal(atlas, np.tile([0, 0, 240], (4, 4, 1)))
        self.assertEqual(coverage, 1)

    def test_occluded_side_does_not_donate_colour(self):
        self.m['rendered'][1][1][:] = -3
        atlas, _ = sheet.to_atlas(self.m, self.art)
        np.testing.assert_array_equal(atlas, np.tile([240, 0, 0], (4, 4, 1)))

    def test_other_part_cannot_donate_colour(self):
        self.m['part'][0, 0] = 11
        self.m['rendered'][1][0][:] = 0.125
        # Ear itself is seen from the side; the shell must instead use front.
        atlas, _ = sheet.to_atlas(self.m, self.art)
        np.testing.assert_array_equal(atlas[1:, 1:], np.tile([240, 0, 0], (3, 3, 1)))
        np.testing.assert_array_equal(atlas[0, 0], [0, 0, 240])

    def test_face_and_lights_keep_original_pixels(self):
        self.m['part'][0, 0] = 0
        self.m['part'][0, 1] = 16
        atlas, _ = sheet.to_atlas(self.m, self.art)
        np.testing.assert_array_equal(atlas[0, :2], np.full((2, 3), 37))

    def test_patch_rectangle_does_not_make_an_ear_into_a_face(self):
        uv = np.array([[0, 0], [1, 0], [0, 1]], np.float32)
        normals = np.tile([0, 0, 1.], (3, 1))
        diffuse = np.full((4, 4, 3), 30, np.uint8)
        glow = np.zeros_like(diffuse)
        box = ((0, 0, 4, 4), np.ones((4, 4), bool))
        with patch.object(fit, 'S', 4):
            ear, _, _ = fit.rasterize(np.tile([-.62, .82, 0], (3, 1)), normals, uv,
                                      np.array([[0, 1, 2]]), diffuse, glow, box)
            face, _, _ = fit.rasterize(np.tile([0, .66, .6], (3, 1)), normals, uv,
                                       np.array([[0, 1, 2]]), diffuse, glow, box)
        self.assertGreater(ear[0, 0], 0)
        self.assertEqual(face[0, 0], 0)


if __name__ == '__main__':
    unittest.main()
