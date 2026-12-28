# Dựng duong-hn.bin.gz từ dữ liệu mở Overture Maps (lớp transportation/segment, gốc OpenStreetMap, giấy phép ODbL).
# Chỉ chạy khi muốn cập nhật dữ liệu đường, không cần trên VPS. Cần python3 với numpy, pyarrow, shapely.
#   python3 tao-duong.py segment.parquet duong-hn.bin.gz
import sys,gzip,json,struct,collections,numpy as np,pyarrow.parquet as pq,shapely
CL=['motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street','service','unknown','pedestrian','path','track','footway']
RIENG={'pedestrian','path','track','footway'} # chỉ tính là đường xe máy khi dữ liệu ghi rõ cho xe máy đi
def quyen(r):
    c=r['class'];o0=m0=c not in RIENG
    if c=='motorway':m0=False
    A=[[o0,o0],[m0,m0]] # [ô tô, xe máy] x [xuôi, ngược]
    L=[]
    for a in r['access_restrictions'] or []:
        w=a.get('when') or {}
        if w.get('during') or w.get('using') or w.get('recognized') or w.get('vehicle') or a.get('between'):continue
        md=set(w.get('mode') or []);L.append((a['access_type'],w.get('heading'),md))
    def dat(i,h,v):
        for d in (0,1):
            if h in (None,'forward' if d==0 else 'backward'):A[i][d]=v
    # luật chung trước, luật ghi rõ loại xe sau
    for rong in (True,False):
        for t,h,md in L:
            if rong==bool(md&{'car','motorcycle'}):continue
            if rong and md and not md&{'vehicle','motor_vehicle'}:continue
            for i,ten in ((0,'car'),(1,'motorcycle')):
                if not rong and ten not in md:continue
                if t=='denied':dat(i,h,False)
                elif t in('allowed','designated') and not rong:
                    if h is None:
                        # cho đi nhưng vẫn giữ chiều của đường một chiều
                        chan=[any(x=='denied' and y==hh and (not z or z&{'vehicle','motor_vehicle',ten}) for x,y,z in L) for hh in('forward','backward')]
                        A[i]=[not chan[0],not chan[1]]
                    else:dat(i,h,True)
    return A
K=111320.
def cat(p,e): # Douglas–Peucker, sai số e mét
    if len(p)<3:return p
    q=p*np.array([K*np.cos(np.radians(21)),K]);keep=np.zeros(len(p),bool);keep[[0,-1]]=True;st=[(0,len(p)-1)]
    while st:
        a,b=st.pop()
        if b-a<2:continue
        d=q[b]-q[a];n=np.hypot(*d);m=q[a+1:b]-q[a]
        if n<1e-9:h=np.hypot(m[:,0],m[:,1])
        else:
            t=np.clip((m@d)/n**2,0,1);z=m-t[:,None]*d;h=np.hypot(z[:,0],z[:,1])
        i=int(h.argmax())
        if h[i]>e:keep[a+1+i]=True;st+=[(a,a+1+i),(a+1+i,b)]
    return p[keep]
def dai(c):
    r=np.radians(c);x=np.sin((r[1:,1]-r[:-1,1])/2)**2+np.cos(r[1:,1])*np.cos(r[:-1,1])*np.sin((r[1:,0]-r[:-1,0])/2)**2;return np.r_[0,np.cumsum(12742000*np.arcsin(np.sqrt(x)))]
def main(src,out):
    T=pq.read_table(src).to_pylist();N={};E=[];TEN={'':0}
    for r in T:
        if r['subtype']!='road' or r['class'] not in CL:continue
        A=quyen(r)
        if not any(A[0]+A[1]):continue
        c=shapely.get_coordinates(shapely.from_wkb(r['geometry']));d=dai(c);L=d[-1]
        if L<=0:continue
        C=sorted(r['connectors'] or [],key=lambda x:x['at']);nm=TEN.setdefault(((r['names'] or {}).get('primary') or '').strip(),len(TEN))
        fl=A[0][0]|A[0][1]<<1|A[1][0]<<2|A[1][1]<<3
        for x,y in zip(C,C[1:]):
            s,t=x['at']*L,y['at']*L
            if t-s<.05:t=s
            i=[bisect(d,v) for v in(s,t)];P=lambda v:[np.interp(v,d,c[:,0]),np.interp(v,d,c[:,1])]
            m=c[(d>s+.01)&(d<t-.01)];p=cat(np.array([P(s),*m,P(t)]),4)
            a,b=(N.setdefault(q['connector_id'],len(N)) for q in(x,y))
            if a==b and len(p)<3:continue
            E.append([a,b,CL.index(r['class']),fl,nm,t-s,p])
    # gộp nút chỉ nối hai đoạn cùng loại: đồ thị nhỏ hơn, tìm đường nhanh hơn
    deg=collections.defaultdict(list)
    for k,e in enumerate(E):deg[e[0]].append(k);deg[e[1]].append(k)
    alive=[True]*len(E);lat=lambda f:(f&5)<<1|(f&10)>>1
    for n in list(deg):
        L=deg[n]
        if len(L)!=2 or L[0]==L[1]:continue
        k,j=L;e,g=E[k],E[j]
        if e[0]==e[1] or g[0]==g[1]:continue
        if e[1]!=n:e=[e[1],e[0],e[2],lat(e[3]),e[4],e[5],e[6][::-1]]
        if g[0]!=n:g=[g[1],g[0],g[2],lat(g[3]),g[4],g[5],g[6][::-1]]
        if e[2:5]!=g[2:5] or e[0]==g[1]:continue
        E[k]=[e[0],g[1],e[2],e[3],e[4],e[5]+g[5],np.vstack([e[6],g[6][1:]])];alive[j]=False;deg[n]=[]
        z=deg[g[1]];z[z.index(j)]=k
    E=[e for e,a in zip(E,alive) if a]
    # bỏ các mảnh rời không nối với mạng chính (theo từng loại xe)
    from scipy.sparse import csr_matrix
    from scipy.sparse.csgraph import connected_components
    n=len(N)
    for sh in(0,2):
        I=[];J=[]
        for e in E:
            if e[3]>>sh&1:I.append(e[0]);J.append(e[1])
            if e[3]>>sh&2:I.append(e[1]);J.append(e[0])
        _,lb=connected_components(csr_matrix((np.ones(len(I)),(I,J)),(n,n)),True,'strong');big=lb==np.bincount(lb).argmax()
        for e in E:
            if not(big[e[0]] and big[e[1]]):e[3]&=~(3<<sh)
    E=[e for e in E if e[3]];id={}
    for e in E:
        for i in(0,1):e[i]=id.setdefault(e[i],len(id))
    ten=[''];ti={0:0}
    TN={v:k for k,v in TEN.items()}
    for e in E:
        if e[4] not in ti:ti[e[4]]=len(ten);ten.append(TN[e[4]])
    A=np.array([e[0] for e in E],'<i4');B=np.array([e[1] for e in E],'<i4');M=np.array([e[2]|e[3]<<4 for e in E],'u1');Q=np.array([ti[e[4]] for e in E],'<u2');D=np.array([round(e[5]*10) for e in E],'<u4')
    pts=[np.round(e[6]*1e5).astype(int) for e in E];cnt=np.array([len(p) for p in pts],'<u2');xy=np.vstack(pts).astype('<i4');dl=xy.copy();dl[1:]-=xy[:-1]
    bb=[float(xy[:,1].min()/1e5),float(xy[:,0].min()/1e5),float(xy[:,1].max()/1e5),float(xy[:,0].max()/1e5)]
    h=json.dumps({'n':len(id),'e':len(E),'p':len(xy),'cl':CL,'bb':bb,'ten':ten,'nguon':'© OpenStreetMap contributors (ODbL), Overture Maps'},ensure_ascii=False).encode();h+=b' '*(-(len(h)+4)%4)
    raw=struct.pack('<I',len(h))+h+b''.join(x.tobytes() for x in(A,B,D,dl[:,0].copy(),dl[:,1].copy(),Q,cnt,M))
    z=gzip.compress(raw,9,mtime=0);open(out,'wb').write(z);print('nút',len(id),'đoạn',len(E),'điểm',len(xy),'tên',len(ten),'MB',len(raw)/1e6,'nén',len(z)/1e6)
from bisect import bisect_left as bisect
if __name__=='__main__':main(*sys.argv[1:3])
