NI,AQ,SS,SK,TX,MU='#5487A4','#85CED1','#B4C8C2','#EBD1BB','#26262A','#434447'
F='font-family="Noto Sans KR,sans-serif"'
def wrap(svg,cap):
    return f'<figure class="qk-fig">{svg}<figcaption>{cap}</figcaption></figure>'
def grades():
    W,H=640,300; vals=[10,24,32,24,10]; x0=60; bw=80; gap=26; base=240; sc=5.5
    s=[f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="5등급제 등급별 비율 막대그래프" {F} style="width:100%;height:auto">']
    for g in (0,10,20,30): 
        y=base-g*sc; s.append(f'<line x1="{x0-10}" x2="{W-20}" y1="{y}" y2="{y}" stroke="{SS}" stroke-width="1"/><text x="{x0-16}" y="{y+4}" font-size="12" fill="{MU}" text-anchor="end">{g}%</text>')
    for i,v in enumerate(vals):
        x=x0+i*(bw+gap); h=v*sc; c=NI if i==0 else AQ
        s.append(f'<rect x="{x}" y="{base-h}" width="{bw}" height="{h}" rx="4" fill="{c}"/>')
        s.append(f'<text x="{x+bw/2}" y="{base-h-8}" font-size="16" font-weight="900" fill="{TX}" text-anchor="middle">{v}%</text>')
        s.append(f'<text x="{x+bw/2}" y="{base+22}" font-size="14" font-weight="700" fill="{TX}" text-anchor="middle">{i+1}등급</text>')
    # 9등급 1등급 4% marker on 1등급 bar
    y4=base-4*sc
    s.append(f'<line x1="{x0-4}" x2="{x0+bw+4}" y1="{y4}" y2="{y4}" stroke="{SK}" stroke-width="4"/>')
    s.append(f'<text x="{x0+bw/2}" y="{y4-7}" font-size="11.5" font-weight="700" fill="#FFFFFF" text-anchor="middle">예전 1등급 4%</text>')
    s.append('</svg>')
    return wrap(''.join(s),'5등급제 등급별 비율. 1등급이 상위 4%에서 10%로 넓어졌습니다.')
def jeongsi():
    rows=[('서울대 일반(2단계)',[('수능',60,NI),('교과역량평가',40,AQ)]),
          ('서울대 의예·수의예(2단계)',[('수능',60,NI),('교과역량평가',20,AQ),('면접',20,SS)]),
          ('부산대 수능우수',[('수능',80,NI),('학업충실도평가',20,AQ)]),
          ('충남대 일반',[('수능',80,NI),('교과',15,AQ),('출결',5,SK)]),
          ('서울시립대 일반',[('수능',80,NI),('교과',18,AQ),('출결',2,SK)]),
          ('서강대 지역균형(정시)',[('수능',80,NI),('교과',10,AQ),('출결',10,SK)])]
    W=680; lx=190; bwid=W-lx-20; rh=44; top=50; H=top+len(rows)*rh+20
    s=[f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="2028 정시 전형요소 반영 비율 누적 막대그래프" {F} style="width:100%;height:auto">']
    lg=[('수능',NI),('학생부(교과·평가)',AQ),('출결',SK),('면접',SS)]; lx2=lx
    for n,c in lg:
        s.append(f'<rect x="{lx2}" y="12" width="14" height="14" rx="3" fill="{c}"/><text x="{lx2+20}" y="24" font-size="13" fill="{TX}">{n}</text>'); lx2+=20+len(n)*13+22
    for i,(name,segs) in enumerate(rows):
        y=top+i*rh
        s.append(f'<text x="{lx-12}" y="{y+21}" font-size="13.5" font-weight="700" fill="{TX}" text-anchor="end">{name}</text>')
        x=lx
        for n,v,c in segs:
            w=bwid*v/100; s.append(f'<rect x="{x}" y="{y+4}" width="{w}" height="26" fill="{c}"/>')
            if v>=10:
                tc='#FFFFFF' if c==NI else TX
                s.append(f'<text x="{x+w/2}" y="{y+22}" font-size="13" font-weight="900" fill="{tc}" text-anchor="middle">{v}</text>')
            x+=w
        if segs[-1][1]<10:
            s.append(f'<text x="{lx+bwid+4}" y="{y+22}" font-size="12" font-weight="700" fill="{MU}">{segs[-1][1]}</text>')
    s.append('</svg>')
    return wrap(''.join(s),'2028학년도 정시에서 학생부를 반영하는 대학의 전형요소 비율(%). 각 대학 2028학년도 시행계획 기준.')
def jiyeok():
    W,H=640,120; tot=610; x0=20; bw=W-40
    s=[f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="지역의사 선발 수시 정시 비율" {F} style="width:100%;height:auto">']
    w1=bw*571/tot
    s.append(f'<rect x="{x0}" y="30" width="{w1}" height="40" fill="{NI}"/><rect x="{x0+w1}" y="30" width="{bw-w1}" height="40" fill="{SK}"/>')
    s.append(f'<text x="{x0+14}" y="56" font-size="15" font-weight="900" fill="#FFFFFF">수시 571명 (93.6%)</text>')
    s.append(f'<text x="{x0+bw}" y="92" font-size="13" font-weight="700" fill="{TX}" text-anchor="end">정시 39명 (6.4%) ↑</text>')
    s.append(f'<text x="{x0}" y="20" font-size="13" fill="{MU}">2028학년도 지역의사 선발 610명 (31개 의대)</text>')
    s.append('</svg>')
    return wrap(''.join(s),'지역의사 선발 인원의 대부분은 수시에서 뽑습니다. 각 대학 2028학년도 시행계획 합계.')
C={'grades':grades(),'jeongsi':jeongsi(),'jiyeok':jiyeok()}
if __name__=='__main__':
    open('/tmp/post/charts_test.html','w').write('<html><body style="max-width:760px;margin:20px auto;font-family:Noto Sans KR">'+''.join(C.values())+'</body></html>')
