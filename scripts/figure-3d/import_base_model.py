"""Build a bounded TecMon runtime pack from a self-contained, single-material GLB.

Offline developer tool; never opens Meshy jobs or edits source models. Requires
numpy, scipy, Pillow and gltfpack 1.3.0. Pass the gltfpack executable command as
--gltfpack (e.g. "node output/model-tools/node_modules/gltfpack/cli.js").
Review front/back/native renders before publishing a new immutable package ID.
"""
import argparse, hashlib, io, json, shlex, struct, subprocess, tempfile, zipfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
import faces

TEX = 1024

def glb(path):
    raw = Path(path).read_bytes()
    if raw[:4] != b'glTF': raise ValueError('Not a GLB')
    n = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20+n]); binary = raw[28+n:]
    if len(doc['meshes']) != 1 or len(doc['meshes'][0]['primitives']) != 1:
        raise ValueError('Expected exactly one primitive; merge/bake materials first')
    if any('uri' in v for v in doc.get('buffers', []) + doc.get('images', [])):
        raise ValueError('External resources are not supported')
    def acc(i):
        a = doc['accessors'][i]; v = doc['bufferViews'][a['bufferView']]
        dtype = {5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']]
        width = {'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
        size = np.dtype(dtype).itemsize; offset = v.get('byteOffset',0)+a.get('byteOffset',0)
        return np.ndarray((a['count'],width), dtype, binary, offset,
                          (v.get('byteStride',size*width),size)).copy()
    def texture(info, default):
        if not info: return Image.new('RGB',(TEX,TEX),default)
        img = doc['images'][doc['textures'][info['index']]['source']]
        v = doc['bufferViews'][img['bufferView']]; o = v.get('byteOffset',0)
        return Image.open(io.BytesIO(binary[o:o+v['byteLength']])).convert('RGB').resize((TEX,TEX),Image.Resampling.LANCZOS)
    p = doc['meshes'][0]['primitives'][0]; attrs = p['attributes']
    material = doc['materials'][p.get('material',0)]; pbr = material['pbrMetallicRoughness']
    if not pbr.get('baseColorTexture'): raise ValueError('Base colour texture required')
    return (acc(attrs['POSITION']).astype(float), acc(attrs['NORMAL']).astype(float),
            acc(attrs['TEXCOORD_0']).astype(float), acc(p['indices']).reshape(-1,3).astype(int),
            texture(pbr.get('baseColorTexture'),(255,255,255)),
            texture(pbr.get('metallicRoughnessTexture'),(255,128,0)), pbr)

def raster(coords, tri, values, size, depth=None):
    """Barycentric raster; nearest front surface wins when depth is supplied."""
    out = np.zeros((size,size,values.shape[1]),np.float32)
    zbuf = np.full((size,size),-np.inf); hit = np.zeros((size,size),bool)
    for a,b,c in tri:
        pts = coords[[a,b,c]]; lo = np.maximum(0,np.floor(pts.min(0)).astype(int)); hi = np.minimum(size-1,np.ceil(pts.max(0)).astype(int))
        if np.any(hi<lo): continue
        ax,ay = pts[0]; bx,by = pts[1]; cx,cy = pts[2]
        area = (bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
        if abs(area)<1e-8: continue
        yy,xx = np.mgrid[lo[1]:hi[1]+1,lo[0]:hi[0]+1]; px=xx+.5; py=yy+.5
        w0=((bx-px)*(cy-py)-(by-py)*(cx-px))/area; w1=((cx-px)*(ay-py)-(cy-py)*(ax-px))/area; w2=1-w0-w1
        valid=(w0>=-1e-5)&(w1>=-1e-5)&(w2>=-1e-5)
        z=w0*depth[a]+w1*depth[b]+w2*depth[c] if depth is not None else np.zeros_like(w0)
        valid &= z>=zbuf[yy,xx]
        weights=np.stack((w0,w1,w2),axis=-1)
        vals=weights@values[[a,b,c]]
        out[yy[valid],xx[valid]]=vals[valid]; zbuf[yy[valid],xx[valid]]=z[valid];hit[yy[valid],xx[valid]]=True
    return out,hit,zbuf

def png(im):
    out=io.BytesIO();im.save(out,'PNG',optimize=True);return out.getvalue()

def isolate_visor(pos,nrm,uv,tri,face_tri,screen,bounds,diffuse,mr):
    """Split front-glass vertices into a dedicated atlas strip. Shell UVs stay
    together in the upper strip; no animated texel can be shared with the rear.
    Geometry, normals and triangle winding remain unchanged.
    """
    x0,x1,y0,y1=bounds
    selected=np.unique(tri[face_tri])
    if not len(selected):raise ValueError('No front glass triangles to isolate')
    count=len(pos);remap=np.arange(count);remap[selected]=np.arange(count,count+len(selected))
    result_tri=tri.copy();result_tri[face_tri]=remap[tri[face_tri]]
    result_pos=np.vstack((pos,pos[selected]));result_nrm=np.vstack((nrm,nrm[selected]))
    source_uv=np.vstack((uv,uv[selected]));result_uv=source_uv.copy();result_uv[:,1]*=.734375
    result_uv[count:,0]=.005+.99*np.clip((screen[selected,0]-x0)/max(1,x1-x0),0,1)
    result_uv[count:,1]=.755+.24*np.clip((screen[selected,1]-y0)/max(1,y1-y0),0,1)
    new_diffuse=np.full_like(diffuse,[16,10,26]);new_mr=np.full_like(mr,[255,128,0])
    new_diffuse[:752]=np.array(Image.fromarray(diffuse).resize((TEX,752),Image.Resampling.LANCZOS))
    new_mr[:752]=np.array(Image.fromarray(mr).resize((TEX,752),Image.Resampling.LANCZOS))
    return result_pos,result_nrm,result_uv,result_tri,source_uv,new_diffuse,new_mr

def build(args):
    source=Path(args.source); out=Path(args.output); out.parent.mkdir(parents=True,exist_ok=True)
    source_data=source.read_bytes(); original=glb(source)
    with tempfile.TemporaryDirectory() as td:
        reduced=Path(td)/'reduced.glb'
        ratio=min(1,args.triangles/len(original[3]))
        flags=['-sa'] if args.simplification=='aggressive' else ['-sp','-se','0.02']
        subprocess.run(shlex.split(args.gltfpack,posix=True)+['-i',str(source),'-o',str(reduced),'-si',str(ratio),*flags,'-noq','-kv'],check=True)
        pos,nrm,uv,tri,diffuse,mr,pbr=glb(reduced)
    if len(tri)>40000: raise ValueError('Runtime budget exceeded')
    # Keep the original desktop camera framing and model-space painting range.
    lo=pos.min(0);hi=pos.max(0);s=min(1.9/(hi[0]-lo[0]),1.30/(hi[1]-lo[1]))
    pos=(pos-(lo+hi)/2)*s+np.array([0,.635,0])
    diffuse=np.array(diffuse);mr=np.array(mr)
    # Determine the actual front visor from visible black glass, then fill the
    # baked LED holes. Teeth stay outside this mask. Author reviews the mask.
    screen=np.stack(((pos[:,0]+1.05)/2.1*512,(1.40-pos[:,1])/1.55*512),axis=1)
    front,visible,depth=raster(screen,tri,uv,512,pos[:,2])
    col=diffuse[np.clip((front[:,:,1]*TEX).astype(int),0,TEX-1),np.clip((front[:,:,0]*TEX).astype(int),0,TEX-1)]
    yy,xx=np.mgrid[:512,:512]; central=((xx-256)/145)**2+((yy-255)/145)**2<1
    candidates=visible&central&(col.astype(int).sum(2)<args.dark)&(col[:,:,2].astype(float)>=col[:,:,1]*args.visor_blue_ratio)
    debug=col.copy();debug[~visible]=[24,20,34];debug[candidates]=[220,35,100]
    Image.fromarray(debug).save(out.with_suffix('.candidates.png'))
    labels,count=ndimage.label(candidates); sizes=np.bincount(labels.ravel());sizes[0]=0
    if count==0 or sizes.max()<1500: raise ValueError('Visor not found')
    glass_samples=labels==sizes.argmax()
    nearest_glass=ndimage.distance_transform_edt(~glass_samples,return_distances=False,return_indices=True)
    glass_depth=depth[nearest_glass[0],nearest_glass[1]]
    visor=ndimage.binary_fill_holes(glass_samples)
    visor=ndimage.binary_closing(visor,iterations=2)
    ys,xs=np.where(visor); x0,x1=xs.min(),xs.max();y0,y1=ys.min(),ys.max()
    world,covered,_=raster(uv*TEX,tri,pos,TEX)
    px=np.clip(((world[:,:,0]+1.05)/2.1*512).astype(int),0,511)
    py=np.clip(((1.40-world[:,:,1])/1.55*512).astype(int),0,511)
    protected=covered&visor[py,px]&(np.abs(world[:,:,2]-depth[py,px])<.025)
    mapping=np.zeros((TEX,TEX,3),np.uint8)
    mapping[:,:,0]=np.clip((px-x0)/max(1,x1-x0)*255,0,255).astype(np.uint8)
    mapping[:,:,1]=np.clip((py-y0)/max(1,y1-y0)*255,0,255).astype(np.uint8)
    mapping[:,:,2]=protected*255
    # Tiny UV slivers can share/abut the visor's atlas pixels while belonging
    # to an antenna on the rear. Reserve a bilinear-filter margin around every
    # non-visor vertex; never animate an LED texel used by those vertices.
    sx=np.clip(screen[:,0].astype(int),0,511);sy=np.clip(screen[:,1].astype(int),0,511)
    front_vertex=visor[sy,sx]&(np.abs(pos[:,2]-depth[sy,sx])<.05)
    conflict=np.zeros((TEX,TEX),bool)
    vx=np.clip((uv[:,0]*TEX).astype(int),0,TEX-1);vy=np.clip((uv[:,1]*TEX).astype(int),0,TEX-1)
    conflict[vy[~front_vertex],vx[~front_vertex]]=True
    # Conservative polygon coverage also catches sub-texel/zero-area UV
    # triangles, which a centre-sampled rasterizer can miss entirely.
    centres=pos[tri].mean(axis=1)
    cx=np.clip(((centres[:,0]+1.05)/2.1*512).astype(int),0,511)
    cy=np.clip(((1.40-centres[:,1])/1.55*512).astype(int),0,511)
    face_tri=visor[cy,cx]&(np.abs(centres[:,2]-depth[cy,cx])<.05)
    conservative=Image.new('L',(TEX,TEX));draw=ImageDraw.Draw(conservative)
    for triangle in tri[~face_tri]: draw.polygon([tuple(p) for p in (uv[triangle]*TEX)],fill=255)
    conflict |= np.array(conservative)>0
    protected &= ~ndimage.binary_dilation(conflict,iterations=2)
    mapping[:,:,2]=protected*255
    source_uv=uv.copy()
    if args.isolate_visor:
        # A visible glass triangle may have corners just behind a tooth or the
        # frame. Requiring all corners to be visible left whole black triangles
        # across the eyes. Classify its visible centre; depth still excludes rear.
        # Filled image holes may contain real ivory teeth in front of the glass.
        # Their depth must match nearby observed dark glass, not merely the
        # nearest visible surface (which would accept the tooth itself).
        isolated_tri=face_tri&(np.abs(centres[:,2]-glass_depth[cy,cx])<.035)
        pos,nrm,uv,tri,source_uv,diffuse,atlas_mr=isolate_visor(pos,nrm,uv,tri,isolated_tri,screen,(x0,x1,y0,y1),diffuse,mr)
        world,covered,_=raster(uv*TEX,tri,pos,TEX)
        grid_y,grid_x=np.mgrid[:TEX,:TEX]
        protected=covered&(grid_y>=.755*TEX)
        mapping=np.zeros((TEX,TEX,3),np.uint8)
        mapping[:,:,0]=np.clip((grid_x/TEX-.005)/.99*255,0,255).astype(np.uint8)
        mapping[:,:,1]=np.clip((grid_y/TEX-.755)/.24*255,0,255).astype(np.uint8)
        mapping[:,:,2]=protected*255
    diffuse[protected]=[16,10,26]
    parts=np.where(covered,2,0).astype(np.uint8);parts[covered&(world[:,:,2]<-.15)]=13;parts[protected]=0
    em=np.zeros_like(diffuse)
    # Source texture's violet LEDs outside the visor are retained as light.
    light=covered&~protected&(diffuse[:,:,0]>90)&(diffuse[:,:,2]>diffuse[:,:,1]*1.7)&(diffuse[:,:,2]>140)
    em[light]=(diffuse[light]*.55).astype(np.uint8);parts[light]=20
    metal=mr[np.clip((source_uv[:,1]*TEX).astype(int),0,TEX-1),np.clip((source_uv[:,0]*TEX).astype(int),0,TEX-1),2]/255*float(pbr.get('metallicFactor',1))
    rough=mr[np.clip((source_uv[:,1]*TEX).astype(int),0,TEX-1),np.clip((source_uv[:,0]*TEX).astype(int),0,TEX-1),1]/255*float(pbr.get('roughnessFactor',1))
    cols=np.column_stack((pos,nrm,uv,metal,rough)).astype('<f4')
    entries={
        'mesh.bin':struct.pack('<4sii',b'TMB1',len(pos),tri.size)+cols.tobytes()+tri.astype('<u4').tobytes(),
        'box.json':json.dumps({'tex':TEX,'box':[0,0,1,1],'baseModel':args.id,'faceAspect':(x1-x0)/(y1-y0)*32/48}).encode(),
        'diffuse.png':png(Image.fromarray(diffuse)), 'emissive.png':png(Image.fromarray(em)),
        'face-map.bin':mapping.tobytes(), 'parts.bin':parts.tobytes(),
    }
    for name in faces.FACES:
        entries['led-'+name+'.rgba']=faces.face(name).resize((48,32),Image.Resampling.LANCZOS).tobytes()
    with zipfile.ZipFile(Path(__file__).resolve().parents[2]/'tools/cs2-companion/windows/desktop-bot-model.zip') as original_pack:
        for name in original_pack.namelist():
            if name.startswith('pattern-') and name.endswith('.jpg'): entries[name]=original_pack.read(name)
    with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,data in sorted(entries.items()):
            item=zipfile.ZipInfo(name,(2026,12,12,0,0,0));item.compress_type=zipfile.ZIP_DEFLATED;z.writestr(item,data)
    # Review artefacts intentionally outside the package.
    Image.fromarray((visor*255).astype(np.uint8)).save(out.with_suffix('.visor.png'))
    front_img=col.copy();front_img[~visible]=[24,20,34];front_img[visor]=[150,30,190]
    Image.fromarray(front_img).save(out.with_suffix('.front.png'))
    report={'id':args.id,'name':args.name,'file':out.name,'size':out.stat().st_size,'sha256':hashlib.sha256(out.read_bytes()).hexdigest(),
            'triangles':len(tri),'textureSize':TEX,'source':source.name,'sourceSha256':hashlib.sha256(source_data).hexdigest(),'visorTexels':int(protected.sum())}
    report['simplifier']='gltfpack 1.3.0 '+('-sa' if args.simplification=='aggressive' else '-sp -se 0.02')
    report['visorDetection']={'dark':args.dark,'blueRatio':args.visor_blue_ratio}
    if args.isolate_visor:report['uvLayout']='isolated-visor-v3'
    if args.parts_dir:
        directory=Path(args.parts_dir);directory.mkdir(parents=True,exist_ok=True);data=out.read_bytes();report['parts']=[]
        for number,start in enumerate(range(0,len(data),393216),1):
            chunk=data[start:start+393216];name=args.id+'.'+str(number).zfill(2)+'.part';target=directory/name
            if target.exists() and target.read_bytes()!=chunk: raise ValueError('Existing part differs: choose a new model ID')
            if not target.exists(): target.write_bytes(chunk)
            report['parts'].append({'file':name,'size':len(chunk),'sha256':hashlib.sha256(chunk).hexdigest()})
    out.with_suffix('.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8');print(json.dumps(report))

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('source');p.add_argument('output');p.add_argument('--id',required=True);p.add_argument('--name',required=True)
    p.add_argument('--gltfpack',required=True);p.add_argument('--parts-dir',help='Optional immutable repository source-part directory');p.add_argument('--simplification',choices=['aggressive','permissive'],default='permissive');p.add_argument('--triangles',type=int,default=24000);p.add_argument('--dark',type=int,default=180)
    p.add_argument('--visor-blue-ratio',type=float,default=.92,help='Minimum blue/green ratio for dark glass; use 0 for tinted visors after reviewing candidate masks')
    p.add_argument('--isolate-visor',action='store_true',help='New model IDs only: give visible glass its own atlas strip to prevent shell UV collisions')
    args=p.parse_args()
    if not 0<=args.visor_blue_ratio<=1: p.error('Visor blue ratio must be between 0 and 1')
    build(args)
