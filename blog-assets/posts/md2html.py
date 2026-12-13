import re,sys,html
src=open(sys.argv[1]).read().strip().split('\n')
title=src[0].replace('제목:','').strip()
body=src[1:]
out=[];para=[];i=0
def flush():
    global para
    if para: out.append('<p>'+' '.join(para)+'</p>'); para=[]
def inl(s):
    s=html.escape(s,quote=False)
    return s
while i<len(body):
    l=body[i].rstrip()
    if not l.strip(): flush(); i+=1; continue
    if l.startswith('[[CHART:'):
        flush(); import importlib.util,sys as _s; _s.path.insert(0,'/tmp/post'); import charts; out.append(charts.C[l.strip()[8:-2]]); i+=1; continue
    if l.startswith('## '): flush(); out.append('<h2>'+inl(l[3:])+'</h2>'); i+=1; continue
    if l.startswith('> '): flush(); out.append('<blockquote>'+inl(l[2:])+'</blockquote>'); i+=1; continue
    if l.startswith('|'):
        flush(); rows=[]
        while i<len(body) and body[i].startswith('|'):
            rows.append([c.strip() for c in body[i].strip().strip('|').split('|')]); i+=1
        h=rows[0]; data=[r for r in rows[2:]]
        t='<div class="qk-tbl"><table><thead><tr>'+''.join('<th>'+inl(c)+'</th>' for c in h)+'</tr></thead><tbody>'
        t+=''.join('<tr>'+''.join('<td>'+inl(c)+'</td>' for c in r)+'</tr>' for r in data)+'</tbody></table></div>'
        out.append(t); continue
    if l.startswith('출처:'): flush(); out.append('<p class="qk-src">'+inl(l)+'</p>'); i+=1; continue
    para.append(inl(l.strip())); i+=1
flush()
open(sys.argv[2],'w').write('\n'.join(out))
print(title)
