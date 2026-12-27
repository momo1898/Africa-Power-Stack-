import pyarrow.fs as fs,pyarrow.parquet as pq,pyarrow as pa,pyarrow.compute as pc,os,sys,time
from concurrent.futures import ThreadPoolExecutor
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ['HTTPS_PROXY'])
R='overturemaps-us-west-2/release/2026-12-16.0/theme='
C={'kin':(15.305,-4.309),'lag':(3.392,6.4535),'nai':(36.8225,-1.2865),'yao':(11.518,3.863)}
D=.022
B={k:(x-D,y-D,x+D,y+D) for k,(x,y) in C.items()}
def one(path):
    f=pq.ParquetFile(s3.open_input_file(path)); m=f.metadata
    names=[m.row_group(0).column(i).path_in_schema for i in range(m.num_columns)] if m.num_row_groups else []
    ix={n:names.index('bbox.'+n) for n in('xmin','xmax','ymin','ymax')}
    out=[]
    for g in range(m.num_row_groups):
        rg=m.row_group(g);st={n:rg.column(i).statistics for n,i in ix.items()}
        hit=[k for k,b in B.items() if st['xmin'].min<=b[2] and st['xmax'].max>=b[0] and st['ymin'].min<=b[3] and st['ymax'].max>=b[1]]
        if not hit: continue
        t=f.read_row_group(g);bb=t['bbox'].combine_chunks()
        for k in hit:
            b=B[k];q=pc.and_(pc.and_(pc.less_equal(bb.field('xmin'),b[2]),pc.greater_equal(bb.field('xmax'),b[0])),pc.and_(pc.less_equal(bb.field('ymin'),b[3]),pc.greater_equal(bb.field('ymax'),b[1])))
            r=t.filter(q)
            if r.num_rows: out.append((k,r))
    return out
for th,n in [(a,a.split('=')[-1]) for a in sys.argv[1:]]:
    t0=time.time();fl=[x.path for x in s3.get_file_info(fs.FileSelector(R+th))]
    with ThreadPoolExecutor(24) as ex: res=[y for x in ex.map(one,fl) for y in x]
    for k in B:
        l=[r for q,r in res if q==k]
        if l: T=pa.concat_tables(l,promote_options='default');pq.write_table(T,f'ov/{k}_{n}.parquet');print(n,k,T.num_rows,flush=True)
    print(n,round(time.time()-t0),'s',flush=True)
