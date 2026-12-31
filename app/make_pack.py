import os,json,struct,sys
src=sys.argv[1]; out=sys.argv[2]; notes=sys.argv[3] if len(sys.argv)>3 else ''
v=json.load(open(os.path.join(src,'versao.json')))['v']
files=[];data=bytearray()
for root,ds,fs in os.walk(src):
    ds[:]=[d for d in ds if d!='gif']
    for f in sorted(fs):
        p=os.path.join(root,f); rel=os.path.relpath(p,src).replace('\\','/')
        b=open(p,'rb').read(); files.append([rel,len(data),len(b)]); data+=b
head=json.dumps({'v':v,'files':files}).encode()
open(out,'wb').write(struct.pack('<I',len(head))+head+data)
json.dump({'v':v,'app':json.load(open('package.json'))['version'],'notas':notes},open(os.path.join(os.path.dirname(out),'versao.json'),'w'),ensure_ascii=False)
print(v,len(files),len(data))
