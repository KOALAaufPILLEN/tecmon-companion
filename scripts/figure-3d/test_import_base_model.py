import unittest
import numpy as np
from import_base_model import isolate_visor, TEX


class IsolatedVisorTest(unittest.TestCase):
    def test_shared_vertices_split_without_changing_geometry_or_rear_uvs(self):
        pos=np.array([[0,0,0],[1,0,0],[0,1,0],[1,1,-1.]],float)
        normals=np.tile([0.,0.,1.],(4,1))
        uv=np.array([[.1,.1],[.9,.1],[.1,.9],[.9,.9]])
        tri=np.array([[0,1,2],[1,3,2]])
        diffuse=np.full((TEX,TEX,3),[230,130,50],np.uint8)
        mr=np.full_like(diffuse,[255,190,20])
        screen=pos[:,:2]*100
        p,n,u,t,source,d,m=isolate_visor(pos,normals,uv,tri,np.array([True,False]),screen,(0,100,0,100),diffuse,mr)
        np.testing.assert_array_equal(p[t],pos[tri])
        np.testing.assert_array_equal(n[t],normals[tri])
        np.testing.assert_array_equal(t[1],tri[1])
        self.assertTrue(set(t[0]).isdisjoint(set(t[1])))
        self.assertLessEqual(u[t[1],1].max(),.734375)
        self.assertGreaterEqual(u[t[0],1].min(),.755)
        np.testing.assert_array_equal(source[t],uv[tri])
        np.testing.assert_array_equal(d[800,500],[16,10,26])
        np.testing.assert_array_equal(d[200,500],diffuse[200,500])
        np.testing.assert_array_equal(diffuse[800,500],[230,130,50])
        np.testing.assert_array_equal(tri,[[0,1,2],[1,3,2]])

    def test_missing_glass_is_rejected(self):
        with self.assertRaisesRegex(ValueError,'No front glass'):
            isolate_visor(np.zeros((3,3)),np.zeros((3,3)),np.zeros((3,2)),np.array([[0,1,2]]),np.array([False]),np.zeros((3,2)),(0,1,0,1),None,None)


if __name__=='__main__':unittest.main()
