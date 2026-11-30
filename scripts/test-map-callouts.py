"""Synthetic geometry tests; no CS2 installation or radar assets required."""
import importlib.util
from pathlib import Path
import unittest

def load(name, file):
    spec=importlib.util.spec_from_file_location(name,Path(__file__).with_name(file))
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module);return module

extract=load('extract','extract-map-callouts.py')
build=load('build','build-map-callouts.py')

class GeometryTests(unittest.TestCase):
    def test_equal_origins_have_different_brush_centres(self):
        origin=[635.125,652.5,1709.125]
        first=extract.transform([-95.3,-.1,0],origin,[0,0,0],[1,1,1])
        second=extract.transform([147.5,48.9,0],origin,[0,0,0],[1,1,1])
        self.assertNotEqual(first,second)
        self.assertAlmostEqual(first[0],539.825)
        self.assertAlmostEqual(second[0],782.625)

    def test_rotation_scale_and_translation(self):
        result=extract.transform([1,0,0],[10,20,30],[0,90,0],[2,3,4])
        for actual,expected in zip(result,[10,22,30]):self.assertAlmostEqual(actual,expected)
        result=extract.transform([1,0,0],[0,0,0],[90,0,0],[1,1,1])
        for actual,expected in zip(result,[0,0,-1]):self.assertAlmostEqual(actual,expected)

    def test_anchor_is_in_an_actual_hull_not_empty_space_between_regions(self):
        shapes=[{'center':[0,0,0],'volume':10},{'center':[100,0,0],'volume':10}]
        self.assertIn(build.anchor(shapes),shapes)
        self.assertNotEqual(build.anchor(shapes)['center'],[50,0,0])

    def test_parse_multiple_collision_hulls(self):
        text='m_vCentroid = [ 1, 2, 3 ] m_vMinBounds = [0,0,0] m_vMaxBounds = [2,4,6] m_flVolume = 48\n'
        result=extract.hulls(text+text.replace('[ 1, 2, 3 ]','[ 10, 20, 30 ]'))
        self.assertEqual(len(result),2);self.assertEqual(result[1]['localCenter'],[10,20,30])

if __name__=='__main__':unittest.main()
