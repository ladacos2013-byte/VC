# Dựng dia-chi-hn.json.gz (tên phố, số nhà, địa điểm) từ dữ liệu mở Overture Maps và OpenStreetMap. Chỉ chạy khi muốn cập nhật.
#   python3 tao-dia-chi.py <thư mục có segment, place, infrastructure, land_use, building, water, division_area .parquet> dia-chi-hn.json.gz
import sys,re,gzip,json,unicodedata,collections,numpy as np,pyarrow.parquet as pq,shapely
KM=111195.;CS=np.cos(np.radians(21))
def chu(s):return re.sub('[^a-z0-9/]+',' ',''.join(c for c in unicodedata.normalize('NFD',(s or '').replace('đ','d').replace('Đ','D')) if not unicodedata.combining(c)).lower()).strip()
def pho(s): # tên phố để so: bỏ chữ Đường, Phố, Đ., P. ở đầu; Ng. = Ngõ
    t=chu(s);t=re.sub(r'^(duong pho|duong|pho|d|p|dg) (?=\D)','',t);return re.sub(r'^ng (?=\d)','ngo ',t)
def doc(d,f):
    t=pq.read_table(f'{d}/{f}.parquet').to_pylist()
    for r in t:r['g']=shapely.from_wkb(r['geometry']);r['n']=re.sub(r'\s+',' ',((r['names'] or {}).get('primary') or '')).strip()
    return t
def gon(s):return re.sub(r'(^| )(?:Đường|Phố) (?=[^\W\d]+ [^\W\d])',r'\1',s) # Phố Trần Thái Tông → Trần Thái Tông; Phố Huế giữ nguyên
viet=re.compile(r'[^0-9A-Za-zÀ-ỹĐđ \-–.,&()/+\'’]')
# Địa điểm hay được đi tới; loại khác chỉ lấy khi dữ liệu rất chắc
HAY={'hospital':3,'college_university':3,'shopping_mall':3,'hotel':2,'government_office':2,'stadium_arena':3,'park':2,'elementary_school':1,'middle_school':1,'high_school':2,'school':1,'preschool':0,'buddhist_place_of_worship':1,'christian_place_of_worship':1,'historic_site':1,'bank_or_credit_union':1,'pharmacy_and_drug_store':0,'corporate_or_business_office':1,'restaurant':0,'coffee_shop':0,'cafe':0,'casual_eatery':0,'fast_food_restaurant':0,'convenience_store':0,'warehouse_club_store':1,'health_care':1,'dental_clinic':0,'gym':0,'education':1,'campus_building':1,'food_and_beverage_store':0,'electronics_store':0,'fashion_and_apparel_store':0,'museum':3,'movie_theater':2,'music_venue':1,'embassy':2,'community_center':1,'apartment':2,'real_estate_service':0,'lodging':1,'hardware_home_and_garden_store':0,'books_music_and_video_store':0,'auto_dealer':0,'automotive_service':0}
def main(d,out):
    # khu vực: phường, xã hiện nay theo ranh giới; quận, huyện cũ theo địa chỉ của các địa điểm chung quanh
    W=[r for r in doc(d,'division_area') if r['subtype']=='locality' and re.match('(Phường|Xã) ',r['n'])];WT=shapely.STRtree([r['g'] for r in W])
    PL=[r for r in doc(d,'place') if r['n']];xy=np.array([(r['g'].x,r['g'].y) for r in PL])
    lc=[re.sub(r'^(Quận|Huyện|Thị Xã|Thị xã) ','',((r['addresses'] or [{}])[0].get('locality') or '')) if re.match(r'(Quận|Huyện|Thị [Xx]ã) ',((r['addresses'] or [{}])[0].get('locality') or '')) else '' for r in PL]
    o=lambda x,y:(int(x/.004),int(y/.004));C=collections.defaultdict(collections.Counter)
    for (x,y),l in zip(xy,lc):
        if l:C[o(x,y)][l]+=1
    def quan(x,y):
        i,j=o(x,y);c=collections.Counter()
        for a in(-1,0,1):
            for b in(-1,0,1):
                for k,v in C.get((i+a,j+b),{}).items():c[k]+=v*(3 if a==b==0 else 1)
        return c.most_common(1)[0][0] if c else ''
    KV={'':0}
    def khu(x,y):
        q=WT.query(shapely.Point(x,y),predicate='within');w=re.sub('^(Phường|Xã) ','',W[q[0]]['n']) if len(q) else '';k=quan(x,y);t=', '.join(dict.fromkeys(z for z in(w,k) if z));return KV.setdefault(t,len(KV))
    # phố: gom các đoạn cùng tên, tách nơi cách xa nhau trên 600 m
    G=collections.defaultdict(list)
    for r in doc(d,'segment'):
        if r['subtype']=='road' and r['n'] and r['class'] not in('footway','steps') and not viet.search(r['n']) and len(r['n'])<60:G[pho(r['n'])].append(r)
    P=[];idx=collections.defaultdict(list)
    for k,L in G.items():
        if len(k)<2:continue
        g=[r['g'] for r in L];T=shapely.STRtree(g);co=[-1]*len(g);c=0
        for i in range(len(g)):
            if co[i]>=0:continue
            st=[i];co[i]=c
            while st:
                a=st.pop()
                for b in T.query(g[a],predicate='dwithin',distance=.0055):
                    if co[b]<0:co[b]=c;st.append(b)
            c+=1
        for z in range(c):
            m=shapely.unary_union([g[i] for i in range(len(g)) if co[i]==z]);ct=m.centroid;q=shapely.ops.nearest_points(m,ct)[0];km=m.length*105
            ten=collections.Counter(gon(L[i]['n']) for i in range(len(g)) if co[i]==z).most_common(1)[0][0]
            idx[k].append(len(P));P.append([ten,khu(q.x,q.y),round(q.y,5),round(q.x,5),round(km,1),m,[]])
    # số nhà: từ địa chỉ của địa điểm, chỉ nhận khi điểm nằm sát đúng con phố đó (≤ 70 m)
    chac=np.zeros(len(PL),bool);R=re.compile(r'^\s*(?:số|so|sn)?\s*(\d{1,4})\s*[a-zA-Z]?(?:[\s,/-]+\d{0,4}[a-zA-Z]?)*?[\s,]+((?:Ng\.|Ngõ|P\.|Đ\.|Phố|Đường|)\s*[^\d\s,][^,\-–]*|(?:Ng\.|Ngõ)\s*\d+[^,]*)',re.I)
    for i,r in enumerate(PL):
        a=((r['addresses'] or [{}])[0].get('freeform') or '');m=R.match(a)
        if not m:continue
        t=re.sub(r'\bng (?=\d)','ngo ',pho(m[2]));n=int(m[1]);z=re.match(r'^ngo (\d+)[a-z]?(?:/\d+)* (?:p |d |pho |duong )?(\D.+)$',t);cand=[(t,n)]
        if z:cand.append((f'ngo {z[1]} {z[2]}',n))
        for k,s in cand:
            for j in idx.get(k,[]):
                e=P[j]
                if e[5].distance(r['g'])<.00065 and s>0:e[6].append((s,round(xy[i][1],5),round(xy[i][0],5)));chac[i]=True
        if z and not chac[i]: # số nhà trong ngõ: xác nhận vị trí khi nằm gần con phố của ngõ
            for j in idx.get(z[2],[]):
                if P[j][5].distance(r['g'])<.003:chac[i]=True
    J=[]
    for e in P:
        B=collections.defaultdict(list)
        for s,a,b in e[6]:B[s].append((a,b))
        # mỗi số nhà một chỗ (trung vị); bỏ số nằm xa hẳn các số kề bên
        N=[(s,float(np.median([a for a,_ in v])),float(np.median([b for _,b in v]))) for s,v in sorted(B.items())];K=[]
        for i,(s,a,b) in enumerate(N):
            v=[x for x in N[max(0,i-5):i+6] if x[0]!=s and abs(x[0]-s)<=20+s*.1]
            if len(v)>=3:
                ma,mb=np.median([x[1] for x in v]),np.median([x[2] for x in v])
                if np.hypot((a-ma)*KM,(b-mb)*KM*CS)>max(150,abs(np.median([x[0] for x in v])-s)*12+120):continue
            K+=[s,round(a,5),round(b,5)]
        J.append([e[0],e[1],e[2],e[3],e[4],K])
    # địa điểm
    D=[];co=collections.defaultdict(list)
    def them(n,x,y,c,w):
        k=chu(n)
        if len(k)<3 or len(n)>70 or viet.search(n) or k.isdigit():return
        for a,b,_ in co[k]:
            if np.hypot((y-a)*KM,(x-b)*KM*CS)<400:return
        co[k].append((y,x,c));D.append([n,khu(x,y),round(y,5),round(x,5),c,w])
    for fn in('infrastructure','land_use','building','water'):
        for r in doc(d,fn):
            if r['n'] and not re.match(r'^(Nhà|Block|Tòa|Lô|Khu|Tầng)?\s*[A-Z]?\d*[A-Z]?$',r['n']):c=r['g'].representative_point();k=chu(r['n']);them(r['n'],c.x,c.y,2,-7 if re.match('(doi dien|platform|loi xuong|loi len|cong |truoc |gan )',k) or '(cột' in r['n'] or 'xe buýt' in r['n'] else 3 if re.match('(ben xe|benh vien|ga |san bay|ho |cong vien|cho |dai hoc|truong dai hoc|hoc vien|san van dong|chung cu|toa nha|khu do thi|vincom|aeon)',k) else 2)
    nk=collections.Counter(chu(r['n']) for r in PL)
    for i in sorted(range(len(PL)),key=lambda i:(-int(chac[i]),-PL[i]['confidence'])):
        r=PL[i];w=HAY.get(r['basic_category']);cf=r['confidence']
        if r['operating_status'] in('permanently_closed',):continue
        if lc[i] and quan(*xy[i])!=lc[i]:continue
        if chac[i]:
            if cf<(.55 if w else .72):continue
        elif not(w and w>=1 and cf>=.8):continue
        them(r['n'],xy[i][0],xy[i][1],1 if chac[i] else 0,w or 0)
    kv=[k for k,_ in sorted(KV.items(),key=lambda z:z[1])]
    b=json.dumps({'nguon':'© OpenStreetMap contributors (ODbL), Overture Maps (CDLA Permissive 2.0)','kv':kv,'p':J,'d':D},ensure_ascii=False,separators=(',',':')).encode();z=gzip.compress(b,9,mtime=0);open(out,'wb').write(z)
    print('phố',len(J),'số nhà',sum(len(x[5])//3 for x in J),'địa điểm',len(D),collections.Counter(x[4] for x in D),'khu',len(kv),'MB',len(b)/1e6,'nén',len(z)/1e6)
import shapely.ops
if __name__=='__main__':main(*sys.argv[1:3])
